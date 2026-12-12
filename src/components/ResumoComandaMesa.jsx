import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'
import { observarComanda } from '../services/comandas'
import formatCurrency from '../utils/formatCurrency'

function ResumoComandaMesa({
  mesa,
  bloqueado,
  processando,
  onCancelar
}) {
  const [comanda, setComanda] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    return observarComanda(
      mesa.comandaId,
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
  }, [mesa.comandaId])

  const comandaValida =
    comanda?.status === 'aberta' &&
    comanda?.mesaId === mesa.id

  const comandaVazia =
    comandaValida &&
    comanda.totalCentavos === 0 &&
    (comanda.totalItens || 0) === 0

  if (carregando) {
    return <p>Carregando consumo...</p>
  }

  if (erro || !comandaValida) {
    return (
      <p className="mesa-consumo-erro">
        {erro || 'Comanda indisponível.'}
      </p>
    )
  }

  return (
    <>
      <div className="mesa-consumo">
        <span>Consumo registrado</span>

        <strong>
          {formatCurrency(comanda.totalCentavos)}
        </strong>

        <span>
          {comanda.totalItens || 0} item(ns)
        </span>
      </div>

      {!bloqueado && (
        <Link
          className="mesa-acao mesa-acessar"
          to={`/pdv?comanda=${mesa.comandaId}`}
        >
          Acessar comanda
        </Link>
      )}

      {comandaVazia && (
        <button
          className="mesa-acao mesa-cancelar"
          onClick={() => onCancelar(mesa)}
          disabled={bloqueado}
        >
          <X size={16} />

          {processando
            ? 'Cancelando...'
            : 'Cancelar comanda'}
        </button>
      )}
    </>
  )
}

export default ResumoComandaMesa