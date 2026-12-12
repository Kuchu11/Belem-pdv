import {
  doc,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore'
import { auth, db } from './firebase'

async function alterarSituacao(
  comandaId,
  statusEsperado,
  novoStatus
) {
  const usuario = auth.currentUser

  if (!usuario) {
    throw new Error('Funcionário não autenticado.')
  }

  if (
    typeof comandaId !== 'string' ||
    !/^[a-zA-Z0-9_-]+$/.test(comandaId)
  ) {
    throw new Error('Comanda inválida.')
  }

  const comandaRef = doc(db, 'comandas', comandaId)

  return runTransaction(db, async (transaction) => {
    const comandaSnapshot = await transaction.get(
      comandaRef
    )

    if (!comandaSnapshot.exists()) {
      throw new Error('Comanda não encontrada.')
    }

    const comanda = comandaSnapshot.data()

    if (comanda.status !== statusEsperado) {
      throw new Error(
        'A situação da comanda foi alterada.'
      )
    }

    if (
      novoStatus === 'aguardando_pagamento' &&
      (comanda.totalItens || 0) === 0
    ) {
      throw new Error(
        'Não é possível fechar uma comanda vazia.'
      )
    }

    const mesaRef = doc(db, 'mesas', comanda.mesaId)
    const mesaSnapshot = await transaction.get(mesaRef)

    const statusMesaEsperado =
      statusEsperado === 'aberta'
        ? 'ocupada'
        : 'aguardando_pagamento'

    if (
      !mesaSnapshot.exists() ||
      mesaSnapshot.data().comandaId !== comandaId ||
      mesaSnapshot.data().status !== statusMesaEsperado
    ) {
      throw new Error(
        'A situação da mesa não corresponde à comanda.'
      )
    }

    transaction.update(comandaRef, {
      status: novoStatus,
      situacaoAlteradaPor: usuario.uid,
      situacaoAlteradaEm: serverTimestamp()
    })

    transaction.update(mesaRef, {
      status: novoStatus === 'aberta'
        ? 'ocupada'
        : 'aguardando_pagamento'
    })
  })
}

async function solicitarFechamento(comandaId) {
  return alterarSituacao(
    comandaId,
    'aberta',
    'aguardando_pagamento'
  )
}

async function reabrirAtendimento(comandaId) {
  return alterarSituacao(
    comandaId,
    'aguardando_pagamento',
    'aberta'
  )
}

export {
  solicitarFechamento,
  reabrirAtendimento
}