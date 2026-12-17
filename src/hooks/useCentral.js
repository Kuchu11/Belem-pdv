import { useEffect, useSyncExternalStore } from 'react'
import { onSnapshot } from 'firebase/firestore'
import { bluetoothDisponivel, estadoLocal, observarImpressora } from '../services/impressora'
import {
  configuracao, configurarCentral, consumirFila, disponivel, dispositivo
} from '../services/filaImpressao'

const ouvintes = new Set()
const inicial = { mensagem: 'Verificando central', online: false }
let estado = inicial

function publicar(valor) {
  estado = valor
  ouvintes.forEach(fn => fn())
}

function observar(fn) {
  ouvintes.add(fn)
  return () => ouvintes.delete(fn)
}

export function useCentral() {
  return useSyncExternalStore(observar, () => estado)
}

export function useGerenciarCentral(usuario) {
  const uid = usuario?.perfil === 'entregador' ? null : usuario?.uid
  useEffect(() => {
    if (!uid) return
    let central
    let timer
    let expira
    let parar
    let aberto = true
    let falha = false
    let sincronizando = false
    let repetir = false
    let confirmado = false
    const local = () => bluetoothDisponivel() && central?.ativa && central.uid === uid &&
      central.dispositivo === dispositivo()
    const podeEnviar = () => aberto && confirmado && local() && disponivel(central)

    function atualizar() {
      clearTimeout(expira)
      const aqui = Boolean(local())
      const online = confirmado && disponivel(central) && !falha &&
        (!aqui || (!document.hidden && estadoLocal() === 'Conectada'))
      publicar({
        aqui, online, dispositivo: central?.ativa ? central.dispositivo : null,
        mensagem: falha ? 'Falha na central' : online ? 'Central disponível' : 'Central indisponível'
      })
      if (online) {
        expira = setTimeout(atualizar, Math.max(1, central.atualizado.toMillis() + 90000 - Date.now()))
      }
      if (online && aqui && !document.hidden && estadoLocal() === 'Conectada') {
        parar ??= consumirFila(podeEnviar, () => {
          if (!aberto) return
          falha = true
          atualizar()
        })
      } else {
        parar?.()
        parar = null
      }
    }

    async function sinalizar() {
      if (!aberto || !local()) return
      if (sincronizando) {
        repetir = true
        return
      }
      sincronizando = true
      try {
        await configurarCentral('sinal')
        falha = false
      } catch {
        falha = true
      } finally {
        sincronizando = false
        if (aberto) {
          atualizar()
          if (repetir) {
            repetir = false
            sinalizar()
          }
        }
      }
    }

    function mudanca() {
      if (!local()) return
      atualizar()
      sinalizar()
    }

    const remover = observarImpressora(mudanca)
    document.addEventListener('visibilitychange', mudanca)
    const cancelar = onSnapshot(configuracao, { includeMetadataChanges: true }, snap => {
      if (snap.metadata.hasPendingWrites) return
      confirmado = !snap.metadata.fromCache
      if (confirmado) central = snap.data()
      atualizar()
      if (local() && !timer) {
        timer = setInterval(() => {
          if (!document.hidden && (estadoLocal() === 'Conectada' || central.online)) sinalizar()
        }, 40000)
        if (confirmado && (central.online !== (estadoLocal() === 'Conectada') ||
          (central.online && !disponivel(central)))) sinalizar()
      } else if (!local()) {
        clearInterval(timer)
        timer = null
      }
    }, () => {
      confirmado = false
      falha = true
      atualizar()
    })
    return () => {
      aberto = false
      clearInterval(timer)
      clearTimeout(expira)
      parar?.()
      cancelar()
      remover()
      document.removeEventListener('visibilitychange', mudanca)
      publicar(inicial)
    }
  }, [uid])
}
