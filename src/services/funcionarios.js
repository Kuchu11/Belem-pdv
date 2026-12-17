import { initializeApp, deleteApp } from 'firebase/app'
import {
  initializeAuth,
  inMemoryPersistence,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail
} from 'firebase/auth'
import {
  collection,
  doc,
  onSnapshot,
  serverTimestamp,
  runTransaction,
  getDocFromServer
} from 'firebase/firestore'
import { auth, db, firebaseConfig } from './firebase'
import { exigirConfirmacao } from './confirmacao'

const funcionariosRef = collection(db, 'usuarios')

const perfis = [
  'administrador',
  'atendente',
  'entregador'
]

async function verificarAdministrador(acao) {
  await exigirConfirmacao(acao)
  const usuario = auth.currentUser

  if (!usuario) {
    throw new Error('Sua sessão expirou.')
  }

  const snapshot = await getDocFromServer(
    doc(funcionariosRef, usuario.uid)
  )

  const perfil = snapshot.data()

  if (
    !snapshot.exists() ||
    perfil.ativo !== true ||
    perfil.perfil !== 'administrador'
  ) {
    throw new Error('Você não possui permissão para esta operação.')
  }

  return usuario
}

function observarFuncionarios(onSuccess, onError) {
  return onSnapshot(
    funcionariosRef,
    (snapshot) => {
      const funcionarios = snapshot.docs.map(
        (documento) => ({
          ...documento.data(),
          id: documento.id
        })
      )

      funcionarios.sort((a, b) =>
        a.nome.localeCompare(b.nome, 'pt-BR')
      )

      onSuccess(funcionarios)
    },
    onError
  )
}

function validarNome(valor) {
  const nome = String(valor ?? '').trim()

  if (!nome || nome.length > 120) {
    throw new Error('Informe um nome válido.')
  }

  return nome
}

function validarPerfil(perfil) {
  if (!perfis.includes(perfil)) {
    throw new Error('Selecione um perfil válido.')
  }

  return perfil
}

function validarEmail(valor) {
  const email = String(valor ?? '')
    .trim()
    .toLowerCase()

  if (
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  ) {
    throw new Error('Informe um e-mail válido.')
  }

  return email
}

async function cadastrarFuncionario(dados) {
  const administrador = await verificarAdministrador('Autorize a criação de uma conta de funcionário.')

  const nome = validarNome(dados.nome)
  const email = validarEmail(dados.email)
  const perfil = validarPerfil(dados.perfil)
  const senha = String(dados.senha ?? '')

  if (senha.length < 8 || senha.length > 128) {
    throw new Error(
      'A senha deve possuir entre 8 e 128 caracteres.'
    )
  }

  const appSecundario = initializeApp(
    firebaseConfig,
    `cadastro-${crypto.randomUUID()}`
  )

  let contaCriada = false

  try {
    const authSecundario = initializeAuth(
      appSecundario,
      {
        persistence: inMemoryPersistence
      }
    )

    const credencial =
      await createUserWithEmailAndPassword(
        authSecundario,
        email,
        senha
      )

    contaCriada = true

    if (auth.currentUser?.uid !== administrador.uid) {
      throw new Error('A sessão administrativa foi alterada.')
    }

    const referencia = doc(
      funcionariosRef,
      credencial.user.uid
    )

    await runTransaction(db, async (transaction) => {
      const existente = await transaction.get(referencia)

      if (existente.exists()) {
        throw new Error('Este perfil já está cadastrado.')
      }

      transaction.set(referencia, {
        nome,
        email,
        perfil,
        entregasPendentes: 0,
        ativo: true
      })
    })

    return credencial.user.uid
  } catch (error) {
    if (contaCriada) {
      throw new Error(
        'A conta foi criada no Authentication, mas não foi possível confirmar o cadastro do perfil. Confira o cadastro no Firebase antes de tentar novamente.',
        { cause: error }
      )
    }

    throw error
  } finally {
    await deleteApp(appSecundario).catch(() => undefined)
  }
}

