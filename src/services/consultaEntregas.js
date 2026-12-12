import {
  collection,
  query,
  where,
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

      entregas.sort((a, b) => {
        const horarioA =
          a.atribuidoEm?.toMillis?.() ?? 0

        const horarioB =
          b.atribuidoEm?.toMillis?.() ?? 0

        return horarioA - horarioB
      })

      onSuccess(entregas, true)
    },
    onError
  )
}

export { observarMinhasEntregas }