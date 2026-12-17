import { movimentarPendencia } from './pendenciasEntregas'
import {
  collection, doc, onSnapshot, query, runTransaction, serverTimestamp, where
} from 'firebase/firestore'
import { auth, db } from './firebase'

const ofertas = collection(db, 'entregasDisponiveis')

function disponivel(pedido) {
  return pedido?.tipo === 'entrega' && pedido.status === 'pronto' &&
    !pedido.entregadorId
}

export async function publicarEntrega(tx, id, pedido) {
  if (!disponivel(pedido)) return

  const bairro = pedido.endereco?.bairro
  let confirmado = ''
  if (bairro && bairro !== pedido.regiaoNome && pedido.regiaoId) {
    const taxa = await tx.get(doc(db, 'taxasEntrega', pedido.regiaoId))
    if (taxa.data()?.bairros?.includes(bairro)) confirmado = bairro
  }

  tx.set(doc(ofertas, id), {
    disponivel: true,
    regiao: pedido.regiaoNome || '',
    bairro: confirmado,
    prontaEm: pedido.statusAlteradoEm ?? pedido.criadoEm
  })
}

export function encerrarOferta(tx, id) {
  tx.set(doc(ofertas, id), { disponivel: false })
}

export async function sincronizarEntregasExistentes(pedidos) {
  for (const { id } of pedidos.filter(disponivel)) {
    await runTransaction(db, async tx => {
      const oferta = await tx.get(doc(ofertas, id))
      if (oferta.exists()) return
      const pedido = await tx.get(doc(db, 'pedidos', id))
      await publicarEntrega(tx, id, pedido.data())
    })
  }
}

export function observarDisponiveis(atualizar, falha) {
  const consulta = query(ofertas, where('disponivel', '==', true))
  return onSnapshot(consulta, { includeMetadataChanges: true }, snapshot => {
    if (snapshot.metadata.fromCache || snapshot.metadata.hasPendingWrites) {
      atualizar(null)
      return
    }
    const lista = snapshot.docs.map(item => {
      const { regiao, bairro, prontaEm } = item.data()
      return { id: item.id, regiao, bairro, prontaEm }
    })
    lista.sort((a, b) => a.prontaEm.toMillis() - b.prontaEm.toMillis())
    atualizar(lista)
  }, falha)
}

export async function aceitarEntrega(id) {
  const uid = auth.currentUser?.uid
  if (!uid || !/^[a-zA-Z0-9]{20}$/.test(id)) throw new Error('Entrega inválida.')

  return runTransaction(db, async tx => {
    const oferta = await tx.get(doc(ofertas, id))
    if (!oferta.data()?.disponivel) throw new Error('Entrega indisponível.')
    const perfil = (await tx.get(doc(db, 'usuarios', uid))).data()
    if (!perfil?.ativo || perfil.perfil !== 'entregador') {
      throw new Error('Acesso indisponível.')
    }

    if (!Number.isSafeInteger(perfil.entregasPendentes)) {
      throw new Error('Solicite a inicialização do controle de entregas ao administrador.')
    }
    movimentarPendencia(tx, id, null, uid)
    // O entregador só poderá ler o pedido após a confirmação da atribuição.
    tx.update(doc(db, 'pedidos', id), {
      entregadorId: uid,
      entregadorNome: perfil.nome,
      atribuidoPor: uid,
      atribuidoEm: serverTimestamp()
    })
    encerrarOferta(tx, id)
  })
}
