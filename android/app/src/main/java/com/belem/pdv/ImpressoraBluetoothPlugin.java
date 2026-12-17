package com.belem.pdv;

import android.Manifest;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.content.BroadcastReceiver;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.os.Build;
import android.util.Base64;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.IOException;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

@CapacitorPlugin(
    name = "ImpressoraBluetooth",
    permissions = {
        @Permission(
            alias = "bluetooth",
            strings = { Manifest.permission.BLUETOOTH_CONNECT }
        )
    }
)
public class ImpressoraBluetoothPlugin extends Plugin {

    private static final UUID SPP_UUID = UUID.fromString(
        "00001101-0000-1000-8000-00805F9B34FB"
    );

    private final ExecutorService executor =
        Executors.newSingleThreadExecutor();

    private final ScheduledExecutorService temporizador =
        Executors.newSingleThreadScheduledExecutor();

    private BluetoothSocket socket;
    private String enderecoConectado = "";

    private final BroadcastReceiver eventos = new BroadcastReceiver() {
        @Override
        public void onReceive(Context context, Intent intent) {
            BluetoothDevice device = intent.getParcelableExtra(BluetoothDevice.EXTRA_DEVICE);
            boolean desligando = BluetoothAdapter.ACTION_STATE_CHANGED.equals(intent.getAction())
                && intent.getIntExtra(BluetoothAdapter.EXTRA_STATE, -1) != BluetoothAdapter.STATE_ON;
            executor.execute(() -> {
                if (desligando || (device != null && socket != null
                    && device.equals(socket.getRemoteDevice()))) {
                    desconectarInternamente();
                }
                notifyListeners("estadoAlterado", new JSObject());
            });
        }
    };

    @Override
    public void load() {
        IntentFilter filtro = new IntentFilter(BluetoothAdapter.ACTION_STATE_CHANGED);
        filtro.addAction(BluetoothDevice.ACTION_ACL_DISCONNECTED);
        if (Build.VERSION.SDK_INT >= 33) {
            getContext().registerReceiver(eventos, filtro, Context.RECEIVER_EXPORTED);
        } else {
            getContext().registerReceiver(eventos, filtro);
        }
    }

    private boolean possuiPermissao() {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S
            || getContext().checkSelfPermission(Manifest.permission.BLUETOOTH_CONNECT)
                == PackageManager.PERMISSION_GRANTED;
    }

    private BluetoothAdapter obterBluetooth() {
        BluetoothManager manager = (BluetoothManager)
            getContext().getSystemService(Context.BLUETOOTH_SERVICE);

        if (manager == null || manager.getAdapter() == null) {
            throw new IllegalStateException(
                "Este aparelho não possui Bluetooth disponível."
            );
        }

        return manager.getAdapter();
    }

    private BluetoothAdapter exigirBluetooth() {
        if (!possuiPermissao()) {
            throw new SecurityException(
                "Autorize o acesso aos dispositivos próximos."
            );
        }

        BluetoothAdapter adapter = obterBluetooth();

        if (!adapter.isEnabled()) {
            throw new IllegalStateException(
                "Ative o Bluetooth nas configurações do Android."
            );
        }

        return adapter;
    }

    private void fecharSocket(BluetoothSocket conexao) {
        if (conexao == null) return;

        try {
            conexao.close();
        } catch (IOException ignored) {
        }
    }

    private void desconectarInternamente() {
        fecharSocket(socket);
        socket = null;
        enderecoConectado = "";
    }

    private void rejeitar(PluginCall call, Exception error) {
        String mensagem = error.getMessage();

        call.reject(
            mensagem == null
                ? "Falha na comunicação com a impressora."
                : mensagem
        );
    }

    @PluginMethod
    public void autorizar(PluginCall call) {
        if (possuiPermissao()) {
            call.resolve();
            return;
        }

        requestPermissionForAlias(
            "bluetooth",
            call,
            "resultadoPermissao"
        );
    }

    @PermissionCallback
    private void resultadoPermissao(PluginCall call) {
        if (possuiPermissao()) {
            call.resolve();
        } else {
            call.reject(
                "Permissão de Bluetooth não concedida."
            );
        }
    }

