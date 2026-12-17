import { movimentarPendencia } from './pendenciasEntregas'
import {
  doc,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { publicarEntrega } from './entregasDisponiveis'

function obterProximaSituacao(pedido) {
  if (pedido.status === 'recebido') {
    return {
      status: 'em_preparacao',
      acao: 'Iniciar preparação'
    }
  }

  if (pedido.status === 'em_preparacao') {
    return {
      status: 'pronto',
      acao: 'Marcar como pronto'
    }
  }

  if (pedido.status === 'pronto') {
    if (pedido.tipo === 'entrega') {
      return {
        status: 'em_entrega',
        acao: 'Iniciar entrega'
      }
    }

    if (pedido.tipo === 'retirada') {
      return {
        status: 'concluido',
        acao: 'Confirmar retirada'
      }
    }

    if (pedido.tipo === 'local') {
      return {
        status: 'concluido',
        acao: 'Concluir pedido'
      }
    }
  }

  if (
    pedido.status === 'em_entrega' &&
    pedido.tipo === 'entrega'
  ) {
    return {
      status: 'concluido',
      acao: 'Concluir entrega'
    }
  }

  return null
}

function dadosSituacao(status, uid) {
  return { status, statusAlteradoPor: uid, statusAlteradoEm: serverTimestamp() }
}

export async function iniciarPreparoNaTransacao(tx, pedidoId, uid) {
  const ref = doc(db, 'pedidos', pedidoId)
  const pedido = (await tx.get(ref)).data()
  if (!pedido) throw new Error('Pedido não encontrado.')
  if (pedido.status !== 'recebido') return false

  tx.update(ref, dadosSituacao(obterProximaSituacao(pedido).status, uid))
  return true
}

async function avancarSituacaoPedido(
  pedidoId,
  statusEsperado
) {
  const usuario = auth.currentUser

  if (!usuario) {
    throw new Error('Sua sessão expirou.')
  }

  if (!/^[a-zA-Z0-9]{20}$/.test(pedidoId)) {
    throw new Error('Identificação do pedido inválida.')
  }

  const referencia = doc(db, 'pedidos', pedidoId)

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(referencia)

    if (!snapshot.exists()) {
      throw new Error('Pedido não encontrado.')
    }

    const pedido = snapshot.data()

    if (pedido.status !== statusEsperado) {
      throw new Error(
        'A situação do pedido foi alterada. Confira novamente.'
      )
    }

    const proxima = obterProximaSituacao(pedido)

    if (!proxima) {
      throw new Error(
        'Este pedido não possui outra etapa disponível.'
      )
    }

    if (proxima.status === 'em_entrega') {
      if (!pedido.entregadorId) {
        throw new Error(
          'Selecione um entregador antes de iniciar a entrega.'
        )
      }

      const entregadorSnapshot = await transaction.get(
        doc(db, 'usuarios', pedido.entregadorId)
      )

      const entregador = entregadorSnapshot.data()

      if (
        !entregadorSnapshot.exists() ||
        entregador.ativo !== true ||
        entregador.perfil !== 'entregador'
      ) {
        throw new Error(
          'Selecione um entregador que esteja ativo.'
        )
      }
    }

    if (
      proxima.status === 'concluido' &&
      pedido.statusPagamento !== 'pago'
    ) {
      throw new Error(
        'Registre o pagamento antes de concluir o pedido.'
      )
    }

    const alteracoes = dadosSituacao(proxima.status, usuario.uid)
    await publicarEntrega(transaction, pedidoId, { ...pedido, ...alteracoes })
    if (proxima.status === 'concluido' && pedido.tipo === 'entrega') {
      movimentarPendencia(transaction, pedidoId, pedido.entregadorId)
    }
    transaction.update(referencia, alteracoes)

    return proxima.status
  })
}

export {
  obterProximaSituacao,
  avancarSituacaoPedido
}
