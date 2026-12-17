import { EmailAuthProvider, reauthenticateWithCredential } from 'firebase/auth'
import { doc, getDocFromServer, serverTimestamp } from 'firebase/firestore'
import { auth, db } from './firebase'

const ouvintes = new Set()
let pendente = null
let autorizacao = null

function publicar(valor) {
  pendente = valor
  ouvintes.forEach(notificar => notificar())
}

export function observarConfirmacao(notificar) {
  ouvintes.add(notificar)
  return () => ouvintes.delete(notificar)
}

export function obterConfirmacao() {
  return pendente
}

export function cancelarConfirmacao() {
  const atual = pendente
  if (!atual) return
  publicar(null)
  atual.rejeitar(new Error('Confirmação cancelada. A operação não foi realizada.'))
}

export function bloquearIdentidade() {
  autorizacao = null
  cancelarConfirmacao()
}

export function exigirConfirmacao(acao, grupo = null) {
  const usuario = auth.currentUser
  if (!usuario?.email || document.hidden) {
    return Promise.reject(new Error('Acesse o aplicativo com sua conta para continuar.'))
  }
  if (pendente) return Promise.reject(new Error('Já existe uma confirmação em andamento.'))
  if (grupo && autorizacao?.grupo === grupo && autorizacao.usuario === usuario &&
      Date.now() < autorizacao.limite && performance.now() < autorizacao.prazo) {
    return Promise.resolve()
  }
  autorizacao = null
  return new Promise((resolver, rejeitar) => {
    publicar({ acao, grupo, usuario, resolver, rejeitar })
  })
}

export async function validarSenha(solicitacao, senha) {
  const { usuario, grupo } = solicitacao
  if (pendente !== solicitacao || auth.currentUser !== usuario || document.hidden) {
    throw new Error('A sessão mudou.')
  }
  const inicio = performance.now()
  const credencial = EmailAuthProvider.credential(usuario.email, senha)
  await reauthenticateWithCredential(usuario, credencial)
  const { claims } = await usuario.getIdTokenResult(true)
  const perfil = (await getDocFromServer(doc(db, 'usuarios', usuario.uid))).data()
  if (pendente !== solicitacao) return
  if (auth.currentUser !== usuario || document.hidden ||
      perfil?.ativo !== true || perfil.perfil !== 'administrador') {
    bloquearIdentidade()
    return
  }
  const limite = claims.auth_time * 1000 + 295000
  if (!Number.isFinite(limite) || Date.now() >= limite || performance.now() - inicio >= 295000) {
    throw new Error('Confirmação expirada.')
  }
  if (grupo) autorizacao = { usuario, grupo, limite, prazo: inicio + 295000 }
  publicar(null)
  solicitacao.resolver()
}

export async function confirmarStatus(ativo, nome) {
  const usuario = auth.currentUser
  await exigirConfirmacao((ativo ? 'Reativar ' : 'Desativar ') + nome + '? O histórico será preservado.')
  if (!usuario || usuario !== auth.currentUser) throw new Error('Sessão alterada.')
  return { ativo, statusPor: usuario.uid, statusEm: serverTimestamp() }
}
