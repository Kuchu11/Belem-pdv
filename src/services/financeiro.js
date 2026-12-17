import {
  collection,
  query,
  where,
  getDocsFromServer
} from 'firebase/firestore'
import { db } from './firebase'
import { exigirConfirmacao } from './confirmacao'

const formasPagamento = [
  'pixCentavos',
  'dinheiroCentavos',
  'creditoCentavos',
  'debitoCentavos'
]

const diaMs = 86400000

function dataHoje() {
  const partes = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Fortaleza',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(new Date())

  const obter = (tipo) =>
    partes.find((parte) => parte.type === tipo).value

  return `${obter('year')}-${obter('month')}-${obter('day')}`
}

function converterData(valor) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    throw new Error('Informe uma data válida.')
  }

  const data = new Date(`${valor}T00:00:00Z`)

  if (
    Number.isNaN(data.getTime()) ||
    data.toISOString().slice(0, 10) !== valor
  ) {
    throw new Error('Informe uma data válida.')
  }

  return data.getTime() + 3 * 60 * 60 * 1000
}

function criarResumo() {
  return {
    bruto: 0,
    estornos: 0,
    liquido: 0
  }
}

function validarPagamento(pagamento, total) {
  if (
    !pagamento ||
    !Number.isSafeInteger(total) ||
    total < 0
  ) {
    throw new Error('Existe um pagamento com dados inconsistentes.')
  }

  let soma = 0

  for (const campo of formasPagamento) {
    const valor = pagamento[campo]

    if (!Number.isSafeInteger(valor) || valor < 0) {
      throw new Error('Existe um pagamento com valores inválidos.')
    }

    soma += valor
  }

  if (soma !== total) {
    throw new Error('Existe um pagamento que não corresponde ao total da venda.')
  }
}

async function consultarPeriodo(
  colecao,
  campo,
  inicio,
  fim
) {
  const consulta = query(
    collection(db, colecao),
    where(campo, '>=', inicio),
    where(campo, '<', fim)
  )

  const snapshot = await getDocsFromServer(consulta)

  if (
    snapshot.metadata.fromCache ||
    snapshot.metadata.hasPendingWrites
  ) {
    throw new Error('Aguarde a sincronização dos dados financeiros.')
  }

  return snapshot.docs.map((documento) => ({
    ...documento.data(),
    id: documento.id
  }))
}

async function consultarFinanceiro(dataInicial, dataFinal) {
  const inicioMs = converterData(dataInicial)
  const fimMs = converterData(dataFinal) + diaMs

  if (fimMs <= inicioMs) {
    throw new Error('Confira o período selecionado.')
  }

  if (fimMs - inicioMs > 31 * diaMs) {
    throw new Error('Selecione um período de até 31 dias.')
  }

  await exigirConfirmacao('Autorize a consulta do relatório financeiro.')
  const inicio = new Date(inicioMs)
  const fim = new Date(fimMs)

  const [
    pedidos,
    comandas,
    cancelamentos
  ] = await Promise.all([
    consultarPeriodo(
      'pedidos',
      'pagoEm',
      inicio,
      fim
    ),
    consultarPeriodo(
      'comandas',
      'pagaEm',
      inicio,
      fim
    ),
    consultarPeriodo(
      'pedidos',
      'canceladoEm',
      inicio,
      fim
    )
  ])

  const totais = criarResumo()

  const pagamentos = Object.fromEntries(
    formasPagamento.map((campo) => [
      campo,
      criarResumo()
    ])
  )

  const origens = {
    local: criarResumo(),
    mesa: criarResumo(),
    retirada: criarResumo(),
    entrega: criarResumo()
  }

  const entregadores = new Map()

  let vendasPagas = 0
  let quantidadeEstornos = 0
  let quantidadeCancelamentos = 0

  function registrarMovimento(
    pagamento,
    total,
    origem,
    estorno = false
  ) {
    validarPagamento(pagamento, total)

    if (!Object.hasOwn(origens, origem)) {
      throw new Error('Existe uma venda com origem inválida.')
    }

    const campo = estorno ? 'estornos' : 'bruto'
    const sinal = estorno ? -1 : 1

    totais[campo] += total
    totais.liquido += total * sinal

    origens[origem][campo] += total
    origens[origem].liquido += total * sinal

    for (const forma of formasPagamento) {
      pagamentos[forma][campo] += pagamento[forma]

      pagamentos[forma].liquido +=
        pagamento[forma] * sinal
    }
  }

  for (const pedido of pedidos) {
    if (
      !['pago', 'estornado'].includes(
        pedido.statusPagamento
      )
    ) {
      throw new Error('Existe um pedido com situação financeira inconsistente.')
    }

    registrarMovimento(
      pedido.pagamento,
      pedido.totalCentavos,
      pedido.tipo
    )

    vendasPagas += 1

    if (
      pedido.tipo === 'entrega' &&
      pedido.entregadorId &&
      pedido.pagoPor === pedido.entregadorId
    ) {
      const atual = entregadores.get(
        pedido.entregadorId
      ) || {
        id: pedido.entregadorId,
        nome: pedido.entregadorNome || 'Entregador',
        pedidos: 0,
        dinheiroCentavos: 0,
        pixCentavos: 0,
        creditoCentavos: 0,
        debitoCentavos: 0,
        totalCentavos: 0
      }

      atual.pedidos += 1
      atual.totalCentavos += pedido.totalCentavos

      for (const campo of formasPagamento) {
        atual[campo] += pedido.pagamento[campo]
      }

      entregadores.set(pedido.entregadorId, atual)
    }
  }

  for (const comanda of comandas) {
    if (comanda.status !== 'paga') {
      throw new Error('Existe uma comanda com situação financeira inconsistente.')
    }

    registrarMovimento(
      comanda.pagamento,
      comanda.totalCentavos,
      'mesa'
    )

    vendasPagas += 1
  }

  for (const pedido of cancelamentos) {
    quantidadeCancelamentos += 1

    if (
      pedido.statusPagamento === 'cancelado' &&
      pedido.estornoCentavos === 0
    ) {
      continue
    }

    if (
      pedido.statusPagamento !== 'estornado' ||
      pedido.estornoCentavos !== pedido.totalCentavos
    ) {
      throw new Error('Existe um cancelamento com dados financeiros inconsistentes.')
    }

    registrarMovimento(
      pedido.pagamento,
      pedido.estornoCentavos,
      pedido.tipo,
      true
    )

    quantidadeEstornos += 1
  }

  return {
    dataInicial,
    dataFinal,
    totais,
    pagamentos,
    origens,
    vendasPagas,
    quantidadeEstornos,
    quantidadeCancelamentos,
    entregadores: Array.from(entregadores.values())
      .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
    consultadoEm: new Date()
  }
}

export {
  dataHoje,
  consultarFinanceiro
}