    @PluginMethod
    public void listar(PluginCall call) {
        executor.execute(() -> {
            try {
                BluetoothAdapter adapter = exigirBluetooth();

                JSArray dispositivos = new JSArray();

                for (BluetoothDevice device : adapter.getBondedDevices()) {
                    JSObject item = new JSObject();

                    String nome = device.getName();
                    item.put("nome", nome == null ? "Dispositivo Bluetooth" : nome);

                    item.put("mac", device.getAddress());

                    dispositivos.put(item);
                }

                JSObject resultado = new JSObject();

                resultado.put("dispositivos", dispositivos);

                call.resolve(resultado);
            } catch (SecurityException erro) {
                call.reject("Autorize o acesso aos dispositivos próximos.");
            } catch (Exception error) {
                rejeitar(call, error);
            }
        });
    }

    @PluginMethod
    public void conectar(PluginCall call) {
        String mac = call.getString("mac", "");

        executor.execute(() -> {
            BluetoothSocket novaConexao = null;

            ScheduledFuture<?> limite = null;

            try {
                BluetoothAdapter adapter = exigirBluetooth();

                if (!BluetoothAdapter.checkBluetoothAddress(mac)) {
                    throw new IllegalArgumentException(
                        "Endereço Bluetooth inválido."
                    );
                }

                BluetoothDevice device = adapter.getRemoteDevice(mac);

                if (device.getBondState() != BluetoothDevice.BOND_BONDED) {
                    throw new IllegalStateException(
                        "Pareie a impressora nas configurações do Android."
                    );
                }

                if (
                    socket != null &&
                    socket.isConnected() &&
                    mac.equals(enderecoConectado)
                ) {
                    call.resolve();
                    return;
                }

                desconectarInternamente();

                novaConexao =
                    device.createRfcommSocketToServiceRecord(SPP_UUID);

                BluetoothSocket conexaoTemporaria = novaConexao;

                limite = temporizador.schedule(
                    () -> fecharSocket(conexaoTemporaria),
                    20,
                    TimeUnit.SECONDS
                );

                novaConexao.connect();

                if (!limite.cancel(false) || !novaConexao.isConnected()) {
                    throw new IOException(
                        "Tempo limite de conexão excedido."
                    );
                }

                socket = novaConexao;

                enderecoConectado = mac;

                call.resolve();

            } catch (SecurityException erro) {
                fecharSocket(novaConexao);
                desconectarInternamente();
                call.reject("Autorize o acesso aos dispositivos próximos.");
            } catch (Exception error) {
                fecharSocket(novaConexao);
                desconectarInternamente();
                rejeitar(call, error);
            } finally {
                if (limite != null) {
                    limite.cancel(false);
                }
            }
        });
    }

    @PluginMethod
    public void estado(PluginCall call) {
        executor.execute(() -> {
            boolean disponivel;
            try {
                disponivel = possuiPermissao() && obterBluetooth().isEnabled();
            } catch (RuntimeException erro) {
                disponivel = false;
            }
            if (!disponivel) desconectarInternamente();
            boolean conectado =
                socket != null && socket.isConnected();

            JSObject resultado = new JSObject();

            resultado.put("conectado", conectado);
            resultado.put("disponivel", disponivel);

            resultado.put(
                "mac",
                conectado ? enderecoConectado : ""
            );

            call.resolve(resultado);
        });
    }

    @PluginMethod
    public void desconectar(PluginCall call) {
        executor.execute(() -> {
            desconectarInternamente();
            call.resolve();
        });
    }

    @PluginMethod
    public void enviar(PluginCall call) {
        String conteudo = call.getString("dados", "");

        executor.execute(() -> {
            ScheduledFuture<?> limite = null;

            try {
                exigirBluetooth();

                if (socket == null || !socket.isConnected()) {
                    throw new IllegalStateException(
                        "A impressora não está conectada."
                    );
                }

                if (conteudo.isEmpty() || conteudo.length() > 90000) {
                    throw new IllegalArgumentException(
                        "Conteúdo de impressão inválido."
                    );
                }

                byte[] dados = Base64.decode(
                    conteudo,
                    Base64.DEFAULT
                );

                BluetoothSocket conexaoAtual = socket;

                limite = temporizador.schedule(
                    () -> fecharSocket(conexaoAtual),
                    20,
                    TimeUnit.SECONDS
                );

                conexaoAtual.getOutputStream().write(dados);
                conexaoAtual.getOutputStream().flush();

                if (!limite.cancel(false)) {
                    throw new IOException(
                        "Tempo limite de impressão excedido."
                    );
                }

                call.resolve();

            } catch (Exception error) {
                desconectarInternamente();
                rejeitar(call, error);
            } finally {
                if (limite != null) {
                    limite.cancel(false);
                }
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        getContext().unregisterReceiver(eventos);
        executor.execute(this::desconectarInternamente);
        executor.shutdown();
        temporizador.shutdownNow();

        super.handleOnDestroy();
    }
}
