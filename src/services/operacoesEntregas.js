import { movimentarPendencia } from './pendenciasEntregas'
import {
  doc,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { montarPagamentoRecebido } from './recebimentoPedidos'

async function atualizarEntrega(pedidoId, acao, dados = {}) {
  const usuario = auth.currentUser

  if (!usuario) {
    throw new Error('Sua sessão expirou.')
  }

  if (!/^[a-zA-Z0-9]{20}$/.test(pedidoId)) {
    throw new Error('Pedido inválido.')
  }

  if (!['iniciar', 'concluir'].includes(acao)) {
    throw new Error('Operação inválida.')
  }

  const referencia = doc(db, 'pedidos', pedidoId)

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(referencia)

    if (!snapshot.exists()) {
      throw new Error('Pedido não encontrado.')
    }

    const pedido = snapshot.data()

    if (
      pedido.tipo !== 'entrega' ||
      pedido.entregadorId !== usuario.uid
    ) {
      throw new Error('Esta entrega não pertence à sua conta.')
    }

    if (acao === 'iniciar') {
      if (pedido.status !== 'pronto') {
        throw new Error('A situação da entrega foi alterada.')
      }

      transaction.update(referencia, {
        status: 'em_entrega',
        statusAlteradoPor: usuario.uid,
        statusAlteradoEm: serverTimestamp()
      })

      return
    }

    if (pedido.status !== 'em_entrega') {
      throw new Error('A entrega não está em andamento.')
    }

    if (
      pedido.totalCentavos !== dados.totalEsperado ||
      pedido.statusPagamento !== dados.pagamentoEsperado
    ) {
      throw new Error(
        'O pagamento foi atualizado. Confira os dados novamente.'
      )
    }

    const alteracoes = {
      status: 'concluido',
      statusAlteradoPor: usuario.uid,
      statusAlteradoEm: serverTimestamp()
    }

    if (pedido.statusPagamento === 'pendente') {
      if (pedido.momentoPagamento !== 'recebimento') {
        throw new Error('Situação de pagamento inválida.')
      }

      const pagamento = montarPagamentoRecebido(
        dados.valores,
        pedido.totalCentavos
      )

      Object.assign(alteracoes, {
        statusPagamento: 'pago',
        pagamento,
        pagoPor: usuario.uid,
        pagoEm: serverTimestamp()
      })
    } else if (pedido.statusPagamento !== 'pago') {
      throw new Error('O pagamento deste pedido está indisponível.')
    }

    movimentarPendencia(transaction, pedidoId, pedido.entregadorId)
    transaction.update(referencia, alteracoes)
  })
}

export { atualizarEntrega }