import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import {
  collection, doc, getDocFromServer, getDocsFromServer, onSnapshot, query, runTransaction,
  serverTimestamp, setDoc, updateDoc, where
} from 'firebase/firestore'

async function importarServicos(conexoes) {
  for (const db of Object.values(conexoes)) {
    assert.equal(db.app.options.projectId, 'demo-belem')
    assert.equal(db._settings.host, '127.0.0.1:8787')
    assert.equal(db._settings.ssl, false)
  }
  globalThis.conexoesLocais = conexoes
  const raiz = new URL('../src/services/', import.meta.url).href
  const hooks = registerHooks({
    resolve(nome, contexto, proximo) {
      if (!contexto.parentURL?.startsWith(raiz)) return proximo(nome, contexto)
      const uid = new URL(contexto.parentURL).searchParams.get('perfil')
      assert.ok(Object.hasOwn(conexoes, uid))
      if (nome === './impressora') {
        const codigo = "export const estadoLocal = () => 'Conectada'; " +
          "export async function enviarImpressao(bytes, antes) { await antes(); globalThis.saidasCozinha++ }"
        return { url: 'data:text/javascript,' + encodeURIComponent(codigo), shortCircuit: true }
      }
      if (nome === './confirmacao') {
        assert.ok(['loja', 'gerente', 'central'].includes(uid))
        const codigo = 'export function confirmarStatus() { throw Error("Status inesperado") } export async function exigirConfirmacao() { if ("' + uid +
          '" !== "gerente") throw Error("Confirmação inesperada") }'
        return { url: 'data:text/javascript,' + encodeURIComponent(codigo), shortCircuit: true }
      }
      if (nome === './firebase') {
        const codigo = 'export const auth = { currentUser: { uid: "' + uid +
          '" } }, db = globalThis.conexoesLocais[auth.currentUser.uid]'
        return { url: 'data:text/javascript,' + encodeURIComponent(codigo), shortCircuit: true }
      }
      if (!nome.startsWith('.')) return proximo(nome, contexto)
      assert.match(nome, /^\.\/[a-zA-Z]+$/)
      return proximo(nome + '.js?perfil=' + uid, contexto)
    }
  })
  try {
    const carregar = (nome, uid = 'loja') => import(raiz + nome + '.js?perfil=' + uid)
    return {
      fila: await carregar('filaImpressao'),
      central: await carregar('filaImpressao', 'central'),
      previa: await carregar('consultaComprovantes'),
      consulta: await carregar('consultaPedidos', 'gerente'),
      clientes: await carregar('clientes'),
      pedidos: await carregar('pedidos'),
      situacao: await carregar('situacaoPedidos'),
      situacaoGerente: await carregar('situacaoPedidos', 'gerente'),
      receber: await carregar('recebimentoPedidos'),
      cancelar: await carregar('cancelamentoPedidos'),
      estornar: await carregar('cancelamentoPedidos', 'gerente'),
      aceitar: await carregar('entregasDisponiveis', 'um'),
      entregar: await carregar('operacoesEntregas', 'um'),
      atribuir: await carregar('entregadores'),
      comandas: await carregar('comandas'),
      consumo: await carregar('lancamentos'),
      fechar: await carregar('fechamentoComanda'),
      pagamentos: await carregar('pagamentos'),
      caixa: await carregar('caixa')
    }
  } finally {
    hooks.deregister()
    delete globalThis.conexoesLocais
  }
}

