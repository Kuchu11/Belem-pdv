import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

const dados = new Map()
const auth = { currentUser: { uid: 'loja' } }
const doc = (...partes) => partes.filter(Boolean).join('/')
const grava = (caminho, valor) => dados.set(caminho, valor)
const tempo = { toMillis: () => 12345 }
let fila = Promise.resolve()
let receber
const leituras = []
function runTransaction(db, executar) {
  const uid = auth.currentUser.uid
  const tarefa = fila.then(async () => {
    const alteracoes = new Map()
    const resultado = await executar({
      get: async caminho => {
        leituras.push([uid, caminho])
        assert.equal(alteracoes.size, 0)
        return { exists: () => dados.has(caminho), data: () => dados.get(caminho) }
      },
      update: (ref, campos) => {
        const valor = { ...dados.get(ref), ...campos }
        if (campos.entregasPendentes) {
          valor.entregasPendentes = dados.get(ref).entregasPendentes + campos.entregasPendentes.delta
          assert.ok(valor.entregasPendentes >= 0)
        }
        alteracoes.set(ref, valor)
      },
      set: (ref, campos) => alteracoes.set(ref, campos)
    })
    alteracoes.forEach((valor, caminho) => grava(caminho, valor))
    return resultado
  })
  fila = tarefa.catch(() => {})
  return tarefa
}

globalThis.simulacao = {
  auth, db: null, doc, collection: doc, runTransaction,
  where: (...args) => args, query: (...args) => args, getDocsFromServer: () => {},
  increment: delta => ({ delta }),
  serverTimestamp: () => tempo,
  onSnapshot: (consulta, opcoes, evento) => {
    assert.deepEqual(consulta, ['entregasDisponiveis', ['disponivel', '==', true]])
    receber = evento
  }
}
registerHooks({
  resolve(nome, contexto, proximo) {
    if (nome === './confirmacao') {
      return { url: 'data:text/javascript,export function exigirConfirmacao(){throw Error("Inesperado")}', shortCircuit: true }
    }
    if (['./firebase', 'firebase/firestore'].includes(nome)) {
      const codigo = 'export const {' + Object.keys(globalThis.simulacao).join(',') +
        '} = globalThis.simulacao'
      return { url: 'data:text/javascript,' + encodeURIComponent(codigo), shortCircuit: true }
    }
    return proximo(nome.startsWith('./') && !nome.endsWith('.js') ? nome + '.js' : nome, contexto)
  }
})

