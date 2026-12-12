import {
  collection,
  getDocsFromServer,
  query,
  where
} from 'firebase/firestore'
import { db } from './firebase'

async function carregarOpcoesProduto(produtoId) {
  const gruposRef = collection(
    db,
    'produtos',
    produtoId,
    'grupos'
  )

  const snapshot = await getDocsFromServer(
    query(gruposRef, where('ativo', '==', true))
  )

  const grupos = await Promise.all(
    snapshot.docs.map(async (documento) => {
      const grupo = documento.data()

      const opcoesRef = collection(
        documento.ref,
        'opcoes'
      )

      const snapshotOpcoes = await getDocsFromServer(
        query(opcoesRef, where('ativo', '==', true))
      )

      const opcoes = snapshotOpcoes.docs.map((opcao) => ({
        ...opcao.data(),
        id: opcao.id
      }))

      opcoes.sort((a, b) =>
        a.nome.localeCompare(b.nome, 'pt-BR')
      )

      return {
        ...grupo,
        id: documento.id,
        opcoes
      }
    })
  )

  return grupos.sort((a, b) => {
    const obrigatorio =
      Number(b.minimo > 0) - Number(a.minimo > 0)

    return obrigatorio ||
      a.nome.localeCompare(b.nome, 'pt-BR')
  })
}

export { carregarOpcoesProduto }