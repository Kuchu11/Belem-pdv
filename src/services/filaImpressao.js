import {
  collection, doc, onSnapshot, query, runTransaction, serverTimestamp, where
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { consultarOrigem } from './consultaComprovantes'
import { imprimirComprovante } from './comprovantes'
import { iniciarPreparoNaTransacao } from './situacaoPedidos'
import { estadoLocal } from './impressora'

export const configuracao = doc(db, 'configuracoes', 'impressao')
const prova = doc(db, 'controleImpressao', 'dispositivo')
const fila = collection(db, 'filaImpressao')
const agora = serverTimestamp

function identificador(chave) {
  const salvo = localStorage.getItem(chave)
  if (salvo) return salvo
  const valor = crypto.randomUUID()
  localStorage.setItem(chave, valor)
  return valor
}

export function dispositivo() {
  return identificador('belem_dispositivo')
}

function autenticar(tx) {
  tx.set(prova, {
    segredo: identificador('belem_chave_central'),
    dispositivo: dispositivo(),
    atualizado: agora()
  })
}

export function disponivel(central) {
  return Boolean(central?.ativa && central.online &&
    Date.now() - central.atualizado?.toMillis() < 90000)
}

function pertence(central) {
  return central?.ativa && central.uid === auth.currentUser?.uid &&
    central.dispositivo === dispositivo()
}

export function configurarCentral(acao) {
  return runTransaction(db, async tx => {
    const anterior = (await tx.get(configuracao)).data()
    const online = !document.hidden && estadoLocal() === 'Conectada'
    if (acao === 'ativar') {
      if (!online) throw new Error('Conecte a impressora neste Android.')
      if (anterior?.ativa && Date.now() - anterior.atualizado.toMillis() < 90000) {
        throw new Error('Outra central está ativa. Desative-a primeiro.')
      }
    } else if (!pertence(anterior)) {
      throw new Error('A central mudou de dispositivo.')
    }
    autenticar(tx)
    tx.set(configuracao, {
      uid: auth.currentUser.uid, dispositivo: dispositivo(),
      ativa: acao !== 'desativar', online: acao !== 'desativar' && online,
      atualizado: agora()
    })
  })
}

export async function referenciaImpressao({ tipo, origem, lancamento }, texto) {
  const entrada = JSON.stringify([tipo, origem, lancamento, texto])
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(entrada))
  const id = Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('')
  return doc(fila, id)
}

const enviosLocais = new Set()

async function conferirPedido(tx, id) {
  const pedido = (await tx.get(doc(db, 'pedidos', id))).data()
  if (!pedido || pedido.status === 'cancelado') {
    throw new Error('Pedido cancelado ou indisponível.')
  }
  return pedido.status
}

async function conferirEnvio(id, ref) {
  return runTransaction(db, async tx => {
    const status = await conferirPedido(tx, id)
    const item = ref && (await tx.get(ref)).data()
    if (['pendente', 'processando'].includes(item?.estado)) {
      throw new Error('A central já está processando esta via. Confira a fila.')
    }
    return status !== 'recebido' || Boolean(item)
  })
}

export async function imprimirLocal(fonte, texto, ref, confirmarVia) {
  if (fonte.tipo !== 'cozinha') return imprimirComprovante(texto)

  const id = fonte.origem
  const uid = auth.currentUser?.uid
  if (!uid) throw new Error('Sua sessão expirou.')
  if (enviosLocais.has(id)) throw new Error('Envio para a cozinha em andamento.')
  enviosLocais.add(id)
  let fase = 'antes'
  try {
    await imprimirComprovante(texto, async () => {
      if (await conferirEnvio(id, ref) && !confirmarVia()) {
        throw new Error('Nova via cancelada.')
      }
      if (auth.currentUser?.uid !== uid) throw new Error('Sessão alterada.')
      fase = 'enviando'
    })
    fase = 'enviado'
    return await runTransaction(db, tx => {
      if (auth.currentUser?.uid !== uid) throw new Error('Sessão alterada.')
      return iniciarPreparoNaTransacao(tx, id, uid)
    })
  } catch (erro) {
    if (fase === 'enviado') {
      throw new Error('Dados enviados ao Bluetooth. Confira o papel e o status em Pedidos. Se necessário, inicie o preparo manualmente sem reimprimir.', { cause: erro })
    }
    if (fase === 'enviando') {
      throw new Error('Envio Bluetooth incerto. Confira o papel e o pedido antes de repetir.', { cause: erro })
    }
    throw erro
  } finally {
    enviosLocais.delete(id)
  }
}

