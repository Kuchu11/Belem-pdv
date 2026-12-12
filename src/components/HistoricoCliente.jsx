import { useRef, useState } from 'react'
import {
  History,
  ChevronDown,
  RefreshCw
} from 'lucide-react'
import { consultarHistoricoCliente } from '../services/historicoClientes'
import formatCurrency from '../utils/formatCurrency'
import './HistoricoCliente.css'

const tiposPedido = {
  local: 'No local',
  retirada: 'Retirada',
  entrega: 'Entrega'
}

const situacoesPedido = {
  recebido: 'Recebido',
  em_preparacao: 'Em preparação',
  pronto: 'Pronto',
  em_entrega: 'Em entrega',
  concluido: 'Concluído',
  cancelado: 'Cancelado'
}

const situacoesPagamento = {
  pago: 'Pago',
  pendente: 'Pagamento pendente',
  estornado: 'Estornado',
  cancelado: 'Pagamento cancelado'
}

function formatarData(valor) {
  if (!valor?.toDate) return 'Data indisponível'

  return valor.toDate().toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'America/Fortaleza'
  })
}

function HistoricoCliente({ telefone }) {
  const consultandoRef = useRef(false)

  const [aberto, setAberto] = useState(false)
  const [pedidos, setPedidos] = useState([])
  const [cursor, setCursor] = useState(null)
  const [possuiMais, setPossuiMais] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')

  async function carregarHistorico(reiniciar = false) {
    if (consultandoRef.current) return

    consultandoRef.current = true
    setCarregando(true)
    setErro('')

    try {
      const resultado = await consultarHistoricoCliente(
        telefone,
        reiniciar ? null : cursor
      )

      setPedidos((anteriores) => {
        if (reiniciar) return resultado.pedidos

        const existentes = new Set(
          anteriores.map((pedido) => pedido.id)
        )

        return [
          ...anteriores,
          ...resultado.pedidos.filter(
            (pedido) => !existentes.has(pedido.id)
          )
        ]
      })

      setCursor(resultado.cursor)
      setPossuiMais(resultado.possuiMais)
    } catch (error) {
      console.error(error)

      setErro(
        error.code === 'failed-precondition'
          ? 'Confira se o índice do histórico de clientes está habilitado no Firebase.'
          : 'Não foi possível consultar o histórico.'
      )
    } finally {
      consultandoRef.current = false
      setCarregando(false)
    }
  }

  function alternarHistorico() {
    if (aberto) {
      setAberto(false)
      return
    }

    setAberto(true)
    carregarHistorico(true)
  }

  return (
    <section className="clientes-painel">
      <div className="clientes-painel-heading">
        <History size={23} />

        <div>
          <h2>Histórico de pedidos</h2>
          <p>Consulte os pedidos vinculados ao cliente</p>
        </div>

        <button
          type="button"
          className="clientes-secundario"
          onClick={alternarHistorico}
          aria-expanded={aberto}
          disabled={carregando}
        >
          <ChevronDown size={18} />

          {aberto ? 'Ocultar' : 'Consultar'}
        </button>
      </div>

      {aberto && (
        <div className="historico-cliente">
          <button
            type="button"
            className="clientes-secundario"
            onClick={() => carregarHistorico(true)}
            disabled={carregando}
          >
            <RefreshCw size={16} />
            Atualizar histórico
          </button>

          {erro && (
            <p className="clientes-erro" role="alert">
              {erro}
            </p>
          )}

          {carregando && (
            <p className="clientes-vazio">
              Consultando pedidos...
            </p>
          )}

          {!carregando && !erro && pedidos.length === 0 && (
            <p className="clientes-vazio">
              Nenhum pedido vinculado a este cliente.
            </p>
          )}

          {pedidos.map((pedido) => (
            <article
              className="historico-cliente-pedido"
              key={pedido.id}
            >
              <header className="historico-cliente-header">
                <div>
                  <h3>
                    #{pedido.id.slice(-6).toUpperCase()}
                    {' — '}
                    {tiposPedido[pedido.tipo] || pedido.tipo}
                  </h3>

                  <p>{formatarData(pedido.criadoEm)}</p>
                </div>

                <strong>
                  {formatCurrency(pedido.totalCentavos)}
                </strong>
              </header>

              <div className="historico-cliente-status">
                <span className={`historico-status ${pedido.status}`}>
                  {situacoesPedido[pedido.status] || pedido.status}
                </span>

                <span className={`historico-status ${pedido.statusPagamento}`}>
                  {situacoesPagamento[pedido.statusPagamento]
                    || pedido.statusPagamento}
                </span>
              </div>

              {pedido.statusPagamento === 'estornado' && (
                <p className="historico-cliente-secundario">
                  Valor devolvido: {formatCurrency(pedido.estornoCentavos)}
                </p>
              )}

              {pedido.motivoCancelamento && (
                <p className="historico-cliente-secundario">
                  Motivo: {pedido.motivoCancelamento}
                </p>
              )}

              <details className="historico-cliente-detalhes">
                <summary>Ver produtos do pedido</summary>

                {pedido.itens?.map((item, indice) => (
                  <div
                    className="historico-cliente-item"
                    key={`${item.produtoId}-${indice}`}
                  >
                    <div className="historico-cliente-item-total">
                      <strong>
                        {item.quantidade}× {item.nome}
                      </strong>

                      <strong>
                        {formatCurrency(item.totalCentavos)}
                      </strong>
                    </div>

                    {item.opcoes?.map((opcao) => (
                      <p key={`${opcao.grupoId}-${opcao.opcaoId}`}>
                        {opcao.grupoNome}: {opcao.nome}
                      </p>
                    ))}

                    {item.observacao && (
                      <p>Obs.: {item.observacao}</p>
                    )}
                  </div>
                ))}

                {pedido.tipo === 'entrega' && (
                  <div className="historico-cliente-item-total">
                    <span>Taxa de entrega</span>

                    <strong>
                      {formatCurrency(pedido.taxaEntregaCentavos)}
                    </strong>
                  </div>
                )}
              </details>
            </article>
          ))}

          {possuiMais && (
            <button
              type="button"
              className="clientes-secundario"
              onClick={() => carregarHistorico()}
              disabled={carregando}
            >
              Carregar mais pedidos
            </button>
          )}

          <p className="historico-cliente-secundario">
            {pedidos.length} pedido(s) carregado(s).
          </p>
        </div>
      )}
    </section>
  )
}

export default HistoricoCliente