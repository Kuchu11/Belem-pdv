import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { setTimeout as esperar } from 'node:timers/promises'

const banco = new Map()
const assinantes = new Set()
const armazenamento = new Map()
const auth = { currentUser: { uid: 'operador' } }
let impressora = 'Conectada'
let falha = ''
let gravacoes = 0
let enviando = 0
let maximo = 0
let transacoes = Promise.resolve()
const saidas = []
const documento = (ref, dados = banco.get(ref.id)) => ({ id: ref.id, ref, data: () => dados })
const timestamp = (idade = 0) => {
  const valor = Date.now() - idade
  return { toMillis: () => valor }
}

function runTransaction(db, executar) {
  const resultado = transacoes.then(async () => {
    const alteracoes = new Map()
    const retorno = await executar({
      get: async ref => documento(ref),
      set: (ref, dados) => alteracoes.set(ref.id, dados),
      update: (ref, dados) => alteracoes.set(ref.id, { ...banco.get(ref.id), ...dados })
    })
    if (falha === 'confirmacao' && [...alteracoes.values()].some(d => d.estado === 'enviado')) {
      throw new Error('Servidor indisponível')
    }
    alteracoes.forEach((d, id) => banco.set(id, d))
    gravacoes += alteracoes.size
    return retorno
  })
  transacoes = resultado.catch(() => {})
  return resultado
}

globalThis.document = { hidden: false }
Object.defineProperty(globalThis, 'localStorage', { value: {
  getItem: chave => armazenamento.get(chave),
  setItem: (chave, valor) => armazenamento.set(chave, valor)
} })

globalThis.simulacao = {
  db: {}, auth, runTransaction,
  doc: (...args) => ({ id: args.at(-1) }),
  collection: () => ({}), query: () => ({}), where: () => ({}),
  serverTimestamp: timestamp,
  onSnapshot: (q, opcoes, evento) => {
    assinantes.add(evento)
    return () => assinantes.delete(evento)
  },
  estadoLocal: () => impressora,
  consultarOrigem: async d => falha === 'alterado' ? 'alterado' : d.origem,
  imprimirComprovante: async (texto, verificar) => {
    if (falha === 'conexao') throw new Error('Sem Bluetooth')
    await verificar()
    maximo = Math.max(maximo, ++enviando)
    saidas.push(texto)
    await esperar(5)
    enviando--
    if (falha === 'envio') throw new Error('Sem resposta')
  }
}

registerHooks({
  resolve(nome, contexto, proximo) {
    if (contexto.parentURL?.endsWith('/filaImpressao.js')) {
      const codigo = 'export const { ' + Object.keys(globalThis.simulacao).join(',') +
        ' } = globalThis.simulacao'
      return { url: 'data:text/javascript,' + encodeURIComponent(codigo), shortCircuit: true }
    }
    return proximo(nome, contexto)
  }
})

const servico = await import('../src/services/filaImpressao.js')
const fonte = origem => ({ tipo: 'cozinha', origem, lancamento: '' })
const ref = async id => servico.referenciaImpressao(fonte(id), id)
const a = await ref('A')
const b = await ref('B')
const obter = r => banco.get(r.id)
const solicitar = (r, id, anterior) => servico.solicitar(r, fonte(id), anterior)
let erros = 0

async function consumir(lista, quantidade = 1) {
  const paradas = Array.from({ length: quantidade }, () =>
    servico.consumirFila(() => true, () => erros++))
  try {
    const docs = lista.map(r => documento(r))
    for (const evento of assinantes) evento({ docs: docs.slice(), metadata: {} })
    await esperar(100)
    await transacoes
  } finally {
    paradas.forEach(parar => parar())
  }
}

await assert.rejects(solicitar(a, 'A'))
await servico.configurarCentral('ativar')
const central = obter(servico.configuracao)
assert.equal(servico.disponivel({ ...central, atualizado: timestamp(91000) }), false)
await assert.rejects(servico.configurarCentral('ativar'))
const duplas = await Promise.allSettled([solicitar(a, 'A'), solicitar(a, 'A')])
assert.equal(duplas.filter(d => d.status === 'fulfilled').length, 1)
assert.deepEqual(Object.keys(obter(a)).sort(), [
  'atualizado', 'criado', 'dispositivo', 'estado', 'lancamento', 'origem',
  'reserva', 'tentativa', 'tipo', 'uid'
])
const original = servico.dispositivo()
armazenamento.delete('belem_dispositivo')
await consumir([a])
assert.equal(obter(a).estado, 'pendente')
armazenamento.set('belem_dispositivo', original)
await consumir([a], 2)
assert.deepEqual(saidas, ['A'])
assert.equal(obter(a).estado, 'enviado')
await assert.rejects(solicitar(a, 'A'))
await solicitar(a, 'A', obter(a))
await esperar(3)
await solicitar(b, 'B')
await consumir([b, a])
assert.deepEqual(saidas, ['A', 'A', 'B'])
assert.equal(maximo, 1)
for (const tipo of ['alterado', 'conexao', 'envio', 'confirmacao']) {
  falha = tipo
  await solicitar(a, 'A', obter(a))
  await consumir([a])
  assert.equal(obter(a).estado, tipo === 'confirmacao' ? 'processando' :
    tipo === 'envio' ? 'incerto' : 'erro')
}
assert.equal(erros, 1)
falha = ''
obter(a).atualizado = timestamp(121000)
await consumir([a])
assert.equal(obter(a).estado, 'incerto')
assert.deepEqual(saidas, ['A', 'A', 'B', 'A', 'A'])
await solicitar(b, 'B', obter(b))
obter(b).atualizado = timestamp(301000)
await consumir([b])
assert.equal(obter(b).estado, 'erro')
impressora = 'Desconectada'
await servico.configurarCentral('sinal')
await assert.rejects(solicitar(a, 'A', obter(a)))
await servico.configurarCentral('desativar')
assert.equal(obter(servico.configuracao).ativa, false)
console.log('Fila simulada OK.', gravacoes, 'gravações em memória.')
