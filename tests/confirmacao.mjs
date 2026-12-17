import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { setTimeout as esperar } from 'node:timers/promises'
import { initializeApp, deleteApp } from 'firebase/app'
import {
  connectAuthEmulator, createUserWithEmailAndPassword, initializeAuth,
  inMemoryPersistence, signOut
} from 'firebase/auth'
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, getDocFromServer,
  getDocsFromServer, getFirestore, serverTimestamp, setDoc, updateDoc, writeBatch
} from 'firebase/firestore'

export async function testarRegrasAdministrativas({
  conectar, admin, gerente, loja, negar, sessaoId, solicitarVia
}) {
  const agora = Math.floor(Date.now() / 1000)
  const antigo = conectar('gerente', 'antigo', agora - 3600)
  const futuro = conectar('gerente', 'futuro', agora + 600)
  const desativado = conectar('bloqueado')
  await setDoc(doc(admin, 'usuarios', 'bloqueado'), {
    nome: 'Teste', ativo: false, perfil: 'administrador'
  })
  const status = ativo => ({ ativo, statusPor: 'gerente', statusEm: serverTimestamp() })
  const proprio = doc(gerente, 'usuarios', 'gerente')
  await negar(updateDoc(proprio, status(false)))
  await negar(updateDoc(proprio, { perfil: 'atendente' }))
  await negar(deleteDoc(proprio))
  const cliente = db => doc(db, 'clientes', '11999999999')
  const endereco = db => doc(cliente(db), 'enderecos', 'teste')
  const tempos = { criadoEm: serverTimestamp(), atualizadoEm: serverTimestamp() }
  await setDoc(cliente(loja), { nome: 'Teste', telefone: cliente(loja).id, ...tempos })
  await setDoc(endereco(loja), {
    apelido: 'Teste', rua: 'Rua', numero: '1', bairro: 'Teste', complemento: '',
    referencia: '', cep: '', regiaoId: '', ...tempos
  })
  const alterar = (ref, ativo, uid = 'gerente') => updateDoc(ref, {
    ...status(ativo), statusPor: uid, atualizadoEm: serverTimestamp()
  })
  for (const db of [antigo, loja, conectar('dois', 'motorista-status')]) {
    const uid = db === loja ? 'loja' : db === antigo ? 'gerente' : 'dois'
    await negar(alterar(cliente(db), false, uid))
    await negar(alterar(endereco(db), false, uid))
  }
  await negar(updateDoc(cliente(gerente), { ativo: false, atualizadoEm: serverTimestamp() }))
  await negar(updateDoc(cliente(gerente), {
    ...status(false), statusEm: new Date(0), atualizadoEm: serverTimestamp()
  }))
  await negar(alterar(cliente(gerente), false, 'loja'))
  await alterar(endereco(gerente), false)
  await negar(alterar(endereco(loja), true, 'loja'))
  await alterar(cliente(gerente), false)
  await negar(alterar(endereco(gerente), true))
  await negar(deleteDoc(cliente(gerente)))
  await negar(deleteDoc(endereco(gerente)))
  await alterar(cliente(gerente), true)
  await alterar(endereco(gerente), true)
  await updateDoc(cliente(loja), { nome: 'Teste 2', atualizadoEm: serverTimestamp() })
  const categoria = db => doc(db, 'categorias', 'cat')
  for (const db of [antigo, futuro, desativado, loja]) {
    await negar(updateDoc(categoria(db), { ativo: false }))
    await negar(updateDoc(doc(db, 'produtos', 'pizza'), { precoCentavos: 1234 }))
    await negar(getDocsFromServer(collection(db, 'usuarios')))
    await negar(getDocFromServer(doc(db, 'caixas', sessaoId)))
    await negar(updateDoc(doc(db, 'configuracoes', 'mesas'), { quantidade: 8 }))
    await negar(updateDoc(doc(db, 'taxasEntrega', 'norte'), { taxaCentavos: 300 }))
  }
  assert.ok((await getDocFromServer(categoria(antigo))).exists())
  await negar(solicitarVia(antigo, 'caixa', sessaoId, '', 'gerente'))
  await negar(setDoc(doc(antigo, 'produtos', 'novo'), {
    nome: 'Teste', categoriaId: 'cat', ativo: true, precoCentavos: 1200
  }))
  const grupo = db => doc(db, 'produtos', 'pizza', 'grupos', 'tamanho')
  const opcao = db => doc(grupo(db), 'opcoes', 'grande')
  const dados = { nome: 'Tamanho', ativo: true, minimo: 0, maximo: 1 }
  await negar(setDoc(grupo(antigo), dados))
  await setDoc(grupo(gerente), dados)
  const adicional = { nome: 'Grande', precoAdicionalCentavos: 100, ativo: true }
  await negar(setDoc(opcao(antigo), adicional))
  await setDoc(opcao(gerente), adicional)
  await negar(updateDoc(opcao(antigo), { precoAdicionalCentavos: 0 }))
  await updateDoc(opcao(gerente), { precoAdicionalCentavos: 200 })
  await updateDoc(opcao(gerente), status(false))
  await updateDoc(grupo(gerente), status(false))
  await negar(deleteDoc(grupo(gerente)))
  await negar(deleteDoc(opcao(gerente)))
  await updateDoc(grupo(gerente), status(true))
  await updateDoc(opcao(gerente), status(true))
  await updateDoc(doc(gerente, 'produtos', 'pizza'), { precoCentavos: 1200, ...status(false) })
  await updateDoc(doc(gerente, 'taxasEntrega', 'norte'), { taxaCentavos: 300 })
  await updateDoc(doc(gerente, 'configuracoes', 'mesas'), { quantidade: 8 })
  const perfil = db => doc(db, 'usuarios', 'teste-perfil')
  const funcionario = { nome: 'Teste', email: 'perfil@example.invalid', ativo: true, perfil: 'atendente' }
  for (const db of [loja, desativado, antigo]) await negar(setDoc(perfil(db), funcionario))
  await setDoc(perfil(gerente), funcionario)
  await negar(updateDoc(perfil(antigo), { perfil: 'administrador' }))
  await negar(updateDoc(perfil(antigo), { ativo: false }))
  await updateDoc(perfil(gerente), { perfil: 'entregador', entregasPendentes: 0 })
  await updateDoc(perfil(gerente), status(false))
  await negar(deleteDoc(perfil(antigo)))
  await negar(deleteDoc(perfil(gerente)))
  const segundo = doc(gerente, 'usuarios', 'outro-perfil')
  await setDoc(segundo, funcionario)
  await updateDoc(segundo, status(false))
  const marcador = doc(gerente, 'configuracoes', 'ultimaExclusao')
  const massa = writeBatch(gerente)
  massa.set(marcador, { uid: segundo.id, em: serverTimestamp() })
  for (const ref of [perfil(gerente), segundo]) {
    massa.set(doc(gerente, 'exclusoesFuncionarios', ref.id), { por: 'gerente', em: serverTimestamp() })
    massa.delete(ref)
  }
  await negar(massa.commit())
  const lote = writeBatch(gerente)
  lote.set(marcador, { uid: perfil(gerente).id, em: serverTimestamp() })
  lote.set(doc(gerente, 'exclusoesFuncionarios', 'teste-perfil'), { por: 'gerente', em: serverTimestamp() })
  lote.delete(perfil(gerente))
  await lote.commit()
  const pago = doc(collection(admin, 'pedidos'))
  await setDoc(pago, {
    tipo: 'local', status: 'recebido', statusPagamento: 'pago', totalCentavos: 1000,
    pagamento: { dinheiroCentavos: 0, pixCentavos: 1000, debitoCentavos: 0,
      creditoCentavos: 0, dinheiroRecebidoCentavos: 0, trocoCentavos: 0 }
  })
  const estorno = { status: 'cancelado', statusPagamento: 'estornado', estornoCentavos: 1000,
    motivoCancelamento: 'Teste local', canceladoPor: 'gerente', canceladoEm: serverTimestamp() }
  await negar(updateDoc(doc(antigo, 'pedidos', pago.id), estorno))
  await updateDoc(doc(gerente, 'pedidos', pago.id), estorno)
  const instante = Math.floor(Date.now() / 1000) - 296
  const limite = conectar('gerente', 'limite', instante)
  await updateDoc(categoria(limite), status(false))
  await esperar(Math.max(0, (instante + 300) * 1000 - Date.now() + 100))
  await negar(updateDoc(categoria(limite), status(true)))
  await updateDoc(categoria(gerente), status(true))
  console.log('Perfis, chamadas diretas, estorno e expiração pelo relógio do servidor OK')
}

