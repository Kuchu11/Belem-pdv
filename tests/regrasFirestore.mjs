import assert from 'node:assert/strict'
import { regressao } from './regressaoFirestore.mjs'
import { testarRegrasAdministrativas, testarSenha } from './confirmacao.mjs'
import { initializeApp, deleteApp } from 'firebase/app'
import {
  collection, connectFirestoreEmulator, doc, getDocFromServer, getDocsFromServer,
  getFirestore, query, runTransaction, serverTimestamp, setDoc, updateDoc,
  where, writeBatch
} from 'firebase/firestore'

const projectId = 'demo-belem'
assert.equal(process.env.GCLOUD_PROJECT, projectId)
assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8787',
  'Execute somente com o emulador local do projeto demo-belem.')
const hub = process.env.FIREBASE_EMULATOR_HUB
assert.match(hub, /^127\.0\.0\.1:\d+$/)
const resposta = await fetch('http://' + hub + '/emulators', { redirect: 'error' })
assert.ok(resposta.ok)
const { firestore, auth: servidorAuth } = await resposta.json()
assert.equal(servidorAuth.host, '127.0.0.1')
assert.equal(servidorAuth.port, 9099)
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099')
assert.equal(firestore.host, '127.0.0.1')
assert.equal(firestore.port, 8787)
const apps = []
function conectar(uid, nome = uid, tempo = Math.floor(Date.now() / 1000)) {
  const app = initializeApp({ projectId }, nome || 'anonimo')
  apps.push(app)
  const db = getFirestore(app)
  const opcoes = uid ? { mockUserToken: uid === 'owner' ? 'owner' : {
    sub: uid, auth_time: tempo, firebase: { sign_in_provider: 'password', identities: {} }
  } } : {}
  connectFirestoreEmulator(db, '127.0.0.1', 8787, opcoes)
  assert.equal(db.app.options.projectId, projectId)
  assert.equal(db._settings.host, process.env.FIRESTORE_EMULATOR_HOST)
  assert.equal(db._settings.ssl, false)
  return db
}

let bloqueios = 0
async function negar(promessa) {
  await assert.rejects(promessa, { code: 'permission-denied' })
  bloqueios++
}
const agora = serverTimestamp
const id = crypto.randomUUID().replaceAll('-', '').slice(0, 20)
const pedido = db => doc(db, 'pedidos', id)
const oferta = db => doc(db, 'entregasDisponiveis', id)
const lista = db => query(collection(db, 'entregasDisponiveis'), where('disponivel', '==', true))
const vinculo = (uid, autor = uid) => ({
  entregadorId: uid, entregadorNome: uid, atribuidoPor: autor, atribuidoEm: agora()
})
const fechar = { disponivel: false }
const emitir = (db, dados) => {
  const lote = writeBatch(db)
  lote.update(pedido(db), { status: 'pronto', statusAlteradoPor: 'loja', statusAlteradoEm: agora() })
  lote.set(oferta(db), dados)
  return lote.commit()
}
const aceitar = (db, uid, extra = {}) => runTransaction(db, async tx => {
  const resumo = await tx.get(oferta(db))
  assert.equal(resumo.data().disponivel, true)
  tx.update(pedido(db), { ...vinculo(uid), ...extra })
  tx.set(oferta(db), fechar)
})

