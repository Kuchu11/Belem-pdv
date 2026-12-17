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
  getDocsFromServer, getFirestore, serverTimestamp, setDoc, updateDoc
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
  await updateDoc(doc(gerente, 'produtos', 'pizza'), { precoCentavos: 1200, ativo: false })
  await updateDoc(doc(gerente, 'taxasEntrega', 'norte'), { taxaCentavos: 300 })
  await updateDoc(doc(gerente, 'configuracoes', 'mesas'), { quantidade: 8 })
  const perfil = db => doc(db, 'usuarios', 'teste-perfil')
  const funcionario = { nome: 'Teste', email: 'perfil@example.invalid', ativo: true, perfil: 'atendente' }
  for (const db of [loja, desativado, antigo]) await negar(setDoc(perfil(db), funcionario))
  await setDoc(perfil(gerente), funcionario)
  await negar(updateDoc(perfil(antigo), { perfil: 'administrador' }))
  await negar(updateDoc(perfil(antigo), { ativo: false }))
  await updateDoc(perfil(gerente), { perfil: 'entregador' })
  await updateDoc(perfil(gerente), { ativo: false })
  await negar(deleteDoc(perfil(antigo)))
  await deleteDoc(perfil(gerente))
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
  await updateDoc(categoria(limite), { ativo: false })
  await esperar(Math.max(0, (instante + 300) * 1000 - Date.now() + 100))
  await negar(updateDoc(categoria(limite), { ativo: true }))
  await updateDoc(categoria(gerente), { ativo: true })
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
