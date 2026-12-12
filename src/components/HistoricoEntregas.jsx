import { useEffect, useState } from 'react'
import {
  History,
  CheckCircle2,
  Clock,
  RefreshCw,
  Wallet
} from 'lucide-react'
import { observarHistoricoEntregas } from '../services/consultaEntregas'
import formatCurrency from '../utils/formatCurrency'
import './HistoricoEntregas.css'

function formatarData(valor) {
  if (!valor?.toDate) return 'Data indisponível'

  return valor.toDate().toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Fortaleza'
  })
}

function HistoricoEntregas({ entregadorId }) {
  const [entregas, setEntregas] = useState([])
  const [quantidade, setQuantidade] = useState(30)
  const [possuiMais, setPossuiMais] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [sincronizado, setSincronizado] = useState(false)
  const [erro, setErro] = useState('')
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    if (!entregadorId) return

    return observarHistoricoEntregas(
      entregadorId,
      quantidade,
      (dados, atualizado, mais) => {
        setEntregas(dados)
        setSincronizado(atualizado)
        setPossuiMais(mais)
        setCarregando(false)
        setErro('')
      },
      (error) => {
        console.error(error)
        setEntregas([])
        setSincronizado(false)
        setPossuiMais(false)
        setCarregando(false)

        setErro(
          error.code === 'failed-precondition'
            ? 'Confira se o índice do histórico está habilitado no Firebase.'
            : 'Não foi possível carregar o histórico.'
        )
      }
    )
  }, [entregadorId, quantidade, tentativa])

  function tentarNovamente() {
    setErro('')
    setCarregando(true)
    setTentativa((anterior) => anterior + 1)
  }

  function carregarMais() {
    setCarregando(true)
    setQuantidade((anterior) => anterior + 30)
  }

  if (!entregadorId) {
    return (
      <p className="minhas-entregas-erro">
        Não foi possível identificar sua conta.
      </p>
    )
  }

  return (
    <section className="entregas-secao">
      <div className="entregas-secao-heading">
        <History size={24} />
        <h3>Histórico de entregas</h3>
      </div>

      {erro ? (
        <div className="minhas-entregas-erro" role="alert">
          <p>{erro}</p>

          <button type="button" onClick={tentarNovamente}>
            <RefreshCw size={18} />
            Tentar novamente
          </button>
        </div>
      ) : carregando || !sincronizado ? (
        <div className="entregas-vazio">
          <Clock size={42} />
          <h3>Consultando histórico...</h3>
        </div>
      ) : entregas.length === 0 ? (
        <div className="entregas-vazio">
          <History size={46} />
          <h3>Nenhuma entrega concluída</h3>
          <p>Suas entregas finalizadas aparecerão aqui.</p>
        </div>
      ) : (
        <>
          <div className="historico-entregas-resumo">
            <CheckCircle2 size={26} />

            <div>
              <strong>{entregas.length}</strong>
              <span>Entregas concluídas carregadas</span>
            </div>
          </div>

          <div className="historico-entregas-lista">
            {entregas.map((pedido) => (
              <article
                className="historico-entrega-card"
                key={pedido.id}
              >
                <header>
                  <div>
                    <h3>#{pedido.id.slice(-6).toUpperCase()}</h3>
                    <p>{formatarData(pedido.statusAlteradoEm)}</p>
                  </div>

                  <strong>
                    {formatCurrency(pedido.totalCentavos)}
                  </strong>
                </header>

                <p>{pedido.regiaoNome || 'Entrega'}</p>

                <div className="historico-entrega-status">
                  <CheckCircle2 size={17} />
                  Entrega concluída
                </div>

                <div className="historico-entrega-pagamento">
                  <Wallet size={18} />

                  {pedido.statusPagamento === 'pago'
                    ? 'Pagamento registrado'
                    : 'Confira a situação do pagamento'}
                </div>

                {pedido.pagoPor === entregadorId &&
                  pedido.pagamento && (
                    <div className="historico-entrega-recebido">
                      <span>Pagamento registrado por você</span>

                      <strong>
                        {formatCurrency(pedido.totalCentavos)}
                      </strong>
                    </div>
                  )}
              </article>
            ))}
          </div>

          {possuiMais && (
            <button
              type="button"
              className="historico-entregas-mais"
              onClick={carregarMais}
              disabled={carregando}
            >
              Carregar mais entregas
            </button>
          )}
        </>
      )}
    </section>
  )
}

export default HistoricoEntregas