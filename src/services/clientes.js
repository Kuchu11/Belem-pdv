import { confirmarStatus } from './confirmacao'
import {
  addDoc,
  collection,
  doc,
  getDocFromServer,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  updateDoc,
  getDocsFromServer,
  getCountFromServer,
  query,
  orderBy,
  limit,
  startAfter
} from 'firebase/firestore'
import { db } from './firebase'
import { normalizarLocalizacao } from './localizacao'

function normalizarTelefone(valor) {
  let telefone = String(valor ?? '').replace(/\D/g, '')

  if ([12, 13].includes(telefone.length) && telefone.startsWith('55')) {
    telefone = telefone.slice(2)
  }

  if (!/^[1-9]\d{9,10}$/.test(telefone)) {
    throw new Error('Informe um telefone com DDD e 10 ou 11 dígitos.')
  }

  return telefone
}

function clienteRef(telefone) {
  return doc(db, 'clientes', normalizarTelefone(telefone))
}

function enderecosRef(telefone) {
  return collection(clienteRef(telefone), 'enderecos')
}

function validarNome(valor) {
  const nome = String(valor ?? '').trim()

  if (!nome || nome.length > 120) {
    throw new Error('Informe um nome válido.')
  }

  return nome
}

async function buscarCliente(telefone) {
  const snapshot = await getDocFromServer(clienteRef(telefone))
  return snapshot.exists() ? { ...snapshot.data(), id: snapshot.id } : null
}

async function cadastrarCliente(telefone, nome) {
  const referencia = clienteRef(telefone)
  const nomeValidado = validarNome(nome)

  await runTransaction(db, async (transaction) => {
    const snapshot = await transaction.get(referencia)

    if (snapshot.exists()) {
      throw new Error('Este telefone já está cadastrado. Pesquise novamente.')
    }

    transaction.set(referencia, {
      nome: nomeValidado,
      telefone: referencia.id,
      criadoEm: serverTimestamp(),
      atualizadoEm: serverTimestamp()
    })
  })

  return { id: referencia.id, telefone: referencia.id, nome: nomeValidado }
}

async function editarCliente(telefone, nome) {
  const nomeValidado = validarNome(nome)
  await updateDoc(clienteRef(telefone), {
    nome: nomeValidado,
    atualizadoEm: serverTimestamp()
  })
  return nomeValidado
}

function validarEndereco(endereco) {
  const limites = {
    apelido: 40,
    rua: 150,
    numero: 20,
    bairro: 100,
    complemento: 120,
    referencia: 150
  }

  const dados = {}

  for (const [campo, limite] of Object.entries(limites)) {
    const valor = String(endereco[campo] ?? '').trim()

    if (valor.length > limite) {
      throw new Error('Confira o tamanho dos campos do endereço.')
    }

    dados[campo] = valor
  }

  if (!dados.apelido || !dados.rua || !dados.numero || !dados.bairro) {
    throw new Error('Preencha o apelido, a rua, o número e o bairro.')
  }

  dados.cep = String(endereco.cep ?? '').replace(/\D/g, '')
  dados.regiaoId = String(endereco.regiaoId ?? '')
  dados.localizacao = normalizarLocalizacao(endereco.localizacao)

  if (dados.cep && !/^\d{8}$/.test(dados.cep)) {
    throw new Error('O CEP deve possuir oito dígitos.')
  }

  if (dados.regiaoId && !/^[a-zA-Z0-9_-]+$/.test(dados.regiaoId)) {
    throw new Error('Região inválida.')
  }

  return dados
}

async function cadastrarEndereco(telefone, endereco) {
  return addDoc(enderecosRef(telefone), {
    ...validarEndereco(endereco),
    criadoEm: serverTimestamp(),
    atualizadoEm: serverTimestamp()
  })
}

async function editarEndereco(telefone, enderecoId, endereco) {
  return updateDoc(doc(enderecosRef(telefone), enderecoId), {
    ...validarEndereco(endereco),
    atualizadoEm: serverTimestamp()
  })
}

function observarEnderecos(telefone, onSuccess, onError) {
  return onSnapshot(enderecosRef(telefone), (snapshot) => {
    const enderecos = snapshot.docs.map((documento) => ({
      ...documento.data(),
      id: documento.id
    }))

    enderecos.sort((a, b) => a.apelido.localeCompare(b.apelido, 'pt-BR'))
    onSuccess(enderecos)
  }, onError)
}

const tamanhoPaginaClientes = 25

function normalizarPesquisa(valor) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

async function contarClientes() {
  const snapshot = await getCountFromServer(
    collection(db, 'clientes')
  )

  return snapshot.data().count
}

async function consultarClientes(
  pesquisa = '',
  cursor = null
) {
  const texto = normalizarPesquisa(pesquisa)
  const somenteTelefone = /^[\d\s()+.-]+$/.test(texto)
  let digitos = texto.replace(/\D/g, '')

  if (
    somenteTelefone &&
    [12, 13].includes(digitos.length) &&
    digitos.startsWith('55')
  ) {
    digitos = digitos.slice(2)
  }

  const encontrados = []
  let cursorConsulta = cursor
  let terminou = false

  const tamanhoLote = texto ? 100 : tamanhoPaginaClientes + 1

  while (
    encontrados.length <= tamanhoPaginaClientes &&
    !terminou
  ) {
    const filtros = [
      orderBy('nome', 'asc')
    ]

    if (cursorConsulta) {
      filtros.push(startAfter(cursorConsulta))
    }

    filtros.push(limit(tamanhoLote))

    const snapshot = await getDocsFromServer(
      query(
        collection(db, 'clientes'),
        ...filtros
      )
    )

    if (snapshot.empty) {
      break
    }

    for (const documento of snapshot.docs) {
      const cliente = documento.data()

      const corresponde =
        !texto ||
        normalizarPesquisa(cliente.nome).includes(texto) ||
        (
          somenteTelefone &&
          digitos.length > 0 &&
          String(cliente.telefone ?? documento.id)
            .replace(/\D/g, '')
            .includes(digitos)
        )

      if (corresponde) {
        encontrados.push(documento)
      }

      if (encontrados.length > tamanhoPaginaClientes) {
        break
      }
    }

    cursorConsulta = snapshot.docs.at(-1)

    terminou = snapshot.size < tamanhoLote
  }

  const documentos = encontrados.slice(
    0,
    tamanhoPaginaClientes
  )

  return {
    clientes: documentos.map((documento) => ({
      ...documento.data(),
      id: documento.id
    })),
    cursor: documentos.at(-1) ?? null,
    possuiMais: encontrados.length > tamanhoPaginaClientes
  }
}

export {
  consultarClientes,
  contarClientes,
  normalizarTelefone,
  buscarCliente,
  cadastrarCliente,
  editarCliente,
  cadastrarEndereco,
  editarEndereco,
  observarEnderecos
}

export async function alterarStatusCadastro(telefone, registro) {
  const endereco = registro.apelido != null
  const referencia = endereco
    ? doc(enderecosRef(telefone), registro.id)
    : clienteRef(telefone)
  const nome = endereco ? 'endereço ' + registro.apelido : 'cliente ' + registro.nome
  const dados = await confirmarStatus(registro.ativo === false, nome)
  await updateDoc(referencia, { ...dados, atualizadoEm: serverTimestamp() })
  return dados.ativo
}
