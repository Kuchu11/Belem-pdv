import { doc, increment } from 'firebase/firestore'
import { db } from './firebase'

export function movimentarPendencia(transacao, pedidoId, anterior, novo) {
  if (anterior === novo) return
  for (const [uid, quantidade] of [[anterior, -1], [novo, 1]]) {
    if (uid) {
      transacao.update(doc(db, 'usuarios', uid), {
        entregasPendentes: increment(quantidade),
        pedidoControle: pedidoId
      })
    }
  }
}
