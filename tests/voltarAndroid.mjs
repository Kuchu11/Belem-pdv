import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'

const acoes = []
const elementos = new Map()
const local = { pathname: '/clientes', search: '' }
let aceitar = false
let limpar
globalThis.window = Object.assign(new EventTarget(), {
  history: { state: { idx: 1 } },
  confirm: () => aceitar
})
globalThis.document = Object.assign(new EventTarget(), {
  querySelector: seletor => elementos.get(seletor),
  contains: () => true
})
globalThis.simulacao = {
  useLocation: () => local,
  useNavigate: () => destino => acoes.push(destino),
  useEffect: efeito => { limpar = efeito() },
  Capacitor: { getPlatform: () => 'android' },
  registerPlugin: () => ({ sair: () => acoes.push('sair') })
}
const hooks = registerHooks({
  resolve(nome, contexto, proximo) {
    if (!['react', 'react-router-dom', '@capacitor/core'].includes(nome)) return proximo(nome, contexto)
    return {
      shortCircuit: true,
      url: 'data:text/javascript,export const {useLocation,useNavigate,useEffect,Capacitor,registerPlugin}=globalThis.simulacao'
    }
  }
})
const { default: instalar } = await import('../src/hooks/useVoltarAndroid.js')
hooks.deregister()
const voltar = () => window.dispatchEvent(new Event('belemVoltar'))
instalar('/pdv')
voltar()
assert.deepEqual(acoes, [-1])
const dialogo = {
  matches: seletor => seletor === 'dialog',
  querySelector: () => null,
  dispatchEvent: evento => acoes.push(evento.type)
}
elementos.set('dialog[open]', dialogo)
voltar()
elementos.clear()
elementos.set('[aria-busy="true"]', {})
voltar()
elementos.clear()
elementos.set('[data-pedido="true"]', {})
voltar()
assert.deepEqual(acoes, [-1, 'cancel'])
aceitar = true
voltar()
elementos.clear()
aceitar = false
document.closest = () => null
document.dispatchEvent(new Event('input'))
voltar()
assert.deepEqual(acoes, [-1, 'cancel', -1])
limpar()
window.history.state.idx = 0
instalar('/pdv')
voltar()
assert.equal(acoes.at(-1), '/pdv')
limpar()
for (const inicio of ['/pdv', '/administracao', '/entregas']) {
  local.pathname = inicio
  instalar(inicio)
  aceitar = false
  const antes = acoes.length
  voltar()
  assert.equal(acoes.length, antes)
  aceitar = true
  voltar()
  limpar()
  voltar()
  assert.equal(acoes.length, antes + 1)
  assert.equal(acoes.at(-1), 'sair')
}
console.log('Retorno Android simulado OK')
