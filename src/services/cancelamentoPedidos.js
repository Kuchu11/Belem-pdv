import { movimentarPendencia } from './pendenciasEntregas'
import {
  doc,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { encerrarOferta } from './entregasDisponiveis'
import { exigirConfirmacao } from './confirmacao'

const situacoesCancelaveis = [
  'recebido',
  'em_preparacao',
  'pronto',
  'em_entrega'
]

function podeCancelarPedido(pedido, administrador) {
  return (
    situacoesCancelaveis.includes(pedido.status) &&
    (
      pedido.statusPagamento === 'pendente' ||
      (
        pedido.statusPagamento === 'pago' &&
        administrador
      )
    )
  )
}

async function cancelarPedido(
  pedidoId,
  statusEsperado,
  pagamentoEsperado,
  motivo,
  estornoConfirmado
) {
  const usuario = auth.currentUser

  if (!usuario) {
    throw new Error('Sua sessão expirou.')
  }

  if (!/^[a-zA-Z0-9]{20}$/.test(pedidoId)) {
    throw new Error('Identificação do pedido inválida.')
  }

  const descricao = String(motivo ?? '').trim()

  if (descricao.length < 5 || descricao.length > 300) {
    throw new Error(
      'Informe um motivo de cancelamento entre 5 e 300 caracteres.'
    )
  }

  if (pagamentoEsperado === 'pago' && estornoConfirmado === true) {
    await exigirConfirmacao('Autorize o cancelamento e o estorno do pedido pago.')
  }
  const referencia = doc(db, 'pedidos', pedidoId)
  const usuarioRef = doc(db, 'usuarios', usuario.uid)

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(referencia)
    const perfilSnapshot = await transaction.get(usuarioRef)

    if (!snapshot.exists()) {
      throw new Error('Pedido não encontrado.')
    }

    const perfil = perfilSnapshot.data()

    if (
      !perfilSnapshot.exists() ||
      !perfil.ativo ||
      !['administrador', 'atendente'].includes(perfil.perfil)
    ) {
      throw new Error('Você não possui permissão para cancelar pedidos.')
    }

    const pedido = snapshot.data()

    if (
      pedido.status !== statusEsperado ||
      pedido.statusPagamento !== pagamentoEsperado
    ) {
      throw new Error(
        'O pedido foi atualizado. Confira a situação novamente.'
      )
    }

    if (
      !podeCancelarPedido(
        pedido,
        perfil.perfil === 'administrador'
      )
    ) {
      throw new Error(
        'Este pedido não pode ser cancelado por você.'
      )
    }

    const pago = pedido.statusPagamento === 'pago'

    if (pago && estornoConfirmado !== true) {
      throw new Error(
        'Confirme a devolução integral do pagamento.'
      )
    }

    if (pedido.tipo === 'entrega' && pedido.status === 'pronto' && !pedido.entregadorId) {
      encerrarOferta(transaction, pedidoId)
    }
    if (pedido.tipo === 'entrega' && pedido.entregadorId) {
      movimentarPendencia(transaction, pedidoId, pedido.entregadorId)
    }
    transaction.update(referencia, {
      status: 'cancelado',
      statusPagamento: pago ? 'estornado' : 'cancelado',
      motivoCancelamento: descricao,
      canceladoPor: usuario.uid,
      canceladoEm: serverTimestamp(),
      estornoCentavos: pago ? pedido.totalCentavos : 0
    })
  })
}

export {
  podeCancelarPedido,
  cancelarPedido
}
