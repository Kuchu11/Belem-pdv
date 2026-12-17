import {
  collection,
  doc,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  getDocFromServer,
  getDocsFromServer,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { exigirConfirmacao } from './confirmacao'

const estadoRef = doc(db, 'configuracoes', 'caixa')

const entradas = [
  'suprimento',
  'venda_pedido',
  'venda_comanda',
  'repasse_entregador'
]

const tipos = [
  ...entradas,
  'sangria',
  'estorno_pedido'
]

const limite = 1000000000000

function usuarioAtual() {
  const usuario = auth.currentUser

  if (!usuario) {
    throw new Error('Sua sessão expirou.')
  }

  return usuario
}

function converterValor(valor) {
  const texto = String(valor ?? '').trim()

  if (!/^\d{1,10}([,.]\d{1,2})?$/.test(texto)) {
    throw new Error('Informe um valor monetário válido.')
  }

  const [inteiro, decimal = ''] = texto
    .replace(',', '.')
    .split('.')

  const centavos =
    Number(inteiro) * 100 +
    Number(decimal.padEnd(2, '0'))

  if (!Number.isSafeInteger(centavos) || centavos > limite) {
    throw new Error('Valor acima do limite permitido.')
  }

  return centavos
}

function exigirCaixa(snapshot, sessaoId) {
  const caixa = snapshot.data()

  if (
    !snapshot.exists() ||
    caixa.status !== 'aberto' ||
    caixa.sessaoId !== sessaoId
  ) {
    throw new Error('O caixa foi fechado ou alterado.')
  }

  return caixa
}

function observarCaixa(onSuccess, onError) {
  return onSnapshot(
    estadoRef,
    { includeMetadataChanges: true },
    (snapshot) => {
      const sincronizado =
        !snapshot.metadata.fromCache &&
        !snapshot.metadata.hasPendingWrites

      onSuccess(
        sincronizado && snapshot.exists()
          ? snapshot.data()
          : null,
        sincronizado
      )
    },
    onError
  )
}

function observarMovimentos(sessaoId, onSuccess, onError) {
  const consulta = query(
    collection(db, 'movimentosCaixa'),
    where('caixaId', '==', sessaoId)
  )

  return onSnapshot(
    consulta,
    { includeMetadataChanges: true },
    (snapshot) => {
      const sincronizado =
        !snapshot.metadata.fromCache &&
        !snapshot.metadata.hasPendingWrites

      const movimentos = sincronizado
        ? snapshot.docs.map((documento) => ({
            ...documento.data(),
            id: documento.id
          }))
        : []

      movimentos.sort((a, b) =>
        (b.criadoEm?.toMillis?.() ?? 0) -
        (a.criadoEm?.toMillis?.() ?? 0)
      )

      onSuccess(movimentos, sincronizado)
    },
    onError
  )
}

async function abrirCaixa(valorInicial) {
  const usuario = usuarioAtual()
  const saldo = converterValor(valorInicial)

  const sessaoId = doc(
    collection(db, 'caixas')
  ).id

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(estadoRef)

    if (
      snapshot.exists() &&
      snapshot.data().status !== 'fechado'
    ) {
      throw new Error('Já existe um caixa aberto.')
    }

    transaction.set(estadoRef, {
      sessaoId,
      status: 'aberto',
      saldoInicialCentavos: saldo,
      saldoEsperadoCentavos: saldo,
      abertoPor: usuario.uid,
      abertoEm: serverTimestamp(),
      ultimoMovimentoId: '',
      versao: 0
    })
  })
}

function identificarMovimento(tipo, origemId) {
  if (tipo === 'venda_comanda') {
    return `comanda-${origemId}`
  }

  if (tipo === 'estorno_pedido') {
    return `estorno-${origemId}`
  }

  return `pedido-${origemId}`
}

function tipoRecebimentoPedido(pedido) {
  return (
    pedido.tipo === 'entrega' &&
    pedido.entregadorId &&
    pedido.pagoPor === pedido.entregadorId
  )
    ? 'repasse_entregador'
    : 'venda_pedido'
}

