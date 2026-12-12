import {
  collection,
  doc,
  onSnapshot,
  runTransaction
} from 'firebase/firestore'
import { db } from './firebase'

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
  if (
    !Number.isInteger(quantidade) ||
    quantidade < 1 ||
    quantidade > 100
  ) {
    throw new Error('Informe uma quantidade entre 1 e 100.')
  }

  return runTransaction(db, async (transaction) => {
    const configuracao = await transaction.get(configuracaoRef)

    const quantidadeAtual = configuracao.exists()
      ? configuracao.data().quantidade
      : 0

    if (quantidade < quantidadeAtual) {
      const referencias = Array.from(
        { length: quantidadeAtual - quantidade },
        (_, indice) =>
          doc(db, 'mesas', `mesa-${quantidade + indice + 1}`)
      )

      const snapshots = await Promise.all(
        referencias.map((referencia) =>
          transaction.get(referencia)
        )
      )

      const possuiMesaEmUso = snapshots.some((snapshot) => {
        if (!snapshot.exists()) return false

        const mesa = snapshot.data()

        return mesa.status !== 'livre' || Boolean(mesa.comandaId)
      })

      if (possuiMesaEmUso) {
        throw new Error(
          'Não é possível remover mesas que estão em uso.'
        )
      }
    }

    transaction.set(configuracaoRef, { quantidade })
  })
}

export {
  observarConfiguracaoMesas,
  observarMesas,
  salvarQuantidadeMesas
}