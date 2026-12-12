import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ClipboardList,
  Wallet
} from 'lucide-react'
import { observarComanda } from '../services/comandas'
import formatCurrency from '../utils/formatCurrency'
import ConsumoComanda from './ConsumoComanda'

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

  if (
    erro ||
    !comanda ||
    !['aberta', 'aguardando_pagamento'].includes(
      comanda.status
    )
  ) {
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

  if (comanda.status === 'aguardando_pagamento') {
    return (
      <main className="pdv-conferencia">
        <header className="pdv-comanda-banner">
          <Link
            to="/mesas"
            className="pdv-icon-button"
            aria-label="Voltar às mesas"
          >
            <ArrowLeft size={22} />
          </Link>

          <div>
            <h2>
              Mesa {String(comanda.mesaNumero).padStart(2, '0')}
            </h2>

            <p>Aguardando pagamento</p>
          </div>
        </header>

        <section className="pdv-conta-resumo">
          <Wallet size={36} />

          <span>Valor total da conta</span>

          <strong>
            {formatCurrency(comanda.totalCentavos)}
          </strong>

          <p>{comanda.totalItens || 0} item(ns) registrados</p>
        </section>

        <ConsumoComanda comandaId={comanda.id} />

        <div className="pdv-conta-aviso">
          O atendimento está temporariamente encerrado.
          Para adicionar novos produtos, reabra a comanda
          pela tela de mesas.
        </div>

        <Link className="pdv-primary" to="/mesas">
          <ArrowLeft size={20} />
          Voltar às mesas
        </Link>
      </main>
    )
  }

  return children(comanda)
}

export default ComandaPdv