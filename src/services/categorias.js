import {
  collection,
  addDoc,
  updateDoc,
  doc,
  onSnapshot
} from 'firebase/firestore'
import { db } from './firebase'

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
  return addDoc(categoriasRef, {
    nome: nome.trim(),
    ativo: true
  })
}

async function editarCategoria(id, nome) {
  return updateDoc(doc(db, 'categorias', id), {
    nome: nome.trim()
  })
}

async function alterarStatusCategoria(id, ativo) {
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