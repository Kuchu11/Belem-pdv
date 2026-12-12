import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot
} from 'firebase/firestore'
import { db } from './firebase'

const situacoesAtivas = [
  'recebido',
  'em_preparacao',
  'pronto',
  'em_entrega'
]

const situacoesHistorico = [
  'concluido',
  'cancelado'
]

function obterHorario(pedido) {
  return pedido.criadoEm?.toMillis?.() ?? 0
}

function observarPedidos(
  onSuccess,
  onError,
  { historico = false, quantidade = 100 } = {}
) {
  const referencia = collection(db, 'pedidos')

  const consulta = historico
    ? query(
        referencia,
        where('status', 'in', situacoesHistorico),
        orderBy('criadoEm', 'desc'),
        limit(quantidade + 1)
      )
    : query(
        referencia,
        where('status', 'in', situacoesAtivas)
      )

  return onSnapshot(
    consulta,
    { includeMetadataChanges: true },
    (snapshot) => {
      const pedidos = snapshot.docs.map((documento) => ({
        ...documento.data(),
        id: documento.id
      }))

      pedidos.sort((a, b) =>
        historico
          ? obterHorario(b) - obterHorario(a)
          : obterHorario(a) - obterHorario(b)
      )

      const possuiMais =
        historico && pedidos.length > quantidade

      onSuccess(
        historico
          ? pedidos.slice(0, quantidade)
          : pedidos,
        snapshot.metadata.fromCache ||
          snapshot.metadata.hasPendingWrites,
        possuiMais
      )
    },
    onError
  )
}

export { observarPedidos }