async function testarCozinha(s, criar, ler, dispositivo, segredo) {
  const antigo = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const chaves = { belem_dispositivo: dispositivo, belem_chave_central: segredo }
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: { getItem: chave => chaves[chave] }
  })
  globalThis.document = { hidden: false }
  globalThis.saidasCozinha = 0
  const limpar = []
  try {
    const id = await criar('retirada')
    const { fonte, texto } = await s.previa.consultarPedidoCozinha(id)
    const ref = await s.fila.referenciaImpressao(fonte, texto)
    await s.fila.solicitar(ref, fonte)
    assert.equal((await ler('pedidos', id)).status, 'recebido')
    const recebido = Promise.withResolvers()
    const enviado = Promise.withResolvers()
    const limite = setTimeout(() => {
      const erro = new Error('Tempo de sincronização excedido')
      recebido.reject(erro)
      enviado.reject(erro)
    }, 15000)
    limpar.push(() => clearTimeout(limite))
    limpar.push(s.consulta.observarPedidos((pedidos, cache) => {
      const alvo = pedidos.find(p => p.id === id)
      if (!cache && alvo?.status === 'em_preparacao') recebido.resolve(alvo)
    }, recebido.reject))
    limpar.push(onSnapshot(ref, snap => {
      if (snap.data()?.estado === 'enviado') enviado.resolve()
    }, enviado.reject))
    limpar.push(s.central.consumirFila(() => true, () => enviado.reject(new Error('Falha na central'))))
    const [atual] = await Promise.all([recebido.promise, enviado.promise])
    assert.equal(atual.statusAlteradoPor, 'central')
    assert.equal(globalThis.saidasCozinha, 1)
    assert.equal(await s.fila.imprimirLocal(fonte, texto, ref, () => true), false)
    assert.deepEqual({ ...await ler('pedidos', id), id }, atual)
    const direto = await criar('entrega')
    const via = await s.previa.consultarPedidoCozinha(direto)
    assert.equal(await s.fila.imprimirLocal(via.fonte, via.texto, null, () => true), true)
    const pedido = await ler('pedidos', direto)
    assert.equal(pedido.status, 'em_preparacao')
    assert.equal(pedido.statusAlteradoPor, 'loja')
    assert.equal(await ler('entregasDisponiveis', direto), undefined)
    await s.cancelar.cancelarPedido(direto, 'em_preparacao', 'pendente', 'Teste de cozinha')
    await s.cancelar.cancelarPedido(id, 'em_preparacao', 'pendente', 'Teste de cozinha')
    console.log('Cozinha OK. Fila, envio Bluetooth simulado, atualização em outro dispositivo e segunda via')
  } finally {
    limpar.forEach(parar => parar())
    delete globalThis.document
    delete globalThis.saidasCozinha
    if (antigo) Object.defineProperty(globalThis, 'localStorage', antigo)
    else delete globalThis.localStorage
  }
}

