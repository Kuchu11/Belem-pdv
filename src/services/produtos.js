import {
  collection,
  addDoc,
  updateDoc,
  doc,
  onSnapshot
} from 'firebase/firestore'
import { db } from './firebase'

const produtosRef = collection(db, 'produtos')

function observarProdutos(onSuccess, onError) {
  return onSnapshot(
    produtosRef,
    (snapshot) => {
      const produtos = snapshot.docs.map((documento) => ({
        ...documento.data(),
        id: documento.id
      }))

      produtos.sort((a, b) =>
        a.nome.localeCompare(b.nome, 'pt-BR')
      )

      onSuccess(produtos)
    },
    onError
  )
}

async function cadastrarProduto(produto) {
  return addDoc(produtosRef, {
    nome: produto.nome.trim(),
    categoriaId: produto.categoriaId,
    precoCentavos: produto.precoCentavos,
    ativo: true
  })
}

async function editarProduto(id, produto) {
  return updateDoc(doc(db, 'produtos', id), {
    nome: produto.nome.trim(),
    categoriaId: produto.categoriaId,
    precoCentavos: produto.precoCentavos
  })
}

async function alterarStatusProduto(id, ativo) {
  return updateDoc(doc(db, 'produtos', id), {
    ativo
  })
}

export {
  observarProdutos,
  cadastrarProduto,
  editarProduto,
  alterarStatusProduto
}