const ofertas = await import('../src/services/entregasDisponiveis.js')
const { avancarSituacaoPedido } = await import('../src/services/situacaoPedidos.js')
const { vincularEntregador } = await import('../src/services/entregadores.js')
const { cancelarPedido } = await import('../src/services/cancelamentoPedidos.js')
const { atualizarEntrega } = await import('../src/services/operacoesEntregas.js')
const id = 'a'.repeat(20)
const privado = 'pedidos/' + id
const publico = 'entregasDisponiveis/' + id
const base = {
  tipo: 'entrega', status: 'em_preparacao', statusPagamento: 'pago',
  totalCentavos: 1000, clienteNome: 'Ficticio', clienteTelefone: '00000000000',
  regiaoId: 'r', regiaoNome: 'Norte', criadoEm: tempo,
  endereco: { bairro: 'Centro', rua: 'Privada', localizacao: 'Privada' }
}
grava('usuarios/loja', { ativo: true, perfil: 'atendente' })
for (const nome of ['um', 'dois', 'inativo']) {
  grava('usuarios/' + nome, { ativo: nome !== 'inativo', perfil: 'entregador', entregasPendentes: 0, nome })
}
grava('taxasEntrega/r', { bairros: ['Centro'] })
grava(privado, base)
await avancarSituacaoPedido(id, 'em_preparacao')
const resumo = { disponivel: true, bairro: 'Centro', regiao: 'Norte', prontaEm: tempo }
assert.deepEqual(dados.get(publico), resumo)
let lista
ofertas.observarDisponiveis(valor => { lista = valor })
receber({ metadata: { fromCache: true } })
assert.equal(lista, null)
receber({ metadata: {}, docs: [{ id, data: () => ({ ...resumo, clienteNome: 'teste' }) }] })
assert.deepEqual(lista, [{ id, bairro: 'Centro', regiao: 'Norte', prontaEm: tempo }])
await assert.rejects(ofertas.aceitarEntrega(id))
auth.currentUser.uid = 'inativo'
await assert.rejects(ofertas.aceitarEntrega(id))
const respostas = await Promise.allSettled(['um', 'dois'].map(uid => {
  auth.currentUser.uid = uid
  return ofertas.aceitarEntrega(id)
}))
assert.equal(respostas.filter(r => r.status === 'fulfilled').length, 1)
assert.equal(leituras.some(([uid, ref]) => uid !== 'loja' && ref === privado), false)
assert.equal(dados.get(privado).entregadorId, 'um')
assert.equal(dados.get(privado).status, 'pronto')
assert.deepEqual(dados.get(publico), { disponivel: false })
auth.currentUser.uid = 'loja'
await assert.rejects(vincularEntregador(id, 'dois'))
await vincularEntregador(id, 'dois', 'um')
auth.currentUser.uid = 'um'
await assert.rejects(atualizarEntrega(id, 'iniciar'))
auth.currentUser.uid = 'dois'
await atualizarEntrega(id, 'iniciar')
await atualizarEntrega(id, 'concluir', { totalEsperado: 1000, pagamentoEsperado: 'pago' })
assert.equal(dados.get(privado).status, 'concluido')

auth.currentUser.uid = 'loja'
for (const letra of ['b', 'c']) {
  const antigo = letra.repeat(20)
  const pedido = { ...base, id: antigo, status: 'pronto', statusPagamento: 'pendente',
    momentoPagamento: 'recebimento', endereco: { bairro: 'Dado livre' } }
  grava('pedidos/' + antigo, pedido)
  await ofertas.sincronizarEntregasExistentes([pedido])
  const ref = 'entregasDisponiveis/' + antigo
  assert.deepEqual(dados.get(ref), { ...resumo, bairro: '' })
  if (letra === 'b') await cancelarPedido(antigo, 'pronto', 'pendente', 'Teste local')
  else await vincularEntregador(antigo, 'um')
  await ofertas.sincronizarEntregasExistentes([pedido])
  assert.deepEqual(dados.get(ref), { disponivel: false })
}
auth.currentUser.uid = 'um'
const cobrar = 'c'.repeat(20)
await atualizarEntrega(cobrar, 'iniciar')
const recebimento = { totalEsperado: 1000, pagamentoEsperado: 'pendente' }
await assert.rejects(atualizarEntrega(cobrar, 'concluir', {
  ...recebimento, valores: { pix: '5' }
}))
await atualizarEntrega(cobrar, 'concluir', {
  ...recebimento, valores: { pix: '10' }
})
assert.equal(dados.get('pedidos/' + cobrar).statusPagamento, 'pago')
assert.equal(dados.get('pedidos/' + cobrar).pagoPor, 'um')
assert.equal(dados.get('pedidos/' + cobrar).status, 'concluido')
for (const alteracao of [
  { tipo: 'retirada', status: 'pronto' }, { status: 'cancelado' },
  { status: 'pronto', entregadorId: 'um' }, { status: 'em_preparacao' }
]) {
  const excluido = 'x'.repeat(20)
  const pedido = { ...base, ...alteracao, id: excluido }
  grava('pedidos/' + excluido, pedido)
  await ofertas.sincronizarEntregasExistentes([pedido])
  assert.equal(dados.has('entregasDisponiveis/' + excluido), false)
}
console.log('Entregas em memoria OK')
