import { useRef, useState } from 'react'
import {
  Printer,
  X,
  AlertCircle,
  CheckCircle2
} from 'lucide-react'
import {
  imprimirComprovante
} from '../services/comprovantes'
import {
  bluetoothDisponivel
} from '../services/impressora'
import './ModalComprovante.css'

function ModalComprovante({
  titulo = 'Comprovante',
  texto,
  onFechar
}) {
  const imprimindoRef = useRef(false)

  const [imprimindo, setImprimindo] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')

  const disponivel = bluetoothDisponivel()

  async function imprimir() {
    if (imprimindoRef.current || !disponivel) return

    imprimindoRef.current = true

    setImprimindo(true)
    setErro('')
    setMensagem('')

    try {
      await imprimirComprovante(texto)

      setMensagem(
        'Dados enviados. Confira a impressao no papel.'
      )
    } catch (error) {
      setErro(
        error.message ||
        'Nao foi possivel enviar o comprovante.'
      )
    } finally {
      imprimindoRef.current = false
      setImprimindo(false)
    }
  }

  function fechar() {
    if (!imprimindoRef.current) {
      onFechar()
    }
  }

  return (
    <div className="comprovante-overlay">
      <section
        className="comprovante-modal"
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
      >
        <header className="comprovante-header">
          <div>
            <Printer size={23} />
            <h2>{titulo}</h2>
          </div>

          <button
            type="button"
            className="comprovante-fechar-icone"
            onClick={fechar}
            disabled={imprimindo}
            aria-label="Fechar comprovante"
          >
            <X size={24} />
          </button>
        </header>

        <div className="comprovante-preview">
          <pre className="comprovante-papel">
            {texto}
          </pre>
        </div>

        {!disponivel && (
          <p className="comprovante-aviso">
            Pre-visualizacao disponivel.
            A impressao Bluetooth sera realizada
            pelo aplicativo Android.
          </p>
        )}

        {erro && (
          <div
            className="comprovante-erro"
            role="alert"
          >
            <AlertCircle size={19} />
            <span>{erro}</span>
          </div>
        )}

        {mensagem && (
          <div
            className="comprovante-sucesso"
            role="status"
          >
            <CheckCircle2 size={19} />
            <span>{mensagem}</span>
          </div>
        )}

        <footer className="comprovante-acoes">
          <button
            type="button"
            className="comprovante-imprimir"
            onClick={imprimir}
            disabled={imprimindo || !disponivel}
          >
            <Printer size={21} />

            {imprimindo
              ? 'Enviando...'
              : 'IMPRIMIR'}
          </button>

          <button
            type="button"
            className="comprovante-fechar"
            onClick={fechar}
            disabled={imprimindo}
          >
            <X size={21} />
            FECHAR
          </button>
        </footer>
      </section>
    </div>
  )
}

export default ModalComprovante