import { useSyncExternalStore } from 'react'

const chaveTema = 'belem_tema'

const ouvintes = new Set()

function carregarTema() {
  try {
    return localStorage.getItem(chaveTema) === 'light'
      ? 'light'
      : 'dark'
  } catch {
    return 'dark'
  }
}

let temaAtual = carregarTema()

function aplicarTema() {
  document.documentElement.dataset.theme = temaAtual
}

aplicarTema()

function obterTema() {
  return temaAtual
}

function inscrever(ouvinte) {
  ouvintes.add(ouvinte)

  return () => {
    ouvintes.delete(ouvinte)
  }
}

function definirTema(novoTema) {
  if (!['light', 'dark'].includes(novoTema)) return

  temaAtual = novoTema

  aplicarTema()

  try {
    localStorage.setItem(chaveTema, novoTema)
  } catch {
    void 0
  }

  ouvintes.forEach((ouvinte) => ouvinte())
}

function alternarTema() {
  definirTema(
    temaAtual === 'dark' ? 'light' : 'dark'
  )
}

function useTema() {
  const tema = useSyncExternalStore(
    inscrever,
    obterTema
  )

  return {
    tema,
    definirTema,
    alternarTema
  }
}

export default useTema