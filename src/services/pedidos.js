import {
  collection,
  doc,
  getDocsFromServer,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { normalizarLocalizacao } from './localizacao'

const formasPagamento = [
  ['pix', 'pixCentavos'],
  ['dinheiro', 'dinheiroCentavos'],
  ['credito', 'creditoCentavos'],
  ['debito', 'debitoCentavos']
]

function criarIdPedido() {
  return doc(collection(db, 'pedidos')).id
}

function converterCentavos(valor) {
  const texto = String(valor ?? '').trim()

  if (!texto) return 0

  if (!/^\d{1,10}([,.]\d{1,2})?$/.test(texto)) {
    throw new Error('Informe valores monetários válidos.')
  }

  const [reais, centavos = ''] = texto.split(/[,.]/)

  return Number(reais) * 100 +
    Number(centavos.padEnd(2, '0'))
}

function validarId(id) {
  return typeof id === 'string' &&
    /^[a-zA-Z0-9_-]+$/.test(id)
}

function textoValido(valor, limite, obrigatorio = false) {
  const texto = String(valor ?? '').trim()

  if (
    texto.length > limite ||
    (obrigatorio && !texto)
  ) {
    throw new Error('Confira os dados informados no pedido.')
  }

  return texto
}

function montarPagamento(valores, total, momento) {
  const pagamento = {}

  for (const [campo, destino] of formasPagamento) {
    pagamento[destino] = converterCentavos(valores[campo])
  }

  const soma = formasPagamento.reduce(
    (acumulado, [, destino]) =>
      acumulado + pagamento[destino],
    0
  )

  if (momento === 'recebimento' && soma === 0) {
    return null
  }

  if (soma !== total) {
    throw new Error(
      momento === 'recebimento'
        ? 'Informe a previsão completa do pagamento ou deixe os valores em branco.'
        : 'Os valores das formas de pagamento devem corresponder ao total do pedido.'
    )
  }

  const dinheiro = pagamento.dinheiroCentavos

  const recebido = String(
    valores.dinheiroRecebido ?? ''
  ).trim()

  if (dinheiro === 0) {
    pagamento.dinheiroRecebidoCentavos = 0
    pagamento.trocoCentavos = 0

    return pagamento
  }

  if (!recebido && momento === 'recebimento') {
    pagamento.dinheiroRecebidoCentavos = null
    pagamento.trocoCentavos = null

    return pagamento
  }

  const recebidoCentavos = recebido
    ? converterCentavos(recebido)
    : dinheiro

  if (recebidoCentavos < dinheiro) {
    throw new Error(
      'O dinheiro recebido é menor que o valor a receber.'
    )
  }

  pagamento.dinheiroRecebidoCentavos =
    recebidoCentavos

  pagamento.trocoCentavos =
    recebidoCentavos - dinheiro

  return pagamento
}

async function prepararProdutos(carrinho) {
  if (
    !Array.isArray(carrinho) ||
    carrinho.length < 1 ||
    carrinho.length > 30
  ) {
    throw new Error('Confira os produtos do carrinho.')
  }

  const produtos = new Map()

  for (const item of carrinho) {
    if (
      !validarId(item.produtoId) ||
      !Number.isInteger(item.quantidade) ||
      item.quantidade < 1 ||
      item.quantidade > 100 ||
      !Array.isArray(item.opcoes)
    ) {
      throw new Error('Existe um item inválido no carrinho.')
    }

    if (produtos.has(item.produtoId)) continue

    const referencia = doc(
      db,
      'produtos',
      item.produtoId
    )

    const snapshot = await getDocsFromServer(
      collection(referencia, 'grupos')
    )

    if (snapshot.metadata.hasPendingWrites) {
      throw new Error(
        'Aguarde a sincronização do cardápio.'
      )
    }

    produtos.set(item.produtoId, {
      referencia,
      grupos: snapshot.docs.map(
        (documento) => documento.ref
      )
    })
  }

  return produtos
}

async function montarItens(
  transaction,
  carrinho,
  produtos
) {
  const itens = []

  for (const item of carrinho) {
    const estrutura = produtos.get(item.produtoId)

    const produtoSnapshot = await transaction.get(
      estrutura.referencia
    )

    if (!produtoSnapshot.exists()) {
      throw new Error('Um produto não está mais disponível.')
    }

    const produto = produtoSnapshot.data()

    if (
      !produto.ativo ||
      !validarId(produto.categoriaId) ||
      !Number.isSafeInteger(produto.precoCentavos) ||
      produto.precoCentavos < 0 ||
      produto.precoCentavos !== item.precoBaseCentavos
    ) {
      throw new Error(
        `O produto ${item.nome} foi alterado. Selecione-o novamente.`
      )
    }

    const categoria = await transaction.get(
      doc(db, 'categorias', produto.categoriaId)
    )

    if (
      !categoria.exists() ||
      !categoria.data().ativo
    ) {
      throw new Error(
        `A categoria de ${produto.nome} está indisponível.`
      )
    }

    const grupos = new Map()

    for (const referencia of estrutura.grupos) {
      const snapshot = await transaction.get(referencia)

      if (!snapshot.exists()) continue

      const grupo = snapshot.data()

      if (!grupo.ativo) continue

      grupos.set(snapshot.id, {
        ...grupo,
        referencia,
        quantidade: 0
      })
    }

    const opcoes = []
    const selecionadas = new Set()

    let precoUnitarioCentavos =
      produto.precoCentavos

    for (const selecao of item.opcoes) {
      if (
        !validarId(selecao.grupoId) ||
        !validarId(selecao.opcaoId)
      ) {
        throw new Error('Existe uma opção inválida.')
      }

      const chave =
        `${selecao.grupoId}/${selecao.opcaoId}`

      if (selecionadas.has(chave)) {
        throw new Error('Existe uma opção duplicada.')
      }

      selecionadas.add(chave)

      const grupo = grupos.get(selecao.grupoId)

      if (!grupo) {
        throw new Error(
          `Uma opção de ${produto.nome} não está mais disponível.`
        )
      }

      const opcaoSnapshot = await transaction.get(
        doc(
          grupo.referencia,
          'opcoes',
          selecao.opcaoId
        )
      )

      if (!opcaoSnapshot.exists()) {
        throw new Error('Uma opção foi removida.')
      }

      const opcao = opcaoSnapshot.data()

      if (
        !opcao.ativo ||
        !Number.isSafeInteger(opcao.precoAdicionalCentavos) ||
        opcao.precoAdicionalCentavos < 0 ||
        opcao.precoAdicionalCentavos !==
          selecao.precoAdicionalCentavos
      ) {
        throw new Error(
          `A opção ${selecao.nome} foi alterada.`
        )
      }

      grupo.quantidade += 1

      precoUnitarioCentavos +=
        opcao.precoAdicionalCentavos

      opcoes.push({
        grupoId: selecao.grupoId,
        grupoNome: grupo.nome,
        opcaoId: selecao.opcaoId,
        nome: opcao.nome,
        precoAdicionalCentavos:
          opcao.precoAdicionalCentavos
      })
    }

    for (const grupo of grupos.values()) {
      if (
        grupo.quantidade < grupo.minimo ||
        grupo.quantidade > grupo.maximo
      ) {
        throw new Error(
          `Confira as opções de ${grupo.nome} em ${produto.nome}.`
        )
      }
    }

    if (
      precoUnitarioCentavos !==
      item.precoUnitarioCentavos
    ) {
      throw new Error(
        `O preço de ${produto.nome} foi atualizado.`
      )
    }

    itens.push({
      produtoId: item.produtoId,
      nome: produto.nome,
      quantidade: item.quantidade,
      precoBaseCentavos: produto.precoCentavos,
      precoUnitarioCentavos,
      opcoes,
      observacao: textoValido(item.observacao, 500),
      totalCentavos:
        precoUnitarioCentavos * item.quantidade
    })
  }

  return itens
}

async function registrarPedido(pedidoId, dados) {
  const usuario = auth.currentUser

  if (!usuario) {
    throw new Error('Sua sessão expirou.')
  }

  if (!/^[a-zA-Z0-9]{20}$/.test(pedidoId || '')) {
    throw new Error('Identificação do pedido inválida.')
  }

  if (!['local', 'retirada', 'entrega'].includes(dados.tipo)) {
    throw new Error('Tipo de pedido inválido.')
  }

  if (
    !['antecipado', 'recebimento'].includes(
      dados.momentoPagamento
    )
  ) {
    throw new Error('Momento do pagamento inválido.')
  }

  const pedidoRef = doc(db, 'pedidos', pedidoId)

  const produtos = await prepararProdutos(
    dados.carrinho
  )

  const cliente = dados.cliente || {}

  let clienteNome = textoValido(
    cliente.nome,
    120,
    dados.tipo === 'entrega' || Boolean(dados.clienteId)
  ) || 'Consumidor final'

  const clienteTelefone = String(
    cliente.telefone || ''
  ).replace(/\D/g, '')

  if (
    (clienteTelefone ||
      dados.tipo === 'entrega' ||
      dados.clienteId) &&
    !/^[1-9][0-9]{9,10}$/.test(clienteTelefone)
  ) {
    throw new Error('Informe um telefone válido com DDD.')
  }

  const clienteId = dados.clienteId || null

  if (
    clienteId &&
    clienteId !== clienteTelefone
  ) {
    throw new Error('Confira a identificação do cliente.')
  }

  return runTransaction(db, async (transaction) => {
    const existente = await transaction.get(pedidoRef)

    if (existente.exists()) {
      if (existente.data().criadoPor !== usuario.uid) {
        throw new Error('Identificação de pedido indisponível.')
      }

      return pedidoId
    }

    if (clienteId) {
      const clienteSnapshot = await transaction.get(
        doc(db, 'clientes', clienteId)
      )

      if (!clienteSnapshot.exists()) {
        throw new Error('Cliente não encontrado.')
      }

      if (clienteSnapshot.data().ativo === false) {
        throw new Error('Cliente inativo. Pesquise novamente antes de finalizar.')
      }
      clienteNome = clienteSnapshot.data().nome
    }

    let endereco = null
    let regiaoId = null
    let regiaoNome = ''
    let taxaEntregaCentavos = 0

    if (dados.tipo === 'entrega') {
      if (!validarId(dados.regiaoId)) {
        throw new Error('Selecione uma região de entrega.')
      }

      const regiaoSnapshot = await transaction.get(
        doc(db, 'taxasEntrega', dados.regiaoId)
      )

      if (
        !regiaoSnapshot.exists() ||
        !regiaoSnapshot.data().ativo
      ) {
        throw new Error('Região de entrega indisponível.')
      }

      const regiao = regiaoSnapshot.data()

      if (
        !Number.isSafeInteger(regiao.taxaCentavos) ||
        regiao.taxaCentavos < 0 ||
        regiao.taxaCentavos !== dados.taxaEntregaCentavos
      ) {
        throw new Error('A taxa de entrega foi alterada.')
      }

      const cep = String(
        cliente.cep || ''
      ).replace(/\D/g, '')

      if (cep && !/^\d{8}$/.test(cep)) {
        throw new Error('Informe um CEP válido.')
      }

      endereco = {
        cep,
        rua: textoValido(cliente.rua, 150, true),
        numero: textoValido(cliente.numero, 20, true),
        bairro: textoValido(cliente.bairro, 100, true),
        complemento: textoValido(
          cliente.complemento,
          120
        ),
        referencia: textoValido(
          cliente.referencia,
          150
        ),
        localizacao: normalizarLocalizacao(
          cliente.localizacao
        )
      }

      if (dados.enderecoId) {
        if (!clienteId || !validarId(dados.enderecoId)) throw new Error('Endereço inválido.')
        const salvo = (await transaction.get(
          doc(db, 'clientes', clienteId, 'enderecos', dados.enderecoId)
        )).data()
        if (!salvo || salvo.ativo === false ||
          Object.keys(endereco).some(campo => (salvo[campo] ?? '') !== endereco[campo])) {
          throw new Error('Endereço alterado ou inativo. Selecione o endereço novamente.')
        }
      }

      regiaoId = regiaoSnapshot.id
      regiaoNome = regiao.nome
      taxaEntregaCentavos = regiao.taxaCentavos
    }

    const itens = await montarItens(
      transaction,
      dados.carrinho,
      produtos
    )

    const totalItens = itens.reduce(
      (soma, item) => soma + item.quantidade,
      0
    )

    const subtotalCentavos = itens.reduce(
      (soma, item) => soma + item.totalCentavos,
      0
    )

    const totalCentavos =
      subtotalCentavos + taxaEntregaCentavos

    if (
      !Number.isSafeInteger(totalCentavos) ||
      totalCentavos < 0 ||
      totalCentavos > 1000000000000 ||
      subtotalCentavos !== dados.subtotalCentavos ||
      totalCentavos !== dados.totalCentavos
    ) {
      throw new Error(
        'O valor do pedido foi alterado. Confira o carrinho.'
      )
    }

    const pagamento = montarPagamento(
      dados.valoresPagamento,
      totalCentavos,
      dados.momentoPagamento
    )

    const antecipado =
      dados.momentoPagamento === 'antecipado'

    transaction.set(pedidoRef, {
      tipo: dados.tipo,
      clienteId,
      clienteNome,
      clienteTelefone,
      endereco,
      ...(endereco && dados.enderecoId ? { enderecoId: dados.enderecoId } : {}),
      regiaoId,
      regiaoNome,
      itens,
      totalItens,
      subtotalCentavos,
      taxaEntregaCentavos,
      totalCentavos,
      status: 'recebido',
      momentoPagamento: dados.momentoPagamento,
      statusPagamento: antecipado ? 'pago' : 'pendente',
      pagamento: antecipado ? pagamento : null,
      previsaoPagamento: antecipado ? null : pagamento,
      pagoPor: antecipado ? usuario.uid : null,
      pagoEm: antecipado ? serverTimestamp() : null,
      criadoPor: usuario.uid,
      criadoEm: serverTimestamp()
    })

    return pedidoId
  })
}

export {
  criarIdPedido,
  montarPagamento,
  registrarPedido
}