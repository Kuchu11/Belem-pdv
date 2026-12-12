import {
  collection,
  query,
  orderBy,
  limit,
  onSnapshot
} from 'firebase/firestore'
import { db } from './firebase'

function observarPedidos(onSuccess, onError) {
  const consulta = query(
    collection(db, 'pedidos'),
    orderBy('criadoEm', 'desc'),
    limit(100)
  )

  return onSnapshot(
    consulta,
    { includeMetadataChanges: true },
    (snapshot) => {
      const pedidos = snapshot.docs.map(
        (documento) => ({
          ...documento.data(),
          id: documento.id
        })
      )

      onSuccess(pedidos, snapshot.metadata.fromCache)
    },
    onError
  )
}

export { observarPedidos }