try {
  const admin = conectar('owner')
  const loja = conectar('loja')
  const central = conectar('central')
  const anonimo = conectar()
  const inativo = conectar('inativo')
  const suspenso = conectar('suspenso')
  const motoristas = { um: conectar('um'), dois: conectar('dois') }
  const { um, dois } = motoristas
  const gerente = conectar('gerente')
  await getDocFromServer(doc(admin, 'usuarios', 'loja'))
  console.log('Pré-verificação OK. Hub local, todos os clientes em demo-belem, 127.0.0.1:8787, leitura confirmada.')
  if (process.env.SOMENTE_LEITURA === '1') process.exit(0)
  await setDoc(doc(admin, 'usuarios', 'gerente'), { nome: 'gerente', perfil: 'administrador', ativo: true })
  for (const nome of ['loja', 'central', 'um', 'dois', 'inativo', 'suspenso']) {
    await setDoc(doc(admin, 'usuarios', nome), {
      nome, perfil: ['loja', 'central', 'suspenso'].includes(nome) ? 'atendente' : 'entregador',
      ativo: !['inativo', 'suspenso'].includes(nome)
    })
  }
  const base = {
    tipo: 'entrega', status: 'em_preparacao', regiaoNome: 'Norte', regiaoId: 'norte',
    criadoEm: agora(), statusPagamento: 'pago', clienteNome: 'Ficticio',
    clienteTelefone: '00000000000', endereco: { bairro: 'Centro', rua: 'Privada', localizacao: 'Privada' }
  }
  await setDoc(doc(admin, 'taxasEntrega', 'norte'), { bairros: ['Centro'] })
  await setDoc(pedido(admin), base)
  const resumo = { disponivel: true, bairro: 'Centro', regiao: 'Norte', prontaEm: agora() }
  await negar(setDoc(oferta(loja), resumo))
  await negar(updateDoc(pedido(loja), {
    status: 'pronto', statusAlteradoPor: 'loja', statusAlteradoEm: agora()
  }))
  for (const extra of [{ telefone: 'privado' }, { nome: 'privado' }, { endereco: base.endereco },
    { localizacao: 'privada' }, { regiao: 'outra' }, { bairro: 'Privada' }]) {
    await negar(emitir(loja, { ...resumo, ...extra }))
  }
  await emitir(loja, resumo)
  assert.ok((await getDocsFromServer(lista(um))).docs.some(d => d.id === id))
  await negar(getDocsFromServer(collection(um, 'entregasDisponiveis')))
  await negar(getDocsFromServer(collection(um, 'pedidos')))
  for (const db of [inativo, anonimo, suspenso]) {
    await negar(getDocsFromServer(lista(db)))
    await negar(getDocFromServer(oferta(db)))
    await negar(getDocFromServer(pedido(db)))
    await negar(aceitar(db, 'inativo'))
  }
  await negar(getDocFromServer(pedido(um)))
  await negar(getDocFromServer(doc(um, 'clientes', '00000000000')))
  await negar(getDocFromServer(doc(um, 'clientes', '00000000000', 'enderecos', 'teste')))
  await negar(updateDoc(pedido(um), vinculo('um')))
  await negar(setDoc(oferta(um), fechar))
  await negar(aceitar(um, 'dois'))
  await negar(aceitar(um, 'um', { entregadorNome: 'outro' }))
  await negar(aceitar(um, 'um', { totalCentavos: 1 }))
  await negar(updateDoc(pedido(loja), vinculo('um', 'loja')))
  const corrida = await Promise.allSettled([aceitar(um, 'um'), aceitar(dois, 'dois')])
  assert.equal(corrida.filter(r => r.status === 'fulfilled').length, 1)
  assert.ok(['permission-denied', 'aborted'].includes(corrida.find(r => r.status === 'rejected').reason.code))
  console.log('Concorrência confirmada. Um aceite e uma rejeição.')
  const vencedor = corrida[0].status === 'fulfilled' ? 'um' : 'dois'
  const outro = vencedor === 'um' ? 'dois' : 'um'
  const responsavel = motoristas[vencedor]
  const substituto = motoristas[outro]
  assert.equal((await getDocFromServer(pedido(responsavel))).data().entregadorId, vencedor)
  await updateDoc(doc(admin, 'usuarios', vencedor), { ativo: false })
  await negar(getDocFromServer(pedido(responsavel)))
  await negar(updateDoc(pedido(responsavel), {
    status: 'em_entrega', statusAlteradoPor: vencedor, statusAlteradoEm: agora()
  }))
  await updateDoc(doc(admin, 'usuarios', vencedor), { ativo: true })
  await negar(getDocFromServer(pedido(substituto)))
  await negar(getDocFromServer(oferta(responsavel)))
  await negar(updateDoc(pedido(substituto), vinculo(outro)))
  await updateDoc(pedido(loja), vinculo(outro, 'loja'))
  await negar(getDocFromServer(pedido(responsavel)))
  assert.ok((await getDocFromServer(pedido(substituto))).exists())
  for (const status of ['em_entrega', 'concluido']) {
    await updateDoc(pedido(substituto), { status, statusAlteradoPor: outro, statusAlteradoEm: agora() })
  }

  for (const cancelar of [true, false]) {
    const ref = doc(collection(loja, 'pedidos'))
    const ofertaAntiga = doc(loja, 'entregasDisponiveis', ref.id)
    await setDoc(doc(admin, 'pedidos', ref.id), {
      ...base, status: 'pronto', statusPagamento: 'pendente', pagamento: null
    })
    const antigo = (await getDocFromServer(ref)).data()
    await setDoc(ofertaAntiga, { ...resumo, prontaEm: antigo.criadoEm })
    const alteracao = cancelar ? {
      status: 'cancelado', statusPagamento: 'cancelado', motivoCancelamento: 'Teste local',
      canceladoPor: 'loja', canceladoEm: agora(), estornoCentavos: 0
    } : vinculo('um', 'loja')
    await negar(updateDoc(ref, alteracao))
    const lote = writeBatch(loja)
    lote.set(ofertaAntiga, fechar)
    lote.update(ref, alteracao)
    await lote.commit()
    await negar(getDocFromServer(doc(dois, 'entregasDisponiveis', ref.id)))
    assert.deepEqual((await getDocFromServer(ofertaAntiga)).data(), fechar)
  }

  console.log('Entregas OK.', bloqueios, 'negações esperadas')
  const bloqueiosEntregas = bloqueios
  const config = db => doc(db, 'configuracoes', 'impressao')
  const prova = db => doc(db, 'controleImpressao', 'dispositivo')
  const fila = db => doc(db, 'filaImpressao', id.padEnd(64, '0'))
  const dispositivo = crypto.randomUUID()
  const segredo = crypto.randomUUID()
  const credencial = { dispositivo, segredo, atualizado: agora() }
  const dados = { uid: 'central', dispositivo, online: true, ativa: true, atualizado: agora() }
  const pedidoImpressao = {
    tipo: 'pedido', origem: id, lancamento: '', uid: 'loja', estado: 'pendente',
    tentativa: 1, criado: agora(), atualizado: agora(), dispositivo: '', reserva: ''
  }
  await negar(setDoc(config(central), dados))
  const ativacao = writeBatch(central)
  ativacao.set(config(central), dados)
  ativacao.set(prova(central), credencial)
  await ativacao.commit()
  const concorrente = writeBatch(loja)
  const outroDispositivo = crypto.randomUUID()
  concorrente.set(config(loja), { ...dados, dispositivo: outroDispositivo, uid: 'loja' })
  concorrente.set(prova(loja), { ...credencial, dispositivo: outroDispositivo, segredo: crypto.randomUUID() })
  await negar(concorrente.commit())
  await negar(getDocFromServer(prova(central)))
  await negar(getDocFromServer(prova(loja)))
  for (const db of [anonimo, um, inativo, suspenso]) {
    await negar(getDocFromServer(config(db)))
    await negar(setDoc(fila(db), pedidoImpressao))
  }
  await negar(setDoc(fila(loja), { ...pedidoImpressao, uid: 'um' }))
  await negar(setDoc(fila(loja), { ...pedidoImpressao, clienteTelefone: 'privado' }))
  assert.equal((await getDocFromServer(fila(loja))).exists(), false)
  await setDoc(fila(loja), pedidoImpressao)
  await negar(getDocFromServer(fila(gerente)))
  await negar(updateDoc(fila(loja), { estado: 'enviado', atualizado: agora() }))
  await negar(setDoc(fila(loja), pedidoImpressao))
  await negar(getDocFromServer(fila(um)))
  const filaAtiva = db => query(collection(db, 'filaImpressao'),
    where('estado', 'in', ['pendente', 'processando']))
  await negar(getDocsFromServer(filaAtiva(loja)))
  assert.ok((await getDocsFromServer(filaAtiva(central))).size > 0)
  const reserva = crypto.randomUUID()
  function transicao(estado, chave = segredo) {
    const lote = writeBatch(central)
    lote.set(prova(central), { ...credencial, segredo: chave })
    lote.update(fila(central), { reserva, dispositivo, atualizado: agora(), estado })
    return lote.commit()
  }
  await negar(transicao('enviado'))
  await negar(transicao('processando', crypto.randomUUID()))
  const disputar = () => runTransaction(central, async tx => {
    const atual = await tx.get(fila(central))
    if (atual.data().estado !== 'pendente') return false
    tx.set(prova(central), credencial)
    tx.update(fila(central), { reserva, dispositivo, atualizado: agora(), estado: 'processando' })
    return true
  })
  const reservas = await Promise.allSettled([disputar(), disputar()])
  assert.equal(reservas.filter(r => r.status === 'fulfilled' && r.value === true).length, 1)
  const perdedora = reservas.find(r => r.status === 'rejected' || !r.value)
  if (perdedora.status === 'rejected') {
    assert.ok(['permission-denied', 'aborted'].includes(perdedora.reason.code))
  }
  assert.equal((await getDocFromServer(fila(central))).data().estado, 'processando')
  console.log('Impressão concorrente OK. Uma reserva entre duas transações.')
  await negar(transicao('processando'))
  await transicao('incerto')
  await negar(transicao('enviado'))
  await negar(setDoc(fila(central), { ...pedidoImpressao, uid: 'central', tentativa: 2 }))
  await setDoc(fila(loja), { ...pedidoImpressao, tentativa: 2 })
  await transicao('processando')
  await transicao('enviado')
  const reimprimir = () => setDoc(fila(loja), { ...pedidoImpressao, tentativa: 3 })
  await updateDoc(config(admin), { atualizado: new Date(Date.now() - 125000) })
  await negar(reimprimir())
  await negar(getDocsFromServer(filaAtiva(central)))
  const renovar = ativa => {
    const lote = writeBatch(central)
    lote.set(config(central), { ...dados, ativa, online: ativa })
    lote.set(prova(central), credencial)
    return lote.commit()
  }
  await renovar(true)
  await updateDoc(doc(admin, 'usuarios', 'central'), { ativo: false })
  await negar(getDocsFromServer(filaAtiva(central)))
  await negar(reimprimir())
  await updateDoc(doc(admin, 'usuarios', 'central'), { ativo: true, perfil: 'entregador' })
  await negar(reimprimir())
  await updateDoc(doc(admin, 'usuarios', 'central'), { perfil: 'atendente' })
  await reimprimir()
  await transicao('processando')
  await transicao('erro')
  await renovar(false)
  await negar(setDoc(fila(loja), { ...pedidoImpressao, tentativa: 4 }))
  await negar(getDocsFromServer(filaAtiva(central)))
  const antesRegressao = bloqueios
  const { sessaoId, comanda, lancamento } = await regressao({ loja, gerente, um, suspenso, negar })
  const bloqueiosRegressao = bloqueios - antesRegressao
  console.log('Regressões OK.', bloqueiosRegressao, 'negações esperadas')
  function solicitarVia(db, tipo, origem, item = '', uid = db.app.name) {
    const chave = crypto.randomUUID().replaceAll('-', '').repeat(2)
    return setDoc(doc(db, 'filaImpressao', chave), {
      ...pedidoImpressao, uid, tipo, origem, lancamento: item
    })
  }
  await renovar(true)
  await solicitarVia(loja, 'cozinha', id)
  await solicitarVia(loja, 'comanda', comanda)
  await solicitarVia(loja, 'lancamento', comanda, lancamento)
  await negar(solicitarVia(loja, 'lancamento', comanda, 'inexistente'))
  await negar(solicitarVia(loja, 'pedido', 'inexistente'))
  await negar(solicitarVia(gerente, 'caixa', sessaoId))
  await renovar(false)
  const ativarGerente = writeBatch(gerente)
  ativarGerente.set(config(gerente), { ...dados, dispositivo: outroDispositivo, uid: 'gerente' })
  ativarGerente.set(prova(gerente), {
    ...credencial, dispositivo: outroDispositivo, segredo: crypto.randomUUID()
  })
  await ativarGerente.commit()
  await negar(solicitarVia(loja, 'caixa', sessaoId))
  await solicitarVia(gerente, 'caixa', sessaoId)
  console.log('Impressão OK.', bloqueios - bloqueiosEntregas - bloqueiosRegressao, 'negações esperadas')
  const antesIdentidade = bloqueios
  await testarRegrasAdministrativas({ conectar, admin, gerente, loja, negar, sessaoId, solicitarVia })
  await testarSenha(admin)
  console.log('Identidade administrativa OK.', bloqueios - antesIdentidade, 'negações esperadas')
  console.log('Total de negações esperadas:', bloqueios)
} finally {
  await Promise.all(apps.map(app => deleteApp(app)))
}
