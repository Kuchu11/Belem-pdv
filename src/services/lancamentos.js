import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp
} from 'firebase/firestore'
import { auth, db } from './firebase'
import { carregarOpcoesProduto } from './catalogo'

function lancamentosRef(comandaId) {
  return collection(
    db,
    'comandas',
    comandaId,
    'lancamentos'
  )
}

function validarOpcoes(item, grupos) {
  const selecionadas = item.opcoes || []

  const opcoes = grupos.flatMap((grupo) => {
    const escolhas = grupo.opcoes.filter((opcao) =>
      selecionadas.some(
        (selecionada) =>
          selecionada.grupoId === grupo.id &&
          selecionada.opcaoId === opcao.id
      )
    )

    if (
      escolhas.length < grupo.minimo ||
      escolhas.length > grupo.maximo
    ) {
      throw new Error(
        `Revise as opções de ${item.nome}.`
      )
    }

    return escolhas.map((opcao) => ({
      grupoId: grupo.id,
      grupoNome: grupo.nome,
      opcaoId: opcao.id,
      nome: opcao.nome,
      precoAdicionalCentavos:
        opcao.precoAdicionalCentavos
    }))
  })

  if (opcoes.length !== selecionadas.length) {
    throw new Error(
      `As opções de ${item.nome} foram alteradas.`
    )
  }

  return opcoes
}

async function registrarLancamento(comandaId, carrinho) {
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

  if (
    !Array.isArray(carrinho) ||
    carrinho.length === 0 ||
    carrinho.length > 30
  ) {
    throw new Error(
      'O lançamento deve possuir entre 1 e 30 itens diferentes.'
    )
  }

  for (const item of carrinho) {
    if (
      !Number.isInteger(item.quantidade) ||
      item.quantidade < 1 ||
      item.quantidade > 100
    ) {
      throw new Error('Quantidade de produto inválida.')
    }
  }

  const produtoIds = [
    ...new Set(carrinho.map((item) => item.produtoId))
  ]

  const gruposPorProduto = new Map(
    await Promise.all(
      produtoIds.map(async (produtoId) => [
        produtoId,
        await carregarOpcoesProduto(produtoId)
      ])
    )
  )

  const comandaRef = doc(
    db,
    'comandas',
    comandaId
  )

  const lancamentoRef = doc(
    lancamentosRef(comandaId)
  )

  return runTransaction(db, async (transaction) => {
    const comandaSnapshot = await transaction.get(
      comandaRef
    )

    if (!comandaSnapshot.exists()) {
      throw new Error('Comanda não encontrada.')
    }

    const comanda = comandaSnapshot.data()

    if (comanda.status !== 'aberta') {
      throw new Error('Esta comanda não está mais aberta.')
    }

    const mesaSnapshot = await transaction.get(
      doc(db, 'mesas', comanda.mesaId)
    )

    if (
      !mesaSnapshot.exists() ||
      mesaSnapshot.data().status !== 'ocupada' ||
      mesaSnapshot.data().comandaId !== comandaId
    ) {
      throw new Error(
        'A comanda não está vinculada a uma mesa ocupada.'
      )
    }

    const produtos = new Map(
      await Promise.all(
        produtoIds.map(async (produtoId) => {
          const snapshot = await transaction.get(
            doc(db, 'produtos', produtoId)
          )

          if (
            !snapshot.exists() ||
            !snapshot.data().ativo
          ) {
            throw new Error(
              'Um dos produtos está indisponível.'
            )
          }

          return [produtoId, snapshot.data()]
        })
      )
    )

    const categoriaIds = [
      ...new Set(
        [...produtos.values()].map(
          (produto) => produto.categoriaId
        )
      )
    ]

    await Promise.all(
      categoriaIds.map(async (categoriaId) => {
        const snapshot = await transaction.get(
          doc(db, 'categorias', categoriaId)
        )

        if (
          !snapshot.exists() ||
          !snapshot.data().ativo
        ) {
          throw new Error(
            'Uma das categorias está indisponível.'
          )
        }
      })
    )

    const itens = carrinho.map((item) => {
      const produto = produtos.get(item.produtoId)

      const grupos =
        gruposPorProduto.get(item.produtoId) || []

      const opcoes = validarOpcoes(item, grupos)

      const adicionais = opcoes.reduce(
        (total, opcao) =>
          total + opcao.precoAdicionalCentavos,
        0
      )

      const precoUnitarioCentavos =
        produto.precoCentavos + adicionais

      if (
        produto.precoCentavos !==
          item.precoBaseCentavos ||
        precoUnitarioCentavos !==
          item.precoUnitarioCentavos
      ) {
        throw new Error(
          `O preço de ${produto.nome} foi alterado. Adicione o produto novamente.`
        )
      }

      return {
        produtoId: item.produtoId,
        nome: produto.nome,
        precoBaseCentavos: produto.precoCentavos,
        precoUnitarioCentavos,
        quantidade: item.quantidade,
        opcoes,
        observacao: String(
          item.observacao || ''
        ).trim().slice(0, 300),
        totalCentavos:
          precoUnitarioCentavos * item.quantidade
      }
    })

    const totalItens = itens.reduce(
      (total, item) => total + item.quantidade,
      0
    )

    const totalCentavos = itens.reduce(
      (total, item) => total + item.totalCentavos,
      0
    )

    if (
      !Number.isSafeInteger(totalCentavos) ||
      totalCentavos < 0 ||
      totalCentavos > 1000000000
    ) {
      throw new Error('Valor do lançamento inválido.')
    }

    transaction.set(lancamentoRef, {
      itens,
      totalItens,
      totalCentavos,
      criadoPor: usuario.uid,
      criadoEm: serverTimestamp()
    })

    transaction.update(comandaRef, {
      totalCentavos:
        comanda.totalCentavos + totalCentavos,
      totalItens:
        (comanda.totalItens || 0) + totalItens,
      ultimoLancamentoId: lancamentoRef.id
    })

    return lancamentoRef.id
  })
}

function observarLancamentos(
  comandaId,
  onSuccess,
  onError
) {
  const consulta = query(
    lancamentosRef(comandaId),
    orderBy('criadoEm', 'asc')
  )

  return onSnapshot(
    consulta,
    (snapshot) => {
      const lancamentos = snapshot.docs.map(
        (documento) => ({
          ...documento.data(),
          id: documento.id
        })
      )

      onSuccess(lancamentos)
    },
    onError
  )
}

export {
  registrarLancamento,
  observarLancamentos
}