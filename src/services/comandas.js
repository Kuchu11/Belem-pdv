import {
  collection,
  doc,
  onSnapshot,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore'
import { auth, db } from './firebase'

const comandasRef = collection(db, 'comandas')

const configuracaoRef = doc(
  db,
  'configuracoes',
  'mesas'
)

async function abrirComanda(mesaNumero) {
  const usuario = auth.currentUser

  if (!usuario) {
    throw new Error('Funcionário não autenticado.')
  }

  if (
    !Number.isInteger(mesaNumero) ||
    mesaNumero < 1 ||
    mesaNumero > 100
  ) {
    throw new Error('Número de mesa inválido.')
  }

  const mesaId = `mesa-${mesaNumero}`
  const mesaRef = doc(db, 'mesas', mesaId)
  const comandaRef = doc(comandasRef)

  return runTransaction(db, async (transaction) => {
    const configuracao = await transaction.get(
      configuracaoRef
    )

    const mesaSnapshot = await transaction.get(mesaRef)

    if (!configuracao.exists()) {
      throw new Error('O salão ainda não foi configurado.')
    }

    const dadosConfiguracao = configuracao.data()

    if (mesaNumero > dadosConfiguracao.quantidade) {
      throw new Error('Esta mesa não está disponível.')
    }

    const mesasEmUso =
      dadosConfiguracao.mesasEmUso || []

    if (mesasEmUso.includes(mesaNumero)) {
      throw new Error('Esta mesa já possui uma comanda.')
    }

    if (mesaSnapshot.exists()) {
      const mesa = mesaSnapshot.data()

      if (
        mesa.status !== 'livre' ||
        mesa.comandaId
      ) {
        throw new Error('Esta mesa já está ocupada.')
      }
    }

    transaction.set(comandaRef, {
      mesaId,
      mesaNumero,
      status: 'aberta',
      abertaPor: usuario.uid,
      abertaEm: serverTimestamp(),
      totalCentavos: 0,
      totalItens: 0
    })

    transaction.set(mesaRef, {
      numero: mesaNumero,
      status: 'ocupada',
      comandaId: comandaRef.id
    })

    transaction.update(configuracaoRef, {
      mesasEmUso: [...mesasEmUso, mesaNumero]
    })

    return comandaRef.id
  })
}

async function cancelarComandaVazia(mesaNumero, comandaId) {
  const usuario = auth.currentUser

  if (!usuario) {
    throw new Error('Funcionário não autenticado.')
  }

  if (
    !Number.isInteger(mesaNumero) ||
    mesaNumero < 1 ||
    mesaNumero > 100 ||
    !comandaId
  ) {
    throw new Error('Mesa ou comanda inválida.')
  }

  const mesaId = `mesa-${mesaNumero}`
  const mesaRef = doc(db, 'mesas', mesaId)
  const comandaRef = doc(comandasRef, comandaId)

  return runTransaction(db, async (transaction) => {
    const configuracao = await transaction.get(
      configuracaoRef
    )

    const mesaSnapshot = await transaction.get(mesaRef)
    const comandaSnapshot = await transaction.get(comandaRef)

    if (
      !configuracao.exists() ||
      !mesaSnapshot.exists() ||
      !comandaSnapshot.exists()
    ) {
      throw new Error('Mesa ou comanda não encontrada.')
    }

    const mesa = mesaSnapshot.data()
    const comanda = comandaSnapshot.data()

    const mesasEmUso =
      configuracao.data().mesasEmUso || []

    if (
      mesa.status !== 'ocupada' ||
      mesa.comandaId !== comandaId ||
      comanda.mesaId !== mesaId ||
      comanda.status !== 'aberta' ||
      !mesasEmUso.includes(mesaNumero)
    ) {
      throw new Error('Esta comanda não está mais disponível.')
    }

    if (
      comanda.totalCentavos !== 0 ||
      (comanda.totalItens || 0) !== 0
    ) {
      throw new Error(
        'Não é possível cancelar uma comanda com consumo.'
      )
    }

    transaction.update(comandaRef, {
      status: 'cancelada',
      canceladaPor: usuario.uid,
      canceladaEm: serverTimestamp()
    })

    transaction.update(mesaRef, {
      status: 'livre',
      comandaId: null
    })

    transaction.update(configuracaoRef, {
      mesasEmUso: mesasEmUso.filter(
        (numero) => numero !== mesaNumero
      )
    })
  })
}

function observarComanda(comandaId, onSuccess, onError) {
  const referencia = doc(
    db,
    'comandas',
    comandaId
  )

  return onSnapshot(
    referencia,
    (snapshot) => {
      onSuccess(
        snapshot.exists()
          ? {
              ...snapshot.data(),
              id: snapshot.id
            }
          : null
      )
    },
    onError
  )
}

export {
  abrirComanda,
  cancelarComandaVazia,
  observarComanda
}