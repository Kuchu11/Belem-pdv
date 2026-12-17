import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Capacitor, registerPlugin } from '@capacitor/core'

const navegacao = registerPlugin('Navegacao')

export default function useVoltarAndroid(inicio) {
  const local = useLocation()
  const navegar = useNavigate()

  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return

    const alterados = new Set()
    function marcar({ target }) {
      if (target.type !== 'search' && !target.closest('.confirmar-identidade')) alterados.add(target)
    }

    function descartar(area) {
      return (area.dataset?.alterado !== 'true' && !area.querySelector('[data-alterado="true"]') &&
        ![...alterados].some(campo => area.contains(campo))) ||
        window.confirm('Descartar as alterações não salvas e voltar?')
    }

    function voltar() {
      const modal = document.querySelector('dialog.confirmar-identidade[open]') ||
        document.querySelector('[aria-modal="true"]') ||
        document.querySelector('dialog[open]')
      if (modal) {
        if (modal.matches('[aria-busy="true"]')) return
        if (modal.matches('dialog')) {
          if (modal.matches('.confirmar-identidade') || descartar(modal)) {
            modal.dispatchEvent(new Event('cancel', { cancelable: true }))
          }
        } else {
          modal.querySelector('[aria-label="Fechar comprovante"]')?.click()
        }
        return
      }

      const menu = document.querySelector('.header-user-menu[open]')
      if (menu) {
        menu.open = false
        return
      }
      if (document.querySelector('[aria-busy="true"]')) return
      const carrinho = document.querySelector('.pdv-carrinho-overlay')
      if (carrinho) return carrinho.click()

      const fechar = document.querySelector(
        '[aria-label="Fechar pagamento"], [aria-label="Fechar formulário"], [aria-label="Fechar configuração"], ' +
        '.cancelamento-voltar, .acoes-entrega-voltar, [data-voltar=""]'
      ) || document.querySelector('[data-voltar="cliente"]')
      const area = fechar?.closest('form, .categorias-form-container, .receber-pagamento') ?? document
      if (fechar?.disabled || !descartar(area)) return
      if (fechar) {
        for (const campo of alterados) if (area.contains(campo)) alterados.delete(campo)
        fechar.click()
        return
      }
      if (document.querySelector('[data-pedido="true"]') &&
          !window.confirm('Sair do PDV e descartar os itens do pedido em andamento?')) return

      if (local.pathname === inicio && !local.search) {
        if (window.confirm('Sair do aplicativo e manter a sessão?')) navegacao.sair()
      } else if (window.history.state?.idx > 0) {
        navegar(-1)
      } else {
        navegar(inicio, { replace: true })
      }
    }

    document.addEventListener('input', marcar)
    window.addEventListener('belemVoltar', voltar)
    return () => {
      document.removeEventListener('input', marcar)
      window.removeEventListener('belemVoltar', voltar)
    }
  }, [inicio, local, navegar])
}
