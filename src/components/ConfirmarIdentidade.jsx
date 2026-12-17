import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ShieldCheck } from 'lucide-react'
import {
  bloquearIdentidade, cancelarConfirmacao, obterConfirmacao,
  observarConfirmacao, validarSenha
} from '../services/confirmacao'
import './ConfirmarIdentidade.css'

function Dialogo({ solicitacao }) {
  const dialogo = useRef(null)
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    const elemento = dialogo.current
    elemento.showModal()
    return () => elemento.close()
  }, [])

  async function confirmar(evento) {
    evento.preventDefault()
    if (enviando) return
    const campo = evento.currentTarget.elements.senha
    setEnviando(true)
    setErro('')
    try {
      const resultado = validarSenha(solicitacao, campo.value)
      campo.value = ''
      await resultado
    } catch (falha) {
      const mensagens = {
        'auth/too-many-requests': 'Muitas tentativas. Aguarde antes de tentar novamente.',
        'auth/network-request-failed': 'Confira a conexão e tente novamente.'
      }
      setErro(mensagens[falha.code] || 'Não foi possível confirmar sua identidade. Confira a senha.')
      campo.focus()
    } finally {
      setEnviando(false)
    }
  }

  return (
    <dialog className="confirmar-identidade" ref={dialogo}
      aria-labelledby="titulo-identidade" onCancel={cancelarConfirmacao}>
      <form onSubmit={confirmar} autoComplete="off">
        <h2 id="titulo-identidade"><ShieldCheck aria-hidden="true" /> Confirmar identidade</h2>
        <p>{solicitacao.acao}</p>
        <label htmlFor="senha-identidade">Senha da sua conta</label>
        <input id="senha-identidade" name="senha" type="password" required
          autoComplete="off" readOnly={enviando} />
        {solicitacao.grupo && <p>Confirmação válida por até cinco minutos nesta área.</p>}
        {erro && <p role="alert">{erro}</p>}
        <div>
          <button type="button" onClick={cancelarConfirmacao}>Cancelar</button>
          <button type="submit" disabled={enviando}>
            {enviando ? 'Verificando…' : 'Confirmar'}
          </button>
        </div>
      </form>
    </dialog>
  )
}

export default function ConfirmarIdentidade() {
  const solicitacao = useSyncExternalStore(observarConfirmacao, obterConfirmacao)
  useEffect(() => {
    function aoOcultar() {
      if (document.hidden) bloquearIdentidade()
    }
    document.addEventListener('visibilitychange', aoOcultar)
    window.addEventListener('pagehide', bloquearIdentidade)
    window.addEventListener('hashchange', cancelarConfirmacao)
    return () => {
      document.removeEventListener('visibilitychange', aoOcultar)
      window.removeEventListener('pagehide', bloquearIdentidade)
      window.removeEventListener('hashchange', cancelarConfirmacao)
      bloquearIdentidade()
    }
  }, [])
  return solicitacao && <Dialogo solicitacao={solicitacao} />
}