function valorOrigem(tipo, dados) {
  const valor = dados.pagamento?.dinheiroCentavos

  if (!Number.isSafeInteger(valor) || valor <= 0) {
    throw new Error('Não existe pagamento em dinheiro para esta operação.')
  }

  if (tipo === 'venda_comanda') {
    if (dados.status !== 'paga' || !dados.pagaEm) {
      throw new Error('A comanda não possui pagamento confirmado.')
    }
  } else if (tipo === 'estorno_pedido') {
    if (
      dados.status !== 'cancelado' ||
      dados.statusPagamento !== 'estornado' ||
      dados.estornoCentavos !== dados.totalCentavos
    ) {
      throw new Error('O estorno não está confirmado.')
    }
  } else if (
    !['pago', 'estornado'].includes(dados.statusPagamento) ||
    !dados.pagoEm ||
    tipoRecebimentoPedido(dados) !== tipo
  ) {
    throw new Error('O recebimento não corresponde à operação selecionada.')
  }

  return valor
}

async function registrarMovimentoCaixa(sessaoId, dados) {
  const usuario = usuarioAtual()
  const { tipo } = dados

  if (!tipos.includes(tipo)) {
    throw new Error('Movimentação inválida.')
  }

  const manual = ['suprimento', 'sangria'].includes(tipo)
  const origemId = manual ? '' : dados.origemId
  const descricao = String(dados.descricao ?? '').trim()

  if (descricao.length < 5 || descricao.length > 200) {
    throw new Error('Informe uma descrição entre 5 e 200 caracteres.')
  }

  if (!manual && !/^[a-zA-Z0-9]{20}$/.test(origemId)) {
    throw new Error('Identificação da venda inválida.')
  }

  const movimentoId = manual
    ? `manual-${doc(collection(db, 'movimentosCaixa')).id}`
    : identificarMovimento(tipo, origemId)

  const movimentoRef = doc(
    db,
    'movimentosCaixa',
    movimentoId
  )

  return runTransaction(db, async (transaction) => {
    const estado = await transaction.get(estadoRef)
    const caixa = exigirCaixa(estado, sessaoId)

    const existente = await transaction.get(movimentoRef)

    if (existente.exists()) {
      return false
    }

    let valor

    if (manual) {
      valor = converterValor(dados.valor)
    } else {
      const colecao = tipo === 'venda_comanda'
        ? 'comandas'
        : 'pedidos'

      const origem = await transaction.get(
        doc(db, colecao, origemId)
      )

      if (!origem.exists()) {
        throw new Error('Venda não encontrada.')
      }

      valor = valorOrigem(tipo, origem.data())

      if (valor !== dados.valorCentavos) {
        throw new Error('O valor da operação foi alterado. Atualize a consulta.')
      }
    }

    if (valor <= 0 || valor > limite) {
      throw new Error('Informe um valor maior que zero.')
    }

    const saldo = caixa.saldoEsperadoCentavos +
      (entradas.includes(tipo) ? valor : -valor)

    if (
      !Number.isSafeInteger(saldo) ||
      saldo < 0 ||
      saldo > limite
    ) {
      throw new Error('Saldo insuficiente ou acima do limite do caixa.')
    }

    transaction.set(movimentoRef, {
      caixaId: sessaoId,
      tipo,
      origemId,
      descricao,
      valorCentavos: valor,
      criadoPor: usuario.uid,
      criadoEm: serverTimestamp()
    })

    transaction.update(estadoRef, {
      saldoEsperadoCentavos: saldo,
      ultimoMovimentoId: movimentoId,
      versao: caixa.versao + 1
    })

    return true
  })
}

async function fecharCaixa(
  sessaoId,
  versaoEsperada,
  valorContado,
  motivo
) {
  const usuario = usuarioAtual()
  const contado = converterValor(valorContado)
  const descricao = String(motivo ?? '').trim()

  return runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(estadoRef)
    const caixa = exigirCaixa(snapshot, sessaoId)

    if (caixa.versao !== versaoEsperada) {
      throw new Error('O caixa foi atualizado. Confira o saldo novamente.')
    }

    const diferenca =
      contado - caixa.saldoEsperadoCentavos

    if (
      descricao.length > 200 ||
      (diferenca !== 0 && descricao.length < 5)
    ) {
      throw new Error('Informe o motivo da diferença encontrada.')
    }

    transaction.set(doc(db, 'caixas', sessaoId), {
      ...caixa,
      status: 'fechado',
      saldoContadoCentavos: contado,
      diferencaCentavos: diferenca,
      motivoDiferenca: descricao,
      fechadoPor: usuario.uid,
      fechadoEm: serverTimestamp()
    })

    transaction.set(estadoRef, {
      status: 'fechado',
      sessaoId
    })
  })
}

