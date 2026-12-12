import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot
} from 'firebase/firestore'
import { db } from './firebase'

function observarMinhasEntregas(
  entregadorId,
  onSuccess,
  onError
) {
  const consulta = query(
    collection(db, 'pedidos'),
    where('entregadorId', '==', entregadorId),
    where('tipo', '==', 'entrega'),
    where('status', 'in', ['pronto', 'em_entrega'])
  )

  return onSnapshot(
    consulta,
    { includeMetadataChanges: true },
    (snapshot) => {
      const sincronizado =
        !snapshot.metadata.fromCache &&
        !snapshot.metadata.hasPendingWrites

      if (!sincronizado) {
        onSuccess([], false)
        return
      }

      const entregas = snapshot.docs.map((documento) => ({
        ...documento.data(),
        id: documento.id
      }))

      entregas.sort((a, b) =>
        (a.atribuidoEm?.toMillis?.() ?? 0) -
        (b.atribuidoEm?.toMillis?.() ?? 0)
      )

      onSuccess(entregas, true)
    },
    onError
  )
}

function observarHistoricoEntregas(
  entregadorId,
  quantidade,
  onSuccess,
  onError
) {
  const consulta = query(
    collection(db, 'pedidos'),
    where('entregadorId', '==', entregadorId),
    where('tipo', '==', 'entrega'),
    where('status', '==', 'concluido'),
    orderBy('statusAlteradoEm', 'desc'),
    limit(quantidade + 1)
  )

  return onSnapshot(
    consulta,
    { includeMetadataChanges: true },
    (snapshot) => {
      const sincronizado =
        !snapshot.metadata.fromCache &&
        !snapshot.metadata.hasPendingWrites

      if (!sincronizado) {
        onSuccess([], false, false)
        return
      }

      const entregas = snapshot.docs
        .slice(0, quantidade)
        .map((documento) => ({
          ...documento.data(),
          id: documento.id
        }))

      onSuccess(
        entregas,
        true,
        snapshot.docs.length > quantidade
      )
    },
    onError
  )
}

export {
  observarMinhasEntregas,
  observarHistoricoEntregas
}