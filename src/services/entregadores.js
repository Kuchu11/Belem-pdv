import { movimentarPendencia } from './pendenciasEntregas'
import {
  collection,
  query,
  where,
  doc,
  getDocsFromServer,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { encerrarOferta } from './entregasDisponiveis'

async function consultarEntregadores() {
  const consulta = query(
    collection(db, 'usuarios'),
    where('perfil', '==', 'entregador'),
    where('ativo', '==', true)
  )

  const snapshot = await getDocsFromServer(consulta)

  return snapshot.docs.map((documento) => ({
    id: documento.id,
    nome: documento.data().nome
  })).sort((a, b) =>
    a.nome.localeCompare(b.nome, 'pt-BR')
  )
}

async function vincularEntregador(
  pedidoId,
  entregadorId,
  entregadorAnterior = ''
) {
  const usuario = auth.currentUser

  if (!usuario) {
    throw new Error('Sua sessão expirou.')
  }

  if (!/^[a-zA-Z0-9]{20}$/.test(pedidoId)) {
    throw new Error('Pedido inválido.')
  }

  if (!/^[a-zA-Z0-9_-]{1,128}$/.test(entregadorId)) {
    throw new Error('Selecione um entregador válido.')
  }

  const pedidoRef = doc(db, 'pedidos', pedidoId)
  const entregadorRef = doc(db, 'usuarios', entregadorId)

  return runTransaction(db, async (transaction) => {
    const pedidoSnapshot = await transaction.get(pedidoRef)

    if (!pedidoSnapshot.exists()) {
      throw new Error('Pedido não encontrado.')
    }

    const pedido = pedidoSnapshot.data()

    if (
      pedido.tipo !== 'entrega' ||
      pedido.status !== 'pronto'
    ) {
      throw new Error(
        'Somente pedidos prontos para entrega podem ser vinculados.'
      )
    }

    if (pedido.entregadorId === entregadorId) {
      throw new Error('Este entregador já é o responsável pelo pedido.')
    }

    if (
      (pedido.entregadorId || '') !== entregadorAnterior
    ) {
      throw new Error(
        'O responsável foi alterado. Abra a seleção novamente.'
      )
    }

    const entregadorSnapshot = await transaction.get(
      entregadorRef
    )

    const entregador = entregadorSnapshot.data()

    if (
      !entregadorSnapshot.exists() ||
      entregador.perfil !== 'entregador' ||
      entregador.ativo !== true ||
      !Number.isSafeInteger(entregador.entregasPendentes)
    ) {
      throw new Error('Entregador indisponível.')
    }

    movimentarPendencia(transaction, pedidoId, pedido.entregadorId, entregadorId)
    if (!pedido.entregadorId) encerrarOferta(transaction, pedidoId)
    transaction.update(pedidoRef, {
      entregadorId,
      entregadorNome: entregador.nome,
      atribuidoPor: usuario.uid,
      atribuidoEm: serverTimestamp()
    })
  })
}

export {
  consultarEntregadores,
  vincularEntregador
}
