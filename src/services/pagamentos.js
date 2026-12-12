import {
  doc,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore'
import { auth, db } from './firebase'

function validarPagamento(pagamento, total) {
  const {
    pixCentavos,
    dinheiroCentavos,
    creditoCentavos,
    debitoCentavos,
    dinheiroRecebidoCentavos,
    trocoCentavos
  } = pagamento

  const valores = [
    pixCentavos,
    dinheiroCentavos,
    creditoCentavos,
    debitoCentavos,
    dinheiroRecebidoCentavos,
    trocoCentavos
  ]

  if (valores.some((valor) =>
    !Number.isSafeInteger(valor) ||
    valor < 0 ||
    valor > 1000000000000
  )) {
    throw new Error('Informe valores de pagamento válidos.')
  }

  const totalPago =
    pixCentavos +
    dinheiroCentavos +
    creditoCentavos +
    debitoCentavos

  if (totalPago !== total) {
    throw new Error(
      'O pagamento deve corresponder ao total da conta.'
    )
  }

  if (dinheiroRecebidoCentavos < dinheiroCentavos) {
    throw new Error('Dinheiro recebido insuficiente.')
  }

  if (
    dinheiroCentavos === 0 &&
    dinheiroRecebidoCentavos !== 0
  ) {
    throw new Error('Não existe pagamento em dinheiro.')
  }

  if (
    trocoCentavos !==
    dinheiroRecebidoCentavos - dinheiroCentavos
  ) {
    throw new Error('Valor do troco inválido.')
  }
}

async function registrarPagamentoComanda(
  comandaId,
  totalEsperado,
  pagamento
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

  validarPagamento(pagamento, totalEsperado)

  const comandaRef = doc(db, 'comandas', comandaId)
  const configuracaoRef = doc(db, 'configuracoes', 'mesas')

  return runTransaction(db, async (transaction) => {
    const comandaSnapshot = await transaction.get(comandaRef)

    if (!comandaSnapshot.exists()) {
      throw new Error('Comanda não encontrada.')
    }

    const comanda = comandaSnapshot.data()

    if (comanda.status !== 'aguardando_pagamento') {
      throw new Error(
        'Esta comanda não está aguardando pagamento.'
      )
    }

    if (comanda.totalCentavos !== totalEsperado) {
      throw new Error(
        'O valor da conta foi alterado. Confira novamente.'
      )
    }

    if ((comanda.totalItens || 0) === 0) {
      throw new Error('A comanda não possui consumo.')
    }

    validarPagamento(pagamento, comanda.totalCentavos)

    const mesaRef = doc(db, 'mesas', comanda.mesaId)

    const mesaSnapshot = await transaction.get(mesaRef)
    const configuracaoSnapshot =
      await transaction.get(configuracaoRef)

    if (
      !mesaSnapshot.exists() ||
      !configuracaoSnapshot.exists()
    ) {
      throw new Error('Configuração da mesa não encontrada.')
    }

    const mesa = mesaSnapshot.data()
    const configuracao = configuracaoSnapshot.data()

    const mesasEmUso = configuracao.mesasEmUso || []

    if (
      mesa.status !== 'aguardando_pagamento' ||
      mesa.comandaId !== comandaId ||
      mesa.numero !== comanda.mesaNumero ||
      !mesasEmUso.includes(comanda.mesaNumero)
    ) {
      throw new Error(
        'A situação da mesa foi alterada.'
      )
    }

    transaction.update(comandaRef, {
      status: 'paga',
      pagamento,
      pagaPor: usuario.uid,
      pagaEm: serverTimestamp()
    })

    transaction.update(mesaRef, {
      status: 'livre',
      comandaId: null
    })

    transaction.update(configuracaoRef, {
      mesasEmUso: mesasEmUso.filter(
        (numero) => numero !== comanda.mesaNumero
      )
    })
  })
}

export { registrarPagamentoComanda }