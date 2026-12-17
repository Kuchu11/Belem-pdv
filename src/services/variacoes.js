import {
  collection,
  addDoc,
  updateDoc,
  doc,
  onSnapshot
} from 'firebase/firestore'
import { db } from './firebase'
import { exigirConfirmacao } from './confirmacao'

function gruposRef(produtoId) {
  return collection(db, 'produtos', produtoId, 'grupos')
}

function opcoesRef(produtoId, grupoId) {
  return collection(
    db,
    'produtos',
    produtoId,
    'grupos',
    grupoId,
    'opcoes'
  )
}

function observarColecao(referencia, onSuccess, onError) {
  return onSnapshot(
    referencia,
    (snapshot) => {
      const dados = snapshot.docs.map((documento) => ({
        ...documento.data(),
        id: documento.id
      }))

      dados.sort((a, b) =>
        a.nome.localeCompare(b.nome, 'pt-BR')
      )

      onSuccess(dados)
    },
    onError
  )
}

function observarGrupos(produtoId, onSuccess, onError) {
  return observarColecao(
    gruposRef(produtoId),
    onSuccess,
    onError
  )
}

function observarOpcoes(produtoId, grupoId, onSuccess, onError) {
  return observarColecao(
    opcoesRef(produtoId, grupoId),
    onSuccess,
    onError
  )
}

async function cadastrarGrupo(produtoId, grupo) {
  await exigirConfirmacao('Autorize a alteração de variações e adicionais.', 'cardapio')
  return addDoc(gruposRef(produtoId), {
    nome: grupo.nome.trim(),
    minimo: grupo.minimo,
    maximo: grupo.maximo,
    ativo: true
  })
}

async function editarGrupo(produtoId, grupoId, grupo) {
  await exigirConfirmacao('Autorize a alteração de variações e adicionais.', 'cardapio')
  return updateDoc(doc(gruposRef(produtoId), grupoId), {
    nome: grupo.nome.trim(),
    minimo: grupo.minimo,
    maximo: grupo.maximo
  })
}

async function alterarStatusGrupo(produtoId, grupoId, ativo) {
  await exigirConfirmacao('Autorize a alteração de variações e adicionais.', 'cardapio')
  return updateDoc(doc(gruposRef(produtoId), grupoId), {
    ativo
  })
}

async function cadastrarOpcao(produtoId, grupoId, opcao) {
  await exigirConfirmacao('Autorize a alteração de variações e adicionais.', 'cardapio')
  return addDoc(opcoesRef(produtoId, grupoId), {
    nome: opcao.nome.trim(),
    precoAdicionalCentavos: opcao.precoAdicionalCentavos,
    ativo: true
  })
}

async function editarOpcao(produtoId, grupoId, opcaoId, opcao) {
  await exigirConfirmacao('Autorize a alteração de variações e adicionais.', 'cardapio')
  return updateDoc(
    doc(opcoesRef(produtoId, grupoId), opcaoId),
    {
      nome: opcao.nome.trim(),
      precoAdicionalCentavos: opcao.precoAdicionalCentavos
    }
  )
}

async function alterarStatusOpcao(
  produtoId,
  grupoId,
  opcaoId,
  ativo
) {
  await exigirConfirmacao('Autorize a alteração de variações e adicionais.', 'cardapio')
  return updateDoc(
    doc(opcoesRef(produtoId, grupoId), opcaoId),
    { ativo }
  )
}

export {
  observarGrupos,
  observarOpcoes,
  cadastrarGrupo,
  editarGrupo,
  alterarStatusGrupo,
  cadastrarOpcao,
  editarOpcao,
  alterarStatusOpcao
}
