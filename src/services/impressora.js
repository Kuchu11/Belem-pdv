import {
  Capacitor,
  registerPlugin
} from '@capacitor/core'

const Bluetooth = registerPlugin('ImpressoraBluetooth')

const chaveImpressora = 'belem_impressora'

let fila = Promise.resolve()

function bluetoothDisponivel() {
  return Capacitor.getPlatform() === 'android' &&
    Capacitor.isPluginAvailable('ImpressoraBluetooth')
}

function exigirBluetooth() {
  if (!bluetoothDisponivel()) {
    throw new Error(
      'A impressão Bluetooth está disponível no aplicativo Android.'
    )
  }
}

const observadores = new Set()
let situacao = bluetoothDisponivel() ? 'Verificando' : 'Bluetooth indisponível'

export function estadoLocal() {
  return situacao
}

async function atualizarEstado() {
  let novo = 'Bluetooth indisponível'
  try {
    const estado = await consultarEstadoImpressora()
    const salva = obterImpressoraSalva()
    if (estado.disponivel !== false) {
      novo = !salva ? 'Não configurada'
        : estado.conectado && estado.mac === salva.mac ? 'Conectada' : 'Desconectada'
    }
  } catch {
    novo = 'Bluetooth indisponível'
  }
  if (novo !== situacao) {
    situacao = novo
    observadores.forEach(notificar => notificar())
  }
}

let eventos
function aoRetornar() {
  if (!document.hidden) atualizarEstado()
}

export function observarImpressora(notificar) {
  if (!bluetoothDisponivel()) return () => {}
  if (!observadores.size) {
    document.addEventListener('visibilitychange', aoRetornar)
    eventos = Bluetooth.addListener('estadoAlterado', atualizarEstado)
    atualizarEstado()
  }
  observadores.add(notificar)
  return () => {
    observadores.delete(notificar)
    if (!observadores.size) {
      document.removeEventListener('visibilitychange', aoRetornar)
      eventos.then(evento => evento.remove())
    }
  }
}

function enfileirar(operacao, atualizar = true) {
  const resultado = fila.then(operacao)

  fila = resultado.catch(() => undefined)
  if (atualizar && observadores.size) fila.then(atualizarEstado)

  return resultado
}

function obterImpressoraSalva() {
  try {
    const dados = JSON.parse(
      localStorage.getItem(chaveImpressora) || 'null'
    )

    return dados?.mac ? dados : null
  } catch {
    return null
  }
}

function listarImpressoras() {
  return enfileirar(async () => {
    exigirBluetooth()

    await Bluetooth.autorizar()

    const resultado = await Bluetooth.listar()

    return resultado.dispositivos.sort(
      (a, b) => a.nome.localeCompare(b.nome, 'pt-BR')
    )
  })
}

function conectarImpressora(impressora) {
  return enfileirar(async () => {
    exigirBluetooth()

    const mac = impressora?.mac?.toUpperCase()

    if (!/^([0-9A-F]{2}:){5}[0-9A-F]{2}$/.test(mac || '')) {
      throw new Error('Selecione uma impressora válida.')
    }

    await Bluetooth.autorizar()

    await Bluetooth.conectar({ mac })

    const dados = {
      mac,
      nome: impressora.nome || 'Impressora Bluetooth'
    }

    localStorage.setItem(
      chaveImpressora,
      JSON.stringify(dados)
    )

    return dados
  })
}

function desconectarImpressora() {
  return enfileirar(async () => {
    exigirBluetooth()

    await Bluetooth.desconectar()
  })
}

function esquecerImpressora() {
  return enfileirar(async () => {
    exigirBluetooth()

    await Bluetooth.desconectar()

    localStorage.removeItem(chaveImpressora)
  })
}

function consultarEstadoImpressora() {
  return enfileirar(async () => {
    exigirBluetooth()

    return Bluetooth.estado()
  }, false)
}

function enviarImpressao(bytes, antesDeEnviar) {
  return enfileirar(async () => {
    exigirBluetooth()

    if (
      !(bytes instanceof Uint8Array) ||
      bytes.length === 0 ||
      bytes.length > 65536
    ) {
      throw new Error('Conteúdo de impressão inválido.')
    }

    const impressora = obterImpressoraSalva()

    if (!impressora) {
      throw new Error(
        'Configure uma impressora Bluetooth primeiro.'
      )
    }

    await Bluetooth.autorizar()

    const estado = await Bluetooth.estado()

    if (
      !estado.conectado ||
      estado.mac !== impressora.mac
    ) {
      await Bluetooth.conectar({
        mac: impressora.mac
      })
    }

    let binario = ''

    for (const byte of bytes) {
      binario += String.fromCharCode(byte)
    }

    if (antesDeEnviar) await antesDeEnviar()
    await Bluetooth.enviar({
      dados: btoa(binario)
    })
  })
}

function imprimirTeste() {
  const encoder = new TextEncoder()

  const texto = [
    '          PDV BELEM',
    '--------------------------------',
    'TESTE DE IMPRESSAO BLUETOOTH',
    '',
    '012345678901234567890123456789012345678901234567',
    '',
    'Comunicacao com a impressora.',
    '',
    '',
    ''
  ].join('\n')

  const conteudo = encoder.encode(texto)

  return enviarImpressao(
    new Uint8Array([
      0x1B, 0x40,
      ...conteudo
    ])
  )
}

export {
  bluetoothDisponivel,
  obterImpressoraSalva,
  listarImpressoras,
  conectarImpressora,
  desconectarImpressora,
  esquecerImpressora,
  consultarEstadoImpressora,
  enviarImpressao,
  imprimirTeste
}
