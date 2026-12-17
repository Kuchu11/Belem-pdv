import {
  collection,
  doc,
  query,
  where,
  orderBy,
  getDocFromServer,
  getDocsFromServer
} from 'firebase/firestore'
import { db } from './firebase'
import { exigirConfirmacao } from './confirmacao'
import {
  gerarComprovantePedido,
  gerarPedidoCozinha,
  gerarComprovanteComanda,
  gerarLancamentoCozinha,
  gerarComprovanteCaixa
} from './comprovantes'

async function consultarDocumento(referencia) {
  const snapshot = await getDocFromServer(referencia)

  if (!snapshot.exists()) {
    throw new Error('Registro não encontrado.')
  }

  if (snapshot.metadata.hasPendingWrites) {
    throw new Error('Aguarde a confirmação do servidor.')
  }

  return {
    ...snapshot.data(),
    id: snapshot.id
  }
}

async function consultarLista(consulta) {
  const snapshot = await getDocsFromServer(consulta)

  if (snapshot.metadata.hasPendingWrites) {
    throw new Error('Aguarde a confirmação do servidor.')
  }

  return snapshot.docs.map((documento) => ({
    ...documento.data(),
    id: documento.id
  }))
}

async function consultarComprovantePedido(pedidoId) {
  const pedido = await consultarDocumento(
    doc(db, 'pedidos', pedidoId)
  )

  return gerarComprovantePedido(pedido)
}

async function consultarPedidoCozinha(pedidoId) {
  const pedido = await consultarDocumento(
    doc(db, 'pedidos', pedidoId)
  )

  if (pedido.status === 'cancelado') {
    throw new Error(
      'Não é possível enviar um pedido cancelado para a cozinha.'
    )
  }

  return gerarPedidoCozinha(pedido)
}

async function consultarComprovanteComanda(comandaId) {
  const referencia = doc(db, 'comandas', comandaId)

  const comanda = await consultarDocumento(referencia)

  if (comanda.status === 'cancelada') {
    throw new Error('Esta comanda foi cancelada.')
  }

  const lancamentos = await consultarLista(
    query(
      collection(referencia, 'lancamentos'),
      orderBy('criadoEm', 'asc')
    )
  )

  const total = lancamentos.reduce(
    (soma, item) => soma + item.totalCentavos,
    0
  )

  const quantidade = lancamentos.reduce(
    (soma, item) => soma + item.totalItens,
    0
  )

  const atualizado = await consultarDocumento(referencia)

  if (
    total !== atualizado.totalCentavos ||
    quantidade !== atualizado.totalItens ||
    comanda.status !== atualizado.status ||
    comanda.ultimoLancamentoId !== atualizado.ultimoLancamentoId
  ) {
    throw new Error(
      'A comanda foi atualizada. Gere o comprovante novamente.'
    )
  }

  if (lancamentos.length === 0) {
    throw new Error('Esta comanda ainda não possui consumo.')
  }

  return gerarComprovanteComanda(
    atualizado,
    lancamentos
  )
}

async function consultarLancamentoCozinha(
  comandaId,
  lancamentoId
) {
  const comanda = await consultarDocumento(
    doc(db, 'comandas', comandaId)
  )

  if (comanda.status === 'cancelada') {
    throw new Error('Esta comanda foi cancelada.')
  }

  const lancamento = await consultarDocumento(
    doc(
      db,
      'comandas',
      comandaId,
      'lancamentos',
      lancamentoId
    )
  )

  return gerarLancamentoCozinha(
    comanda,
    lancamento
  )
}

async function consultarComprovanteCaixa(caixaId) {
  await exigirConfirmacao('Autorize o acesso ao comprovante de fechamento de caixa.', 'fechamentos')
  const caixa = await consultarDocumento(
    doc(db, 'caixas', caixaId)
  )

  const movimentos = await consultarLista(
    query(
      collection(db, 'movimentosCaixa'),
      where('caixaId', '==', caixaId)
    )
  )

  if (movimentos.length !== caixa.versao) {
    throw new Error(
      'Os movimentos do fechamento estão incompletos.'
    )
  }

  return gerarComprovanteCaixa(
    caixa,
    movimentos
  )
}

const geradores = {
  pedido: consultarComprovantePedido,
  cozinha: consultarPedidoCozinha,
  comanda: consultarComprovanteComanda,
  lancamento: consultarLancamentoCozinha,
  caixa: consultarComprovanteCaixa
}

export function consultarOrigem({ tipo, origem, lancamento }) {
  return geradores[tipo](origem, lancamento)
}

function preparar(tipo) {
  return async (origem, lancamento = '') => {
    const fonte = { tipo, origem, lancamento }
    return { fonte, texto: await consultarOrigem(fonte) }
  }
}

const pedido = preparar('pedido')
const cozinha = preparar('cozinha')
const comanda = preparar('comanda')
const lancamento = preparar('lancamento')
const caixa = preparar('caixa')

export {
  pedido as consultarComprovantePedido,
  cozinha as consultarPedidoCozinha,
  comanda as consultarComprovanteComanda,
  lancamento as consultarLancamentoCozinha,
  caixa as consultarComprovanteCaixa
}