export function solicitar(ref, fonte, anterior, confirmado = false) {
  return runTransaction(db, async tx => {
    const central = (await tx.get(configuracao)).data()
    if (!disponivel(central)) throw new Error('Central indisponível.')
    const atual = (await tx.get(ref)).data()
    if (atual?.tentativa !== anterior?.tentativa ||
        (atual && !['enviado', 'erro', 'incerto'].includes(atual.estado))) {
      throw new Error('Solicitação já registrada. Confira o estado antes de reimprimir.')
    }
    if (fonte.tipo === 'cozinha') {
      const status = await conferirPedido(tx, fonte.origem)
      if (status !== 'recebido' && !anterior && !confirmado) return false
    }
    tx.set(ref, {
      ...fonte, uid: auth.currentUser.uid, estado: 'pendente',
      tentativa: (atual?.tentativa || 0) + 1, criado: agora(), atualizado: agora(),
      dispositivo: '', reserva: ''
    })
    return true
  })
}

async function transicao(ref, pedido, estado, reserva) {
  return runTransaction(db, async tx => {
    const central = (await tx.get(configuracao)).data()
    if (!pertence(central) || !disponivel(central)) return false
    const atual = (await tx.get(ref)).data()
    if (!atual || atual.estado !== pedido.estado || atual.tentativa !== pedido.tentativa ||
        atual.reserva !== pedido.reserva) return false
    if (estado === 'enviado' && atual.tipo === 'cozinha') {
      await iniciarPreparoNaTransacao(tx, atual.origem, central.uid)
    }
    autenticar(tx)
    tx.update(ref, {
      estado, atualizado: agora(), dispositivo: dispositivo(),
      reserva: reserva || pedido.reserva
    })
    return true
  })
}

async function processar(snapshot, ativo) {
  const pedido = snapshot.data()
  const ref = snapshot.ref
  const idade = Date.now() - pedido.atualizado.toMillis()
  if (pedido.estado === 'processando') {
    if (idade >= 120000) await transicao(ref, pedido, 'incerto')
    return
  }
  if (idade >= 300000) {
    await transicao(ref, pedido, 'erro')
    return
  }
  const reserva = crypto.randomUUID()
  if (!await transicao(ref, pedido, 'processando', reserva)) return
  const reservado = { ...pedido, estado: 'processando', reserva }
  let resultado = 'erro'
  try {
    const texto = await consultarOrigem(pedido)
    const destino = await referenciaImpressao(pedido, texto)
    if (destino.id === ref.id && ativo()) {
      await imprimirComprovante(texto, async () => {
        const inicio = Date.now()
        const valido = await runTransaction(db, async tx => {
          const central = (await tx.get(configuracao)).data()
          const atual = (await tx.get(ref)).data()
          return pertence(central) && disponivel(central) &&
            atual?.estado === 'processando' && atual.reserva === reserva &&
            Date.now() - atual.atualizado.toMillis() < 60000
        })
        if (!valido || !ativo() || Date.now() - inicio > 15000) {
          throw new Error('Reserva expirada.')
        }
        resultado = 'incerto'
      })
      resultado = 'enviado'
    }
  } catch {
    // Após iniciar o envio, a falha pode ter ocorrido depois da saída do papel.
  }
  await transicao(ref, reservado, resultado)
}

export function consumirFila(ativo, falhou) {
  let aberto = true
  let ocupado = false
  let pendentes = []
  let anteriores = []
  const podeEnviar = () => aberto && ativo() && !document.hidden &&
    estadoLocal() === 'Conectada'

  async function executar() {
    if (ocupado || !podeEnviar()) return
    ocupado = true
    try {
      while (pendentes.length && podeEnviar()) {
        await processar(pendentes.shift(), podeEnviar)
      }
    } catch {
      if (aberto) falhou()
    } finally {
      ocupado = false
    }
  }

  const consulta = query(fila, where('estado', 'in', ['pendente', 'processando']))
  const cancelar = onSnapshot(consulta, { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) return
    pendentes = snapshot.docs.sort((a, b) =>
      a.data().criado.toMillis() - b.data().criado.toMillis() || a.id.localeCompare(b.id)
    )
    anteriores = pendentes.slice()
    executar()
  }, falhou)
  const verificar = setInterval(() => {
    if (!ocupado && podeEnviar()) {
      pendentes = anteriores.slice()
      executar()
    }
  }, 30000)
  return () => {
    aberto = false
    clearInterval(verificar)
    cancelar()
  }
}
