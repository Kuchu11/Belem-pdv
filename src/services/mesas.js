import {
  collection,
  doc,
  onSnapshot,
  runTransaction
} from 'firebase/firestore'
import { db } from './firebase'
import { exigirConfirmacao } from './confirmacao'

const configuracaoRef = doc(db, 'configuracoes', 'mesas')
const mesasRef = collection(db, 'mesas')

function observarConfiguracaoMesas(onSuccess, onError) {
  return onSnapshot(
    configuracaoRef,
    (snapshot) => {
      onSuccess(
        snapshot.exists()
          ? snapshot.data().quantidade
          : 0
      )
    },
    onError
  )
}

function observarMesas(onSuccess, onError) {
  return onSnapshot(
    mesasRef,
    (snapshot) => {
      const mesas = snapshot.docs.map((documento) => ({
        ...documento.data(),
        id: documento.id
      }))

      onSuccess(mesas)
    },
    onError
  )
}

async function salvarQuantidadeMesas(quantidade) {
  await exigirConfirmacao('Autorize a alteração de quantidade de mesas.')
  if (
    !Number.isInteger(quantidade) ||
    quantidade < 1 ||
    quantidade > 100
  ) {
    throw new Error('Informe uma quantidade entre 1 e 100.')
  }

  return runTransaction(db, async (transaction) => {
    const configuracao = await transaction.get(
      configuracaoRef
    )

    const dados = configuracao.exists()
      ? configuracao.data()
      : {}

    const quantidadeAtual = dados.quantidade || 0
    const mesasEmUso = dados.mesasEmUso || []

    if (
      quantidade < quantidadeAtual &&
      mesasEmUso.length > 0
    ) {
      throw new Error(
        'Não é possível reduzir a quantidade enquanto houver mesas ocupadas.'
      )
    }

    transaction.set(configuracaoRef, {
      quantidade,
      mesasEmUso
    })
  })
}

export {
  observarConfiguracaoMesas,
  observarMesas,
  salvarQuantidadeMesas
}
