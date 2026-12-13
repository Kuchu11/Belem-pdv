import {
  collection,
  doc,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  getDocFromServer,
  getDocsFromServer
} from 'firebase/firestore'
import { db } from './firebase'

const tamanhoPagina = 20

function dataHojeComandas() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Fortaleza',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date())
}

function validarPeriodo(dataInicial, dataFinal) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(dataInicial) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(dataFinal)
  ) {
    throw new Error('Informe um período válido.')
  }

  const inicio = new Date(
    `${dataInicial}T00:00:00-03:00`
  )

  const fim = new Date(
    `${dataFinal}T00:00:00-03:00`
  )

  if (
    !Number.isFinite(inicio.getTime()) ||
    !Number.isFinite(fim.getTime()) ||
    inicio > fim
  ) {
    throw new Error('Confira as datas informadas.')
  }

  fim.setTime(fim.getTime() + 86400000)

  if (
    fim.getTime() - inicio.getTime() >
    31 * 86400000
  ) {
    throw new Error(
      'Selecione um período de até 31 dias.'
    )
  }

  return { inicio, fim }
}

async function consultarHistoricoComandas(
  dataInicial,
  dataFinal,
  mesa = '',
  cursor = null
) {
  const { inicio, fim } = validarPeriodo(
    dataInicial,
    dataFinal
  )

  const numeroMesa = mesa === ''
    ? null
    : Number(mesa)

  if (
    numeroMesa !== null &&
    (
      !Number.isInteger(numeroMesa) ||
      numeroMesa < 1 ||
      numeroMesa > 100
    )
  ) {
    throw new Error('Informe um número de mesa válido.')
  }

  const encontrados = []
  let cursorConsulta = cursor
  let terminou = false

  const tamanhoLote = numeroMesa === null
    ? tamanhoPagina + 1
    : 50

  while (
    encontrados.length <= tamanhoPagina &&
    !terminou
  ) {
    const filtros = [
      where('pagaEm', '>=', inicio),
      where('pagaEm', '<', fim),
      orderBy('pagaEm', 'desc')
    ]

    if (cursorConsulta) {
      filtros.push(startAfter(cursorConsulta))
    }

    filtros.push(limit(tamanhoLote))

    const snapshot = await getDocsFromServer(
      query(
        collection(db, 'comandas'),
        ...filtros
      )
    )

    if (snapshot.empty) {
      break
    }

    if (snapshot.metadata.hasPendingWrites) {
      throw new Error(
        'Existem alterações aguardando confirmação.'
      )
    }

    for (const documento of snapshot.docs) {
      const comanda = documento.data()

      if (
        comanda.status === 'paga' &&
        (
          numeroMesa === null ||
          comanda.mesaNumero === numeroMesa
        )
      ) {
        encontrados.push(documento)
      }

      if (encontrados.length > tamanhoPagina) {
        break
      }
    }

    cursorConsulta = snapshot.docs.at(-1)
    terminou = snapshot.size < tamanhoLote
  }

  const documentos = encontrados.slice(
    0,
    tamanhoPagina
  )

  return {
    comandas: documentos.map((documento) => ({
      ...documento.data(),
      id: documento.id
    })),
    cursor: documentos.at(-1) ?? null,
    possuiMais: encontrados.length > tamanhoPagina
  }
}

async function consultarConsumoComanda(comandaId) {
  const referencia = doc(
    db,
    'comandas',
    comandaId
  )

  const snapshot = await getDocFromServer(
    referencia
  )

  if (
    !snapshot.exists() ||
    snapshot.data().status !== 'paga'
  ) {
    throw new Error(
      'Comanda paga não encontrada.'
    )
  }

  if (snapshot.metadata.hasPendingWrites) {
    throw new Error(
      'Aguarde a confirmação do pagamento.'
    )
  }

  const comanda = snapshot.data()

  const lancamentosSnapshot =
    await getDocsFromServer(
      query(
        collection(referencia, 'lancamentos'),
        orderBy('criadoEm', 'asc')
      )
    )

  if (lancamentosSnapshot.metadata.hasPendingWrites) {
    throw new Error(
      'Aguarde a confirmação dos lançamentos.'
    )
  }

  const lancamentos = lancamentosSnapshot.docs.map(
    (documento) => ({
      ...documento.data(),
      id: documento.id
    })
  )

  const total = lancamentos.reduce(
    (soma, lancamento) =>
      soma + lancamento.totalCentavos,
    0
  )

  const quantidade = lancamentos.reduce(
    (soma, lancamento) =>
      soma + lancamento.totalItens,
    0
  )

  if (
    total !== comanda.totalCentavos ||
    quantidade !== comanda.totalItens
  ) {
    throw new Error(
      'Os lançamentos desta comanda estão incompletos.'
    )
  }

  return lancamentos
}

export {
  dataHojeComandas,
  consultarHistoricoComandas,
  consultarConsumoComanda
}