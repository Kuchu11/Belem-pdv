import {
  collection,
  addDoc,
  updateDoc,
  doc,
  onSnapshot
} from 'firebase/firestore'
import { db } from './firebase'
import { exigirConfirmacao } from './confirmacao'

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
  await exigirConfirmacao('Autorize a alteração de produtos e preços.', 'cardapio')
  return addDoc(produtosRef, {
    nome: produto.nome.trim(),
    categoriaId: produto.categoriaId,
    precoCentavos: produto.precoCentavos,
    ativo: true
  })
}

async function editarProduto(id, produto) {
  await exigirConfirmacao('Autorize a alteração de produtos e preços.', 'cardapio')
  return updateDoc(doc(db, 'produtos', id), {
    nome: produto.nome.trim(),
    categoriaId: produto.categoriaId,
    precoCentavos: produto.precoCentavos
  })
}

async function alterarStatusProduto(id, ativo) {
  await exigirConfirmacao('Autorize a alteração de produtos e preços.', 'cardapio')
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
