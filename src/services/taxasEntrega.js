import {
  collection,
  addDoc,
  updateDoc,
  doc,
  onSnapshot
} from 'firebase/firestore'
import { db } from './firebase'

const taxasRef = collection(db, 'taxasEntrega')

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
  const nome = taxa.nome.trim()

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

  return {
    nome,
    taxaCentavos: taxa.taxaCentavos
  }
}

async function cadastrarTaxaEntrega(taxa) {
  const dados = validarTaxa(taxa)

  return addDoc(taxasRef, {
    ...dados,
    ativo: true
  })
}

async function editarTaxaEntrega(id, taxa) {
  const dados = validarTaxa(taxa)

  return updateDoc(doc(taxasRef, id), dados)
}

async function alterarStatusTaxaEntrega(id, ativo) {
  return updateDoc(doc(taxasRef, id), {
    ativo
  })
}

export {
  observarTaxasEntrega,
  cadastrarTaxaEntrega,
  editarTaxaEntrega,
  alterarStatusTaxaEntrega
}