export async function regressao({ loja, gerente, um, suspenso, negar, central, dispositivo, segredo }) {
  const s = await importarServicos({ loja, gerente, um, central })
  const ler = async (...partes) => (await getDocFromServer(doc(loja, ...partes))).data()
  const telefone = '11000000000'
  const cliente = { nome: 'Cliente ficticio', telefone, apelido: 'Teste',
    bairro: 'Centro', rua: 'Rua de teste', numero: '10', regiaoId: 'norte' }
  await setDoc(doc(gerente, 'taxasEntrega', 'norte'),
    { nome: 'Norte', ativo: true, bairros: ['Centro'], taxaCentavos: 200 })
  await s.clientes.cadastrarCliente(telefone, cliente.nome)
  await s.clientes.editarCliente(telefone, 'Teste atualizado')
  assert.equal((await s.clientes.buscarCliente(telefone)).nome, 'Teste atualizado')
  const endereco = await s.clientes.cadastrarEndereco(telefone, cliente)
  await s.clientes.editarEndereco(telefone, endereco.id, { ...cliente, numero: '11' })
  assert.equal((await getDocFromServer(endereco)).data().numero, '11')
  await negar(updateDoc(doc(loja, 'clientes', telefone), { telefone: '000' }))
  await negar(getDocFromServer(doc(um, 'clientes', telefone, 'enderecos', endereco.id)))
  await negar(getDocFromServer(doc(suspenso, 'clientes', telefone)))
  console.log('Clientes e endereços OK')

  await setDoc(doc(gerente, 'categorias', 'cat'), { nome: 'Teste', ativo: true })
  await setDoc(doc(gerente, 'produtos', 'pizza'), {
    nome: 'Pizza', ativo: true, categoriaId: 'cat', precoCentavos: 1000
  })
  const carrinho = [{ produtoId: 'pizza', nome: 'Pizza', quantidade: 1,
    precoBaseCentavos: 1000, precoUnitarioCentavos: 1000, opcoes: [] }]
  const criar = (tipo, antecipado = false, extras = {}) => s.pedidos.registrarPedido(s.pedidos.criarIdPedido(), {
    tipo, carrinho, cliente, clienteId: telefone, subtotalCentavos: 1000,
    regiaoId: 'norte', taxaEntregaCentavos: tipo === 'entrega' ? 200 : 0,
    totalCentavos: tipo === 'entrega' ? 1200 : 1000,
    momentoPagamento: antecipado ? 'antecipado' : 'recebimento',
    valoresPagamento: antecipado ? { dinheiro: '10', dinheiroRecebido: '20' } : {}, ...extras
  })
  await testarCozinha(s, criar, ler, dispositivo, segredo)
  const salvo = { ...cliente, numero: '11' }
  const selecionado = { cliente: salvo, enderecoId: endereco.id }
  const historico = await criar('entrega', false, selecionado)
  const originalSalvo = await ler('pedidos', historico)
  assert.equal(originalSalvo.enderecoId, endereco.id)
  const direto = dados => setDoc(doc(collection(loja, 'pedidos')), {
    ...originalSalvo, ...dados, criadoEm: serverTimestamp()
  })
  await setDoc(doc(gerente, 'categorias', 'outra'), { nome: 'Outra', ativo: true })
  const segundo = doc(gerente, 'produtos', 'outro')
  await setDoc(segundo, {
    nome: 'Outro', ativo: true, categoriaId: 'outra', precoCentavos: 1000
  })
  const item = { ...carrinho[0], produtoId: 'outro', nome: 'Outro' }
  const lista = Array.from({ length: 30 }, (_, i) => i % 2 ? item : carrinho[0])
  const grande = await criar('entrega', false, {
    ...selecionado, carrinho: lista, subtotalCentavos: 30000, totalCentavos: 30200
  })
  const vendaGrande = await ler('pedidos', grande)
  assert.equal(vendaGrande.itens.length, 30)
  await updateDoc(segundo, { ativo: false, statusPor: 'gerente', statusEm: serverTimestamp() })
  await negar(direto(vendaGrande))
  await s.cancelar.cancelarPedido(grande, 'recebido', 'pendente', 'Teste de catálogo')
  await negar(direto({ endereco: { ...originalSalvo.endereco, numero: '99' } }))
  await assert.rejects(criar('entrega', false, { ...selecionado, cliente }), /Endereço/)
  for (const caminho of [
    ['produtos', 'pizza'], ['categorias', 'cat'],
    ['clientes', telefone, 'enderecos', endereco.id], ['clientes', telefone]
  ]) {
    const alterar = ativo => updateDoc(doc(gerente, ...caminho), {
      ativo, statusPor: 'gerente', statusEm: serverTimestamp(),
      ...(caminho[0] === 'clientes' ? { atualizadoEm: serverTimestamp() } : {})
    })
    await alterar(false)
    await negar(direto({}))
    await assert.rejects(criar('entrega', false, selecionado), /inativo|alterado|indisponível/)
    assert.deepEqual(await ler('pedidos', historico), originalSalvo)
    await alterar(true)
  }
  const avulso = await criar('local', false, { clienteId: null, cliente: { nome: 'Balcão' } })
  assert.equal((await ler('pedidos', avulso)).clienteId, null)
  await s.cancelar.cancelarPedido(avulso, 'recebido', 'pendente', 'Teste avulso')
  await s.cancelar.cancelarPedido(historico, 'recebido', 'pendente', 'Teste de endereço')
  console.log('Status, endereço salvo, avulso e histórico OK')
  const avancar = s.situacao.avancarSituacaoPedido
  const disputa = await criar('local')
  for (const db of [um, suspenso]) {
    await negar(updateDoc(doc(db, 'pedidos', disputa), {
      status: 'em_preparacao', statusAlteradoPor: db.app.name, statusAlteradoEm: serverTimestamp()
    }))
  }
  await negar(updateDoc(doc(loja, 'pedidos', disputa), {
    status: 'em_preparacao', statusAlteradoPor: 'gerente', statusAlteradoEm: serverTimestamp()
  }))
  const automatico = () => runTransaction(gerente, tx =>
    s.situacaoGerente.iniciarPreparoNaTransacao(tx, disputa, 'gerente'))
  const resultados = await Promise.allSettled([avancar(disputa, 'recebido'), automatico()])
  assert.equal(resultados.filter(r => r.status === 'fulfilled' && r.value).length, 1)
  const preparo = await ler('pedidos', disputa)
  assert.equal(preparo.status, 'em_preparacao')
  assert.equal(await automatico(), false)
  assert.deepEqual(await ler('pedidos', disputa), preparo)
  await s.cancelar.cancelarPedido(disputa, 'em_preparacao', 'pendente', 'Teste concorrente')
  assert.equal(await automatico(), false)
  assert.equal((await ler('pedidos', disputa)).status, 'cancelado')
  console.log('Preparo manual concorrente, autoria e cancelamento OK')
  async function preparar(id) {
    await avancar(id, 'recebido')
    await avancar(id, 'em_preparacao')
  }
  const retirada = await criar('retirada')
  const ref = doc(loja, 'pedidos', retirada)
  const original = await ler('pedidos', retirada)
  await negar(setDoc(doc(collection(loja, 'pedidos')), {
    ...original, criadoEm: serverTimestamp(), totalCentavos: 1
  }))
  await negar(setDoc(doc(collection(um, 'pedidos')), {
    ...original, criadoEm: serverTimestamp(), criadoPor: 'um'
  }))
  await negar(updateDoc(ref, { status: 'concluido', statusAlteradoPor: 'loja', statusAlteradoEm: serverTimestamp() }))
  await preparar(retirada)
  assert.equal(await ler('entregasDisponiveis', retirada), undefined)
  const pagamento = s.receber.montarPagamentoRecebido({ dinheiro: '10', dinheiroRecebido: '20' }, 1000)
  await negar(updateDoc(ref, { statusPagamento: 'pago', pagoEm: serverTimestamp(),
    pagoPor: 'loja', pagamento: { ...pagamento, trocoCentavos: 0 } }))
  await s.receber.registrarRecebimentoPedido(retirada, 1000, { pix: '4', dinheiro: '6', dinheiroRecebido: '10' })
  assert.equal((await ler('pedidos', retirada)).pagamento.trocoCentavos, 400)
  await negar(updateDoc(ref, { pagamento }))
  await avancar(retirada, 'pronto')
  assert.equal((await ler('pedidos', retirada)).status, 'concluido')
  const local = await criar('local', true)
  await negar(updateDoc(doc(loja, 'pedidos', local), {
    status: 'cancelado', statusPagamento: 'estornado', motivoCancelamento: 'Teste local',
    canceladoPor: 'loja', canceladoEm: serverTimestamp(), estornoCentavos: 1000
  }))
  await s.estornar.cancelarPedido(local, 'recebido', 'pago', 'Teste local', true)
  assert.equal((await ler('pedidos', local)).statusPagamento, 'estornado')
  console.log('Pedidos, pagamento misto, troco, antecipação e estorno OK')

  const pendentes = async uid => (await ler('usuarios', uid)).entregasPendentes
  const inicial = await pendentes('um')
  const doSegundo = await pendentes('dois')
  const dupla = await Promise.all([criar('entrega'), criar('entrega')])
  await Promise.all(dupla.map(preparar))
  await Promise.all(dupla.map(id => s.atribuir.vincularEntregador(id, 'um')))
  assert.equal(await pendentes('um'), inicial + 2)
  await s.atribuir.vincularEntregador(dupla[0], 'dois', 'um')
  assert.equal(await pendentes('um'), inicial + 1)
  assert.equal(await pendentes('dois'), doSegundo + 1)
  await Promise.all(dupla.map(id => s.cancelar.cancelarPedido(id, 'pronto', 'pendente', 'Teste de baixa')))
  assert.equal(await pendentes('um'), inicial)
  assert.equal(await pendentes('dois'), doSegundo)
  const rota = await criar('entrega')
  await preparar(rota)
  await s.atribuir.vincularEntregador(rota, 'um')
  await avancar(rota, 'pronto')
  await assert.rejects(s.atribuir.vincularEntregador(rota, 'dois', 'um'), /prontos/)
  await s.receber.registrarRecebimentoPedido(rota, 1200, { pix: '12' })
  await avancar(rota, 'em_entrega')
  assert.equal(await pendentes('um'), inicial)
  console.log('Contadores simultâneos, transferência, baixas e conclusão pelo atendimento OK')
  const entrega = await criar('entrega')
  await preparar(entrega)
  assert.equal((await ler('entregasDisponiveis', entrega)).bairro, 'Centro')
  await s.aceitar.aceitarEntrega(entrega)
  const minhas = query(collection(um, 'pedidos'), where('entregadorId', '==', 'um'),
    where('tipo', '==', 'entrega'), where('status', 'in', ['pronto', 'em_entrega']))
  assert.ok((await getDocsFromServer(minhas)).docs.some(d => d.id === entrega))
  await s.entregar.atualizarEntrega(entrega, 'iniciar')
  await s.entregar.atualizarEntrega(entrega, 'concluir', {
    totalEsperado: 1200, pagamentoEsperado: 'pendente', valores: { dinheiro: '12', dinheiroRecebido: '15' }
  })
  assert.equal((await ler('pedidos', entrega)).pagoPor, 'um')
  assert.equal(await pendentes('um'), inicial)
  const manual = await criar('entrega')
  await preparar(manual)
  await s.atribuir.vincularEntregador(manual, 'um')
  await s.atribuir.vincularEntregador(manual, 'dois', 'um')
  await negar(getDocFromServer(doc(um, 'pedidos', manual)))
  await s.cancelar.cancelarPedido(manual, 'pronto', 'pendente', 'Teste local')
  const cancelada = await criar('entrega')
  await preparar(cancelada)
  await s.cancelar.cancelarPedido(cancelada, 'pronto', 'pendente', 'Teste local')
  assert.deepEqual(await ler('entregasDisponiveis', cancelada), { disponivel: false })
  console.log('Entrega com recebimento, atribuição manual, troca e cancelamentos OK')

  const mesas = doc(loja, 'configuracoes', 'mesas')
  const configuracao = { quantidade: 4, mesasEmUso: [] }
  await negar(setDoc(mesas, configuracao))
  await setDoc(doc(gerente, 'configuracoes', 'mesas'), configuracao)
  const vazia = await s.comandas.abrirComanda(1)
  await s.comandas.cancelarComandaVazia(1, vazia)
  const comanda = await s.comandas.abrirComanda(1)
  await negar(updateDoc(doc(loja, 'mesas', 'mesa-1'), { status: 'livre', comandaId: null }))
  await negar(updateDoc(doc(loja, 'comandas', comanda), { totalCentavos: 1 }))
  await s.consumo.registrarLancamento(comanda, carrinho)
  assert.equal((await ler('comandas', comanda)).totalCentavos, 1000)
  await s.fechar.solicitarFechamento(comanda)
  await s.fechar.reabrirAtendimento(comanda)
  await s.fechar.solicitarFechamento(comanda)
  await s.pagamentos.registrarPagamentoComanda(comanda, 1000, pagamento)
  assert.equal((await ler('comandas', comanda)).status, 'paga')
  assert.equal((await ler('mesas', 'mesa-1')).status, 'livre')
  assert.deepEqual((await getDocFromServer(mesas)).data().mesasEmUso, [])
  console.log('Mesas, comandas, consumo, reabertura e pagamento OK')

  await s.caixa.abrirCaixa('100')
  const estado = doc(loja, 'configuracoes', 'caixa')
  const { sessaoId } = (await getDocFromServer(estado)).data()
  await negar(updateDoc(estado, { saldoEsperadoCentavos: 1 }))
  await negar(setDoc(estado, { status: 'fechado', sessaoId }))
  const mover = (tipo, dados) => s.caixa.registrarMovimentoCaixa(sessaoId,
    { tipo, descricao: 'Teste local', ...dados })
  await mover('suprimento', { valor: '10' })
  await mover('sangria', { valor: '5' })
  const venda = { origemId: retirada, valorCentavos: 600 }
  assert.equal(await mover('venda_pedido', venda), true)
  assert.equal(await mover('venda_pedido', venda), false)
  await mover('venda_comanda', { origemId: comanda, valorCentavos: 1000 })
  await mover('repasse_entregador', { origemId: entrega, valorCentavos: 1200 })
  await mover('venda_pedido', { origemId: local, valorCentavos: 1000 })
  await mover('estorno_pedido', { origemId: local, valorCentavos: 1000 })
  assert.equal((await getDocFromServer(estado)).data().saldoEsperadoCentavos, 13300)
  await s.caixa.fecharCaixa(sessaoId, 7, '133', '')
  await negar(getDocFromServer(doc(loja, 'caixas', sessaoId)))
  const arquivo = await getDocFromServer(doc(gerente, 'caixas', sessaoId))
  assert.equal(arquivo.data().diferencaCentavos, 0)
  assert.equal(arquivo.data().versao, 7)
  console.log('Caixa, sete movimentos, duplicidade, repasse e fechamento OK')
  return { sessaoId, comanda, lancamento: (await ler('comandas', comanda)).ultimoLancamentoId }
}
