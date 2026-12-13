import {
  doc,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore'
import { auth, db } from './firebase'

const formasPagamento = [
  'pix',
  'dinheiro',
  'credito',
  'debito'
]

function podeReceberPagamento(pedido) {
  return (
    pedido.statusPagamento === 'pendente' &&
    pedido.momentoPagamento === 'recebimento' &&
    (
      (
        ['local', 'retirada'].includes(pedido.tipo) &&
        pedido.status === 'pronto'
      ) ||
      (
        pedido.tipo === 'entrega' &&
        pedido.status === 'em_entrega'
      )
    )
  )
}

function converterCentavos(valor) {
  const texto = String(valor ?? '').trim()

  if (!texto) return 0

  if (!/^\d{1,10}([,.]\d{1,2})?$/.test(texto)) {
    throw new Error('Informe valores monetários válidos.')
  }

  const [inteiro, decimal = ''] = texto
    .replace(',', '.')
    .split('.')

  return (
    Number(inteiro) * 100 +
    Number(decimal.padEnd(2, '0'))
  )
}

function montarPagamentoRecebido(valores, total) {
  const pagamento = Object.fromEntries(
    formasPagamento.map((forma) => [
      `${forma}Centavos`,
      converterCentavos(valores[forma])
    ])
  )

  const distribuido = Object.values(pagamento).reduce(
    (soma, valor) => soma + valor,
    0
  )

  if (
    !Number.isSafeInteger(total) ||
    total < 0 ||
    total > 1000000000000 ||
    distribuido !== total
  ) {
    throw new Error(
      'Os valores informados devem corresponder ao total do pedido.'
    )
  }

  const dinheiro = pagamento.dinheiroCentavos

  const recebido = dinheiro > 0
    ? converterCentavos(valores.dinheiroRecebido)
    : 0

  if (recebido < dinheiro) {
    throw new Error(
      'Confira o valor recebido em dinheiro.'
    )
  }

  pagamento.dinheiroRecebidoCentavos = recebido
  pagamento.trocoCentavos = recebido - dinheiro

  return pagamento
}

async function registrarRecebimentoPedido(
  pedidoId,
  totalEsperado,
  valores
) {
  const usuario = auth.currentUser

  if (!usuario) {
    throw new Error('Sua sessão expirou.')
  }

  if (!/^[a-zA-Z0-9]{20}$/.test(pedidoId)) {
    throw new Error('Identificação do pedido inválida.')
  }

  const pagamento = montarPagamentoRecebido(
    valores,
    totalEsperado
  )

  const referencia = doc(db, 'pedidos', pedidoId)

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(referencia)

    if (!snapshot.exists()) {
      throw new Error('Pedido não encontrado.')
    }

    const pedido = snapshot.data()

    if (pedido.statusPagamento === 'pago') {
      throw new Error(
        'Este pedido já possui pagamento registrado.'
      )
    }

    if (!podeReceberPagamento(pedido)) {
      throw new Error(
        'O pedido ainda não está disponível para recebimento.'
      )
    }

    if (pedido.totalCentavos !== totalEsperado) {
      throw new Error(
        'O valor do pedido foi alterado. Confira novamente.'
      )
    }

    transaction.update(referencia, {
      statusPagamento: 'pago',
      pagamento,
      pagoPor: usuario.uid,
      pagoEm: serverTimestamp()
    })
  })
}

export {
  podeReceberPagamento,
  montarPagamentoRecebido,
  registrarRecebimentoPedido
}