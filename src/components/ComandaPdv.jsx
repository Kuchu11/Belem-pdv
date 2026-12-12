import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ClipboardList } from 'lucide-react'
import { observarComanda } from '../services/comandas'

function ComandaPdv({ comandaId, children }) {
  const [comanda, setComanda] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    return observarComanda(
      comandaId,
      (dados) => {
        setComanda(dados)
        setCarregando(false)
        setErro('')
      },
      () => {
        setErro('Não foi possível carregar a comanda.')
        setCarregando(false)
      }
    )
  }, [comandaId])

  if (carregando) {
    return (
      <div className="pdv-comanda-estado">
        Carregando comanda...
      </div>
    )
  }

  if (erro || !comanda || comanda.status !== 'aberta') {
    return (
      <div className="pdv-comanda-estado">
        <ClipboardList size={48} />

        <h2>Comanda indisponível</h2>

        <p>
          {erro || 'Esta comanda não está mais aberta.'}
        </p>

        <Link className="pdv-primary" to="/mesas">
          <ArrowLeft size={20} />
          Voltar às mesas
        </Link>
      </div>
    )
  }

  return children(comanda)
}

export default ComandaPdv