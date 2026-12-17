import {
  collection,
  addDoc,
  updateDoc,
  doc,
  onSnapshot
} from 'firebase/firestore'
import { db } from './firebase'
import { exigirConfirmacao } from './confirmacao'

const categoriasRef = collection(db, 'categorias')

function observarCategorias(onSuccess, onError) {
  return onSnapshot(
    categoriasRef,
    (snapshot) => {
      const categorias = snapshot.docs.map((documento) => ({
        ...documento.data(),
        id: documento.id
      }))

      categorias.sort((a, b) =>
        a.nome.localeCompare(b.nome, 'pt-BR')
      )

      onSuccess(categorias)
    },
    onError
  )
}

async function cadastrarCategoria(nome) {
  await exigirConfirmacao('Autorize a alteração de categorias.', 'cardapio')
  return addDoc(categoriasRef, {
    nome: nome.trim(),
    ativo: true
  })
}

async function editarCategoria(id, nome) {
  await exigirConfirmacao('Autorize a alteração de categorias.', 'cardapio')
  return updateDoc(doc(db, 'categorias', id), {
    nome: nome.trim()
  })
}

async function alterarStatusCategoria(id, ativo) {
  await exigirConfirmacao('Autorize a alteração de categorias.', 'cardapio')
  return updateDoc(doc(db, 'categorias', id), {
    ativo
  })
}

export {
  observarCategorias,
  cadastrarCategoria,
  editarCategoria,
  alterarStatusCategoria
}
