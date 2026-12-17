import { enviarImpressao } from './impressora'

const colunas = 48

const restaurante = {
  nome: 'CHURRASCARIA E PIZZARIA BELÉM',
  endereco: 'Rua José Bezerra Sobrinho, 1061',
  bairro: 'Conjunto Metropolitano',
  cidade: 'Caucaia - CE'
}

const tiposPedido = {
  local: 'BALCAO',
  retirada: 'RETIRADA',
  entrega: 'DELIVERY'
}

const formasPagamento = [
  ['pixCentavos', 'PIX'],
  ['dinheiroCentavos', 'DINHEIRO'],
  ['creditoCentavos', 'CREDITO'],
  ['debitoCentavos', 'DEBITO']
]

function limparTexto(valor) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function semTelefones(valor) {
  const telefone = /(?<!\d)(?:(?:\+?55[ .-]*)?0?\(?[1-9]\d\)?[ .-]*(?:9[ .-]*)?\d{4}[ .-]*\d{4}|9?\d{4}[ .-]\d{4})(?!\d)/g
  const contatoLocal = /(\b(?:tel|telefone|fone|cel|celular|whats(?:app)?|zap|ligar|contato)\b[ .:-]*)9?\d{8}(?!\d)/gi

  return limparTexto(valor)
    .replace(telefone, (numero, indice, texto) => {
      const antes = texto.slice(0, indice)
      if (/^\d+$/.test(numero) && /(?:R\$|pedido|codigo|cod)\s*[:#-]?\s*$/i.test(antes)) {
        return numero
      }
      return '[omitido]'
    })
    .replace(contatoLocal, '$1[omitido]')
}

function itensParaImpressao(pedido) {
  const numero = String(pedido.clienteTelefone || '').replace(/\D/g, '')
  const telefone = /^\d{10,11}$/.test(numero)
    ? new RegExp(numero.split('').join('[^a-zA-Z0-9]*'), 'g')
    : null

  return (pedido.itens || []).map((item) => {
    if (!item.observacao) return item

    let observacao = limparTexto(item.observacao)
    if (telefone) observacao = observacao.replace(telefone, '[omitido]')

    return { ...item, observacao }
  })
}

function moeda(valor) {
  if (!Number.isSafeInteger(valor)) return 'A DEFINIR'

  return `R$ ${(valor / 100).toFixed(2).replace('.', ',')}`
}

function dataHora(valor) {
  const data = valor?.toDate?.() ??
    (valor instanceof Date ? valor : null)

  if (!data || Number.isNaN(data.getTime())) {
    return 'NAO INFORMADA'
  }

  return data.toLocaleString('pt-BR', {
    timeZone: 'America/Fortaleza',
    dateStyle: 'short',
    timeStyle: 'short'
  })
}

function codigo(valor) {
  return limparTexto(valor)
    .slice(-6)
    .toUpperCase() || 'NAO INFORMADO'
}

function separar() {
  return '-'.repeat(colunas)
}

function quebrarTexto(valor, largura = colunas) {
  let texto = limparTexto(valor)
  const linhas = []

  if (!texto) return ['']

  while (texto.length > largura) {
    let corte = texto.lastIndexOf(' ', largura)

    if (corte <= 0) corte = largura

    linhas.push(texto.slice(0, corte))

    texto = texto.slice(corte).trimStart()
  }

  linhas.push(texto)

  return linhas
}

function centralizarLinha(linha) {
  return linha.padStart(Math.floor((colunas + linha.length) / 2))
}

function centralizar(valor) {
  return quebrarTexto(valor).map(centralizarLinha)
}

function campo(nome, valor) {
  return quebrarTexto(`${nome}: ${valor}`)
}

function linhaValores(nome, valor) {
  const esquerda = limparTexto(nome)
  const direita = limparTexto(valor)

  if (esquerda.length + direita.length >= colunas) {
    return [
      ...quebrarTexto(esquerda),
      ...quebrarTexto(direita).map((linha) =>
        linha.padStart(colunas)
      )
    ]
  }

  return [
    esquerda +
    ' '.repeat(
      colunas - esquerda.length - direita.length
    ) +
    direita
  ]
}

function cabecalho(titulo, { consumidor = false } = {}) {
  const { nome, endereco, bairro, cidade } = restaurante
  const dados = consumidor
    ? [nome, endereco, bairro, cidade]
    : [limparTexto(nome), cidade]

  return [
    ...dados.map(centralizarLinha),
    separar(),
    ...centralizar(titulo),
    ...(consumidor ? centralizar('SEM VALOR FISCAL') : []),
    separar()
  ]
}

function rodape(agradecimento = true) {
  return agradecimento
    ? [
        separar(),
        '',
        ...centralizar('Obrigado pela preferencia!'),
        '',
        '',
        ''
      ]
    : [separar(), '', '', '']
}

function dadosPedido(pedido) {
  return [
    ...campo('PEDIDO No', codigo(pedido.id)),
    ...campo('DATA', dataHora(pedido.criadoEm)),
    ...campo(
      'TIPO',
      tiposPedido[pedido.tipo] || pedido.tipo
    )
  ]
}

function dadosEndereco(pedido) {
  const endereco = pedido.endereco

  if (!endereco) return []

  const linhas = [
    separar(),
    ...campo(
      'ENDERECO',
      `${semTelefones(endereco.rua)}, ${semTelefones(endereco.numero)}`
    ),
    ...campo('BAIRRO', semTelefones(endereco.bairro))
  ]

  if (endereco.cep) {
    linhas.push(...campo('CEP', endereco.cep))
  }

  if (endereco.complemento) {
    linhas.push(
      ...campo('COMPLEMENTO', semTelefones(endereco.complemento))
    )
  }

  if (endereco.referencia) {
    linhas.push(
      ...campo('REFERENCIA', semTelefones(endereco.referencia))
    )
  }

  return linhas
}

function detalhesItem(item, observacao = item.observacao) {
  const linhas = []

  for (const opcao of item.opcoes || []) {
    linhas.push(
      ...quebrarTexto(
        `${opcao.grupoNome}: ${opcao.nome}`,
        colunas - 2
      ).map((linha) => `  ${linha}`)
    )
  }

  if (observacao) {
    linhas.push(
      ...quebrarTexto(
        `OBS: ${observacao}`,
        colunas - 2
      ).map((linha) => `  ${linha}`)
    )
  }

  return linhas
}

function tabelaItens(itens) {
  const larguraNome = 26
  const larguraQtd = 5
  const larguraTotal = 17

  const linhas = [
    separar(),
    'ITEM'.padEnd(larguraNome) +
      'QTD'.padStart(larguraQtd) +
      'TOTAL'.padStart(larguraTotal),
    separar()
  ]

  for (const item of itens || []) {
    const nomes = quebrarTexto(
      `${item.nome} (${moeda(item.precoUnitarioCentavos)})`,
      larguraNome
    )

    linhas.push(
      nomes[0].padEnd(larguraNome) +
      String(item.quantidade).padStart(larguraQtd) +
      moeda(item.totalCentavos).padStart(larguraTotal)
    )

    for (const linha of nomes.slice(1)) {
      linhas.push(linha)
    }

    linhas.push(...detalhesItem(item, semTelefones(item.observacao)))
  }

  linhas.push(separar())

  return linhas
}

function itensCozinha(itens) {
  const linhas = [separar()]

  for (const item of itens || []) {
    linhas.push(
      ...quebrarTexto(
        `${item.quantidade}x ${item.nome}`.toUpperCase()
      ),
      ...detalhesItem(item),
      ''
    )
  }

  const quantidade = (itens || []).reduce(
    (soma, item) => soma + item.quantidade,
    0
  )

  linhas.push(
    separar(),
    ...campo('TOTAL DE ITENS', quantidade)
  )

  return linhas
}

function dadosPagamento(pedido) {
  const pago = pedido.statusPagamento === 'pago'
  const estornado = pedido.statusPagamento === 'estornado'
  const cancelado = pedido.statusPagamento === 'cancelado'

  if (estornado) {
    return [
      separar(),
      'PAGAMENTO ESTORNADO',
      ...linhaValores(
        'VALOR DEVOLVIDO',
        moeda(pedido.estornoCentavos)
      )
    ]
  }

  if (cancelado) {
    return [
      separar(),
      'PAGAMENTO CANCELADO'
    ]
  }

  const pagamento = pago
    ? pedido.pagamento
    : pedido.previsaoPagamento

  const linhas = [
    separar(),
    pago ? 'PAGAMENTO CONFIRMADO' : 'PAGAMENTO PENDENTE'
  ]

  if (!pagamento) return linhas

  for (const [chave, nome] of formasPagamento) {
    if (pagamento[chave] > 0) {
      linhas.push(
        ...linhaValores(nome, moeda(pagamento[chave]))
      )
    }
  }

  if (pagamento.dinheiroCentavos > 0) {
    linhas.push(
      ...linhaValores(
        pago ? 'DINHEIRO RECEBIDO' : 'CLIENTE VAI PAGAR COM',
        moeda(pagamento.dinheiroRecebidoCentavos)
      ),
      ...linhaValores(
        pago ? 'TROCO' : 'TROCO PREVISTO',
        moeda(pagamento.trocoCentavos)
      )
    )
  }

  return linhas
}

function gerarComprovantePedido(pedido) {
  const linhas = [
    ...cabecalho('COMPROVANTE DO PEDIDO', { consumidor: true }),
    ...dadosPedido(pedido),
    ...campo('CLIENTE', semTelefones(pedido.clienteNome).split(' ')[0] || 'CONSUMIDOR')
  ]

  if (pedido.status === 'cancelado') {
    linhas.push(
      separar(),
      ...centralizar('PEDIDO CANCELADO')
    )
  }

  if (pedido.tipo === 'entrega') {
    linhas.push(...dadosEndereco(pedido))
  }

  linhas.push(...tabelaItens(itensParaImpressao(pedido)))

  if (pedido.tipo === 'entrega') {
    linhas.push(
      ...linhaValores(
        'SUBTOTAL',
        moeda(pedido.subtotalCentavos)
      ),
      ...linhaValores(
        'TAXA DE ENTREGA',
        moeda(pedido.taxaEntregaCentavos)
      )
    )
  }

  linhas.push(
    ...linhaValores(
      'VALOR TOTAL',
      moeda(pedido.totalCentavos)
    ),
    ...dadosPagamento(pedido),
    ...rodape(pedido.status !== 'cancelado')
  )

  return linhas.join('\n')
}

function gerarPedidoCozinha(pedido) {
  return [
    ...cabecalho('PEDIDO PARA COZINHA'),
    ...dadosPedido(pedido),
    ...campo('CLIENTE', pedido.clienteNome || 'CONSUMIDOR'),
    ...itensCozinha(pedido.itens),
    ...rodape(false)
  ].join('\n')
}

function gerarLancamentoCozinha(comanda, lancamento) {
  return [
    ...cabecalho('PEDIDO PARA COZINHA'),
    ...campo('MESA', comanda.mesaNumero),
    ...campo('COMANDA', codigo(comanda.id)),
    ...campo('LANCAMENTO', codigo(lancamento.id)),
    ...campo('DATA', dataHora(lancamento.criadoEm)),
    ...itensCozinha(lancamento.itens),
    ...rodape(false)
  ].join('\n')
}

function gerarComprovanteComanda(comanda, lancamentos) {
  const itens = lancamentos.flatMap(
    (lancamento) => lancamento.itens || []
  )

  const paga = comanda.status === 'paga'

  return [
    ...cabecalho(
      paga ? 'COMPROVANTE DA COMANDA' : 'CONFERENCIA DE CONSUMO',
      { consumidor: true }
    ),
    ...campo('MESA', comanda.mesaNumero),
    ...campo('COMANDA', codigo(comanda.id)),
    ...campo('ABERTURA', dataHora(comanda.abertaEm)),
    ...(paga
      ? campo('PAGAMENTO', dataHora(comanda.pagaEm))
      : []),
    ...tabelaItens(itens),
    ...linhaValores(
      'VALOR TOTAL',
      moeda(comanda.totalCentavos)
    ),
    ...(paga
      ? dadosPagamento({
          statusPagamento: 'pago',
          pagamento: comanda.pagamento
        })
      : [separar(), 'AGUARDANDO PAGAMENTO']),
    ...rodape(paga)
  ].join('\n')
}

function gerarComprovanteCaixa(caixa, movimentos) {
  if (caixa.status !== 'fechado') {
    throw new Error('O caixa ainda nao foi fechado.')
  }

  const totais = {
    suprimento: 0,
    sangria: 0,
    venda_pedido: 0,
    venda_comanda: 0,
    repasse_entregador: 0,
    estorno_pedido: 0
  }

  for (const movimento of movimentos) {
    if (
      movimento.caixaId !== caixa.sessaoId ||
      !Object.hasOwn(totais, movimento.tipo)
    ) {
      throw new Error('Movimentacao de caixa invalida.')
    }

    totais[movimento.tipo] += movimento.valorCentavos
  }

  const vendas =
    totais.venda_pedido + totais.venda_comanda

  const esperado =
    caixa.saldoInicialCentavos +
    vendas +
    totais.repasse_entregador +
    totais.suprimento -
    totais.sangria -
    totais.estorno_pedido

  if (esperado !== caixa.saldoEsperadoCentavos) {
    throw new Error('Os movimentos do caixa estao incompletos.')
  }

  const linhas = [
    ...cabecalho('FECHAMENTO DE CAIXA'),
    ...centralizar('CONTROLE INTERNO'),
    ...campo('CAIXA', codigo(caixa.sessaoId)),
    ...campo('ABERTURA', dataHora(caixa.abertoEm)),
    ...campo('FECHAMENTO', dataHora(caixa.fechadoEm)),
    separar(),
    ...linhaValores(
      'SALDO INICIAL',
      moeda(caixa.saldoInicialCentavos)
    ),
    ...linhaValores('VENDAS EM DINHEIRO', moeda(vendas)),
    ...linhaValores(
      'REPASSES',
      moeda(totais.repasse_entregador)
    ),
    ...linhaValores(
      'SUPRIMENTOS',
      moeda(totais.suprimento)
    ),
    ...linhaValores('SANGRIAS', moeda(totais.sangria)),
    ...linhaValores(
      'ESTORNOS',
      moeda(totais.estorno_pedido)
    ),
    separar(),
    ...linhaValores(
      'SALDO ESPERADO',
      moeda(caixa.saldoEsperadoCentavos)
    ),
    ...linhaValores(
      'DINHEIRO CONTADO',
      moeda(caixa.saldoContadoCentavos)
    ),
    ...linhaValores(
      'DIFERENCA',
      moeda(caixa.diferencaCentavos)
    )
  ]

  if (caixa.motivoDiferenca) {
    linhas.push(
      ...campo('JUSTIFICATIVA', semTelefones(caixa.motivoDiferenca))
    )
  }

  linhas.push(...rodape(false))

  return linhas.join('\n')
}

async function imprimirComprovante(texto, antesDeEnviar) {
  if (typeof texto !== 'string' || !texto.trim()) {
    throw new Error('Comprovante vazio.')
  }

  const linhas = texto.split('\n')

  if (linhas.some((linha) => linha.length > colunas)) {
    throw new Error(
      'O comprovante possui linhas maiores que 48 colunas.'
    )
  }

  const seguro = texto.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E\n]/g, ' ')

  const conteudo = new TextEncoder().encode(seguro)

  const bytes = new Uint8Array([
    0x1B, 0x40,
    0x1B, 0x4D, 0x00,
    ...conteudo,
    0x0A, 0x0A
  ])

  await enviarImpressao(bytes, antesDeEnviar)
}

export {
  gerarComprovantePedido,
  gerarPedidoCozinha,
  gerarLancamentoCozinha,
  gerarComprovanteComanda,
  gerarComprovanteCaixa,
  imprimirComprovante
}
