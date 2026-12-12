import {
  collection,
  query,
  where,
  orderBy,
  limit,
  startAfter,
  getDocsFromServer
} from 'firebase/firestore'
import { db } from './firebase'
import { normalizarTelefone } from './clientes'

const tamanhoPagina = 20

async function consultarHistoricoCliente(telefone, cursor = null) {
  const numero = normalizarTelefone(telefone)

  const filtros = [
    where('clienteId', '==', numero),
    orderBy('criadoEm', 'desc')
  ]

  if (cursor) {
    filtros.push(startAfter(cursor))
  }

  filtros.push(limit(tamanhoPagina + 1))

  const consulta = query(
    collection(db, 'pedidos'),
    ...filtros
  )

  const snapshot = await getDocsFromServer(consulta)
  const documentos = snapshot.docs.slice(0, tamanhoPagina)

  return {
    pedidos: documentos.map((documento) => ({
      ...documento.data(),
      id: documento.id
    })),
    cursor: documentos.at(-1) ?? null,
    possuiMais: snapshot.docs.length > tamanhoPagina
  }
}

export { consultarHistoricoCliente }