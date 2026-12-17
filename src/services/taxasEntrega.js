import {
  collection,
  addDoc,
  updateDoc,
  doc,
  onSnapshot
} from 'firebase/firestore'
import { db } from './firebase'
import { exigirConfirmacao } from './confirmacao'

const taxasRef = collection(db, 'taxasEntrega')

function normalizarBairro(valor) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

function bairrosDaRegiao(regiao) {
  return [
    regiao.nome,
    ...(Array.isArray(regiao.bairros) ? regiao.bairros : [])
  ]
    .map(normalizarBairro)
    .filter(Boolean)
}

function identificarRegioes(bairro, regioes) {
  const nome = normalizarBairro(bairro)

  if (!nome) return []

  return regioes.filter(
    (regiao) =>
      regiao.ativo &&
      bairrosDaRegiao(regiao).includes(nome)
  )
}

function observarTaxasEntrega(onSuccess, onError) {
  return onSnapshot(
    taxasRef,
    (snapshot) => {
      const taxas = snapshot.docs.map((documento) => ({
        ...documento.data(),
        id: documento.id
      }))

      taxas.sort((a, b) =>
        a.nome.localeCompare(b.nome, 'pt-BR')
      )

      onSuccess(taxas)
    },
    onError
  )
}

function validarTaxa(taxa) {
  const nome = String(taxa.nome ?? '').trim()

  if (!nome || nome.length > 100) {
    throw new Error('Informe um nome de região válido.')
  }

  if (
    !Number.isInteger(taxa.taxaCentavos) ||
    taxa.taxaCentavos < 0 ||
    taxa.taxaCentavos > 99999
  ) {
    throw new Error('Informe uma taxa de entrega válida.')
  }

  const bairrosInformados = Array.isArray(taxa.bairros)
    ? taxa.bairros
    : []

  const bairros = [
    ...new Set(
      bairrosInformados
        .map(normalizarBairro)
        .filter(Boolean)
    )
  ]

  if (
    bairros.length > 30 ||
    bairros.some((bairro) => bairro.length > 100)
  ) {
    throw new Error(
      'Informe até 30 bairros ou nomes alternativos, com até 100 caracteres cada.'
    )
  }

  return {
    nome,
    taxaCentavos: taxa.taxaCentavos,
    bairros
  }
}

async function cadastrarTaxaEntrega(taxa) {
  await exigirConfirmacao('Autorize a alteração de taxas de entrega.', 'taxas')
  const dados = validarTaxa(taxa)

  return addDoc(taxasRef, {
    ...dados,
    ativo: true
  })
}

async function editarTaxaEntrega(id, taxa) {
  await exigirConfirmacao('Autorize a alteração de taxas de entrega.', 'taxas')
  const dados = validarTaxa(taxa)

  return updateDoc(doc(taxasRef, id), dados)
}

async function alterarStatusTaxaEntrega(id, ativo) {
  await exigirConfirmacao('Autorize a alteração de taxas de entrega.', 'taxas')
  return updateDoc(doc(taxasRef, id), {
    ativo
  })
}

export {
  normalizarBairro,
  bairrosDaRegiao,
  identificarRegioes,
  observarTaxasEntrega,
  cadastrarTaxaEntrega,
  editarTaxaEntrega,
  alterarStatusTaxaEntrega
}
