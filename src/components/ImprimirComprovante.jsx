import { useState, useRef } from 'react'
import { Printer } from 'lucide-react'
import ModalComprovante from './ModalComprovante'
import './ImprimirComprovante.css'

function ImprimirComprovante({
  titulo = 'Comprovante',
  rotulo = 'Imprimir comprovante',
  gerar,
  bloqueado = false
}) {
  const processandoRef = useRef(false)

  const [texto, setTexto] = useState(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')

  async function visualizar() {
    if (processandoRef.current || bloqueado) return

    processandoRef.current = true

    setCarregando(true)
    setErro('')

    try {
      const resultado = await gerar()

      if (
        typeof resultado !== 'string' ||
        !resultado.trim()
      ) {
        throw new Error('Comprovante indisponível.')
      }

      setTexto(resultado)
    } catch (error) {
      setErro(
        error.message ||
        'Não foi possível gerar o comprovante.'
      )
    } finally {
      processandoRef.current = false
      setCarregando(false)
    }
  }

  return (
    <div className="imprimir-comprovante">
      <button
        type="button"
        className="imprimir-comprovante-botao"
        onClick={visualizar}
        disabled={carregando || bloqueado}
      >
        <Printer size={19} />

        {carregando ? 'Preparando...' : rotulo}
      </button>

      {erro && (
        <p
          className="imprimir-comprovante-erro"
          role="alert"
        >
          {erro}
        </p>
      )}

      {texto !== null && (
        <ModalComprovante
          titulo={titulo}
          texto={texto}
          onFechar={() => setTexto(null)}
        />
      )}
    </div>
  )
}

export default ImprimirComprovante