export async function testarSenha(admin) {
  assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST, '127.0.0.1:9099')
  assert.equal(process.env.FIRESTORE_EMULATOR_HOST, '127.0.0.1:8787')
  const app = initializeApp({ projectId: 'demo-belem', apiKey: 'demo-belem' }, 'senha-local')
  const auth = initializeAuth(app, { persistence: inMemoryPersistence })
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', 8787)
  assert.equal(db._settings.host, '127.0.0.1:8787')
  assert.equal(db._settings.ssl, false)
  assert.equal(auth.emulatorConfig.host, '127.0.0.1')
  assert.equal(auth.emulatorConfig.port, 9099)
  globalThis.identidadeLocal = { auth, db }
  const hooks = registerHooks({
    resolve(nome, contexto, proximo) {
      if (nome === './firebase' || nome === './firebase.js') {
        return { url: 'data:text/javascript,export const {auth,db}=globalThis.identidadeLocal', shortCircuit: true }
      }
      if (nome === './confirmacao') return proximo('./confirmacao.js', contexto)
      return proximo(nome, contexto)
    }
  })
  try {
    const servico = await import('../src/services/confirmacao.js')
    const categorias = await import('../src/services/categorias.js')
    const senha = crypto.randomUUID()
    const conta = await createUserWithEmailAndPassword(auth, 'admin@example.invalid', senha)
    await setDoc(doc(admin, 'usuarios', conta.user.uid), { perfil: 'administrador', ativo: true })
    globalThis.document = { hidden: false }
    const operacao = categorias.cadastrarCategoria('Teste autenticado')
    const pedido = servico.obterConfirmacao()
    assert.ok(pedido)
    await assert.rejects(categorias.cadastrarCategoria('Duplicada'))
    const inicial = (await conta.user.getIdTokenResult()).claims.auth_time
    await esperar(1100)
    await assert.rejects(servico.validarSenha(pedido, crypto.randomUUID()), erro =>
      ['auth/wrong-password', 'auth/invalid-credential'].includes(erro.code))
    assert.equal(servico.obterConfirmacao(), pedido)
    await servico.validarSenha(pedido, senha)
    const categoria = await operacao
    assert.ok((await conta.user.getIdTokenResult()).claims.auth_time > inicial)
    await categorias.editarCategoria(categoria.id, 'Editada')
    assert.equal((await getDocFromServer(categoria)).data().nome, 'Editada')
    assert.equal(servico.obterConfirmacao(), null)
    const individual = categorias.alterarStatusCategoria(categoria.id, false, 'Editada')
    assert.match(servico.obterConfirmacao().acao, /Editada/)
    servico.cancelarConfirmacao()
    await assert.rejects(individual)
    const renovar = categorias.editarCategoria(categoria.id, 'Editada')
    await servico.validarSenha(servico.obterConfirmacao(), senha)
    await renovar
    const relogio = Date.now
    try {
      Date.now = () => relogio() + 300000
      const expirada = categorias.alterarStatusCategoria(categoria.id, false)
      assert.ok(servico.obterConfirmacao())
      servico.cancelarConfirmacao()
      await assert.rejects(expirada)
    } finally {
      Date.now = relogio
    }
    const nova = categorias.editarCategoria(categoria.id, 'Reconfirmada')
    await servico.validarSenha(servico.obterConfirmacao(), senha)
    await nova
    servico.bloquearIdentidade()
    const cancelada = categorias.alterarStatusCategoria(categoria.id, false)
    assert.ok(servico.obterConfirmacao())
    servico.cancelarConfirmacao()
    await assert.rejects(cancelada)
    assert.equal((await getDocFromServer(categoria)).data().ativo, true)
    await updateDoc(categoria, { nome: 'Token ainda recente' })
    const primeira = categorias.editarCategoria(categoria.id, 'Outra confirmação')
    await servico.validarSenha(servico.obterConfirmacao(), senha)
    await primeira
    await createUserWithEmailAndPassword(auth, 'segunda@example.invalid', crypto.randomUUID())
    const trocada = categorias.alterarStatusCategoria(categoria.id, false)
    assert.ok(servico.obterConfirmacao())
    servico.cancelarConfirmacao()
    await assert.rejects(trocada)
    await signOut(auth)
    await assert.rejects(categorias.cadastrarCategoria('Sem sessão'))
    console.log('Auth Emulator OK. Senhas, auth_time renovado, reuso, expiração local, cancelamento, troca e saída')
  } finally {
    hooks.deregister()
    delete globalThis.identidadeLocal
    delete globalThis.document
    await deleteApp(app)
  }
}
