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

  const [previa, setPrevia] = useState(null)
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
        !resultado?.texto?.trim()
      ) {
        throw new Error('Comprovante indisponível.')
      }

      setPrevia(resultado)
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

      {previa && (
        <ModalComprovante
          titulo={titulo}
          texto={previa.texto}
          fonte={previa.fonte}
          onFechar={() => setPrevia(null)}
        />
      )}
    </div>
  )
}

export default ImprimirComprovante