function intervalo(dataInicial, dataFinal) {
  const converter = (valor) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
      throw new Error('Informe datas válidas.')
    }

    const data = new Date(`${valor}T00:00:00Z`)

    if (
      Number.isNaN(data.getTime()) ||
      data.toISOString().slice(0, 10) !== valor
    ) {
      throw new Error('Informe datas válidas.')
    }

    return data.getTime() + 10800000
  }

  const inicio = converter(dataInicial)
  const fim = converter(dataFinal) + 86400000

  if (fim <= inicio || fim - inicio > 31 * 86400000) {
    throw new Error('Selecione um período de até 31 dias.')
  }

  return [new Date(inicio), new Date(fim)]
}

async function consultarPeriodo(colecao, campo, inicio, fim) {
  const snapshot = await getDocsFromServer(
    query(
      collection(db, colecao),
      where(campo, '>=', inicio),
      where(campo, '<', fim)
    )
  )

  if (
    snapshot.metadata.fromCache ||
    snapshot.metadata.hasPendingWrites
  ) {
    throw new Error('Aguarde a sincronização dos pagamentos.')
  }

  return snapshot.docs.map((documento) => ({
    ...documento.data(),
    id: documento.id
  }))
}

async function consultarRecebimentosCaixa(dataInicial, dataFinal) {
  const [inicio, fim] = intervalo(dataInicial, dataFinal)

  const [pedidos, comandas, estornos] = await Promise.all([
    consultarPeriodo('pedidos', 'pagoEm', inicio, fim),
    consultarPeriodo('comandas', 'pagaEm', inicio, fim),
    consultarPeriodo('pedidos', 'canceladoEm', inicio, fim)
  ])

  const candidatos = []

  function adicionar(dados, tipo, descricao, data) {
    const valor = dados.pagamento?.dinheiroCentavos

    if (!Number.isSafeInteger(valor) || valor <= 0) {
      return
    }

    const codigo = dados.id.slice(-6).toUpperCase()

    candidatos.push({
      id: identificarMovimento(tipo, dados.id),
      origemId: dados.id,
      tipo,
      descricao: `${descricao} #${codigo}`,
      valorCentavos: valorOrigem(tipo, dados),
      dataMs: data?.toMillis?.() ?? 0,
      estornado: dados.statusPagamento === 'estornado'
    })
  }

  for (const pedido of pedidos) {
    const tipo = tipoRecebimentoPedido(pedido)

    adicionar(
      pedido,
      tipo,
      tipo === 'repasse_entregador'
        ? `Repasse de ${pedido.entregadorNome || 'entregador'}`
        : 'Venda PDV',
      pedido.pagoEm
    )
  }

  for (const comanda of comandas) {
    adicionar(
      comanda,
      'venda_comanda',
      `Venda mesa ${comanda.mesaNumero}`,
      comanda.pagaEm
    )
  }

  for (const pedido of estornos) {
    if (pedido.statusPagamento !== 'estornado') continue

    adicionar(
      pedido,
      'estorno_pedido',
      'Estorno em dinheiro',
      pedido.canceladoEm
    )
  }

  const pendentes = []

  for (let i = 0; i < candidatos.length; i += 20) {
    const grupo = candidatos.slice(i, i + 20)

    const resultados = await Promise.all(
      grupo.map(async (item) => {
        const snapshot = await getDocFromServer(
          doc(db, 'movimentosCaixa', item.id)
        )

        return snapshot.exists() ? null : item
      })
    )

    pendentes.push(...resultados.filter(Boolean))
  }

  return pendentes.sort((a, b) => a.dataMs - b.dataMs)
}

async function consultarFechamentos() {
  await exigirConfirmacao('Autorize a consulta do histórico de fechamentos.', 'fechamentos')
  const snapshot = await getDocsFromServer(
    query(
      collection(db, 'caixas'),
      orderBy('fechadoEm', 'desc'),
      limit(30)
    )
  )

  return snapshot.docs.map((documento) => ({
    ...documento.data(),
    id: documento.id
  }))
}

export {
  converterValor,
  observarCaixa,
  observarMovimentos,
  abrirCaixa,
  registrarMovimentoCaixa,
  fecharCaixa,
  consultarRecebimentosCaixa,
  consultarFechamentos
}