async function editarFuncionario(id, dados) {
  const administrador = await verificarAdministrador('Autorize a edição dos dados e permissões do funcionário.')

  const nome = validarNome(dados.nome)
  const perfil = validarPerfil(dados.perfil)

  const referencia = doc(funcionariosRef, id)

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(referencia)

    if (!snapshot.exists()) {
      throw new Error('Funcionário não encontrado.')
    }

    const atual = snapshot.data()

    if (
      id === administrador.uid &&
      perfil !== atual.perfil
    ) {
      throw new Error(
        'Você não pode alterar seu próprio perfil de acesso.'
      )
    }

    if (perfil !== atual.perfil) verificarPendencias(atual)
    transaction.update(referencia, {
      ...(perfil === 'entregador' && atual.perfil !== perfil ? { entregasPendentes: 0 } : {}),
      nome,
      perfil
    })
  })
}

function verificarPendencias(funcionario) {
  if (funcionario.perfil === 'entregador' && funcionario.entregasPendentes == null) {
    throw new Error('Inicialize o controle de entregas deste funcionário antes de continuar.')
  }
  if (funcionario.entregasPendentes) {
    throw new Error('Resolva as entregas pendentes deste funcionário antes de continuar.')
  }
}

async function alterarStatusFuncionario(id, ativo) {
  const administrador = await verificarAdministrador(ativo
    ? 'Autorize a reativação do funcionário.'
    : 'Autorize a desativação do funcionário.')

  if (id === administrador.uid) {
    throw new Error(
      'Você não pode desativar sua própria conta.'
    )
  }

  if (typeof ativo !== 'boolean') {
    throw new Error('Situação inválida.')
  }

  const referencia = doc(funcionariosRef, id)
  await runTransaction(db, async transaction => {
    const snapshot = await transaction.get(referencia)
    if (!snapshot.exists()) throw new Error('Funcionário não encontrado.')
    if (!ativo) verificarPendencias(snapshot.data())
    transaction.update(referencia, {
      ativo,
      statusPor: administrador.uid,
      statusEm: serverTimestamp()
    })
  })
}

async function redefinirSenhaFuncionario(id) {
  await verificarAdministrador('Autorize o envio da redefinição de senha do funcionário.')

  const snapshot = await getDocFromServer(
    doc(funcionariosRef, id)
  )

  if (!snapshot.exists()) {
    throw new Error('Funcionário não encontrado.')
  }

  const email = validarEmail(snapshot.data().email)

  await sendPasswordResetEmail(auth, email)
}

async function excluirFuncionario(id) {
  const administrador = await verificarAdministrador('Autorize a exclusão do perfil do funcionário.')

  if (id === administrador.uid) {
    throw new Error(
      'Você não pode excluir sua própria conta.'
    )
  }

  const referencia = doc(funcionariosRef, id)
  const funcionario = await getDocFromServer(referencia)

  if (!funcionario.exists()) {
    throw new Error('Funcionário não encontrado.')
  }

  if (funcionario.data().ativo !== false) {
    throw new Error(
      'Desative o funcionário antes de excluir.'
    )
  }

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(referencia)

    if (!snapshot.exists()) {
      throw new Error('Funcionário não encontrado.')
    }

    if (snapshot.data().ativo !== false) {
      throw new Error(
        'O funcionário precisa estar desativado.'
      )
    }

    verificarPendencias(snapshot.data())
    transaction.set(doc(db, 'configuracoes', 'ultimaExclusao'), {
      uid: id, em: serverTimestamp()
    })
    transaction.set(doc(db, 'exclusoesFuncionarios', id), {
      por: administrador.uid, em: serverTimestamp()
    })
    transaction.delete(referencia)
  })
}

export {
  excluirFuncionario,
  observarFuncionarios,
  cadastrarFuncionario,
  editarFuncionario,
  alterarStatusFuncionario,
  redefinirSenhaFuncionario
}
