import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft,
  History,
  Search,
  Receipt,
  ChevronDown,
  ChevronUp,
  Eye,
  CheckCircle2
} from 'lucide-react'
import {
  dataHojeComandas,
  consultarHistoricoComandas,
  consultarConsumoComanda
} from '../services/historicoComandas'
import {
  consultarComprovanteComanda
} from '../services/consultaComprovantes'
import formatCurrency from '../utils/formatCurrency'
import ImprimirComprovante from './ImprimirComprovante'
import './HistoricoComandas.css'

const formasPagamento = [
  { id: 'pixCentavos', nome: 'Pix' },
  { id: 'dinheiroCentavos', nome: 'Dinheiro' },
  { id: 'creditoCentavos', nome: 'Cartão de crédito' },
  { id: 'debitoCentavos', nome: 'Cartão de débito' }
]

function formatarData(valor) {
  const data = valor?.toDate?.()

  if (!data) return 'Não disponível'

  return data.toLocaleString('pt-BR', {
    timeZone: 'America/Fortaleza',
    dateStyle: 'short',
    timeStyle: 'short'
  })
}

function resumoPagamento(pagamento) {
  const formas = formasPagamento
    .filter(
      (forma) => pagamento?.[forma.id] > 0
    )
    .map((forma) => forma.nome)

  return formas.join(' + ') || 'Não informado'
}

function DetalhesComanda({ comanda }) {
  const [lancamentos, setLancamentos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let ativo = true

    consultarConsumoComanda(comanda.id)
      .then((dados) => {
        if (ativo) {
          setLancamentos(dados)
        }
      })
      .catch((error) => {
        if (ativo) {
          setErro(
            error.code
              ? 'Não foi possível consultar o consumo.'
              : error.message
          )
        }
      })
      .finally(() => {
        if (ativo) {
          setCarregando(false)
        }
      })

    return () => {
      ativo = false
    }
  }, [comanda.id])

  const pagamento = comanda.pagamento

  return (
    <div className="historico-comanda-detalhes">
      <div className="historico-comanda-informacoes">
        <div>
          <span>Aberta em</span>

          <strong>
            {formatarData(comanda.abertaEm)}
          </strong>
        </div>

        <div>
          <span>Paga em</span>

          <strong>
            {formatarData(comanda.pagaEm)}
          </strong>
        </div>

        <div>
          <span>Identificação da comanda</span>
          <strong>{comanda.id}</strong>
        </div>
      </div>

      <h3>Consumo da mesa</h3>

      {carregando ? (
        <p className="historico-comandas-texto">
          Carregando consumo...
        </p>
      ) : erro ? (
        <p className="mesas-erro" role="alert">
          {erro}
        </p>
      ) : (
        <div className="historico-comanda-consumo">
          {lancamentos.map((lancamento, indice) => (
            <section
              className="historico-comanda-lancamento"
              key={lancamento.id}
            >
              <header>
                <strong>Lançamento {indice + 1}</strong>

                <span>
                  {formatarData(lancamento.criadoEm)}
                </span>
              </header>

              {lancamento.itens.map((item, posicao) => (
                <div
                  className="historico-comanda-item"
                  key={posicao}
                >
                  <div>
                    <strong>
                      {item.quantidade}x {item.nome}
                    </strong>

                    <p>
                      Unitário: {
                        formatCurrency(
                          item.precoUnitarioCentavos
                        )
                      }
                    </p>

                    {item.opcoes?.map((opcao, i) => (
                      <p key={i}>
                        + {opcao.nome}

                        {opcao.precoAdicionalCentavos > 0
                          ? ` (${formatCurrency(opcao.precoAdicionalCentavos)})`
                          : ''}
                      </p>
                    ))}

                    {item.observacao && (
                      <p>
                        Observação: {item.observacao}
                      </p>
                    )}
                  </div>

                  <strong>
                    {formatCurrency(item.totalCentavos)}
                  </strong>
                </div>
              ))}

              <div className="historico-comanda-linha">
                <span>Subtotal do lançamento</span>

                <strong>
                  {formatCurrency(
                    lancamento.totalCentavos
                  )}
                </strong>
              </div>
            </section>
          ))}
        </div>
      )}

      <h3>Pagamento</h3>

      <div className="historico-comanda-pagamentos">
        {formasPagamento
          .filter(
            (forma) => pagamento?.[forma.id] > 0
          )
          .map((forma) => (
            <div
              className="historico-comanda-linha"
              key={forma.id}
            >
              <span>{forma.nome}</span>

              <strong>
                {formatCurrency(
                  pagamento[forma.id]
                )}
              </strong>
            </div>
          ))}

        {pagamento?.dinheiroCentavos > 0 && (
          <>
            <div className="historico-comanda-linha">
              <span>Dinheiro recebido</span>

              <strong>
                {formatCurrency(
                  pagamento.dinheiroRecebidoCentavos
                )}
              </strong>
            </div>

            <div className="historico-comanda-linha">
              <span>Troco</span>

              <strong>
                {formatCurrency(
                  pagamento.trocoCentavos
                )}
              </strong>
            </div>
          </>
        )}

        <div className="historico-comanda-linha historico-comanda-total">
          <strong>Total pago</strong>

          <strong>
            {formatCurrency(comanda.totalCentavos)}
          </strong>
        </div>
      </div>
    </div>
  )
}

function CardComanda({ comanda, bloqueado }) {
  const [expandido, setExpandido] = useState(false)

  return (
    <article className="historico-comanda-card">
      <header className="historico-comanda-header">
        <div className="historico-comanda-icon">
          <Receipt size={26} />
        </div>

        <div className="historico-comanda-resumo">
          <h3>
            Mesa {
              String(comanda.mesaNumero)
                .padStart(2, '0')
            }
          </h3>

          <p>
            {formatarData(comanda.pagaEm)}
          </p>

          <p>
            {comanda.totalItens} item(ns)
            {' • '}
            {resumoPagamento(comanda.pagamento)}
          </p>
        </div>

        <div className="historico-comanda-valor">
          <span>
            <CheckCircle2 size={15} />
            Paga
          </span>

          <strong>
            {formatCurrency(comanda.totalCentavos)}
          </strong>
        </div>
      </header>

      <div className="historico-comanda-acoes">
        <button
          type="button"
          className="mesas-configurar"
          onClick={() =>
            setExpandido((anterior) => !anterior)
          }
          disabled={bloqueado}
          aria-expanded={expandido}
        >
          {expandido
            ? <ChevronUp size={18} />
            : <Eye size={18} />}

          {expandido
            ? 'Ocultar consumo'
            : 'Ver consumo'}
        </button>

        <ImprimirComprovante
          titulo={`Comprovante da Mesa ${comanda.mesaNumero}`}
          rotulo="Reimprimir comprovante"
          gerar={() =>
            consultarComprovanteComanda(comanda.id)
          }
          bloqueado={bloqueado}
        />
      </div>

      {expandido && (
        <DetalhesComanda comanda={comanda} />
      )}
    </article>
  )
}

function HistoricoComandas({ onVoltar }) {
  const processandoRef = useRef(false)

  const [dataInicial, setDataInicial] =
    useState(dataHojeComandas)

  const [dataFinal, setDataFinal] =
    useState(dataHojeComandas)

  const [mesa, setMesa] = useState('')
  const [filtros, setFiltros] = useState(null)
  const [comandas, setComandas] = useState([])
  const [cursor, setCursor] = useState(null)
  const [possuiMais, setPossuiMais] = useState(false)
  const [consultado, setConsultado] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')

  async function pesquisar(event) {
    event.preventDefault()

    if (processandoRef.current) return

    processandoRef.current = true

    setCarregando(true)
    setErro('')
    setComandas([])
    setCursor(null)
    setPossuiMais(false)
    setConsultado(false)

    const novosFiltros = {
      dataInicial,
      dataFinal,
      mesa
    }

    try {
      const resultado =
        await consultarHistoricoComandas(
          dataInicial,
          dataFinal,
          mesa
        )

      setComandas(resultado.comandas)
      setCursor(resultado.cursor)
      setPossuiMais(resultado.possuiMais)
      setFiltros(novosFiltros)
      setConsultado(true)
    } catch (error) {
      setErro(
        error.code
          ? 'Não foi possível consultar o histórico.'
          : error.message
      )
    } finally {
      processandoRef.current = false
      setCarregando(false)
    }
  }

  async function carregarMais() {
    if (
      processandoRef.current ||
      !possuiMais ||
      !cursor ||
      !filtros
    ) {
      return
    }

    processandoRef.current = true

    setCarregando(true)
    setErro('')

    try {
      const resultado =
        await consultarHistoricoComandas(
          filtros.dataInicial,
          filtros.dataFinal,
          filtros.mesa,
          cursor
        )

      setComandas((anteriores) => {
        const unicos = new Map(
          anteriores.map((comanda) => [
            comanda.id,
            comanda
          ])
        )

        for (const comanda of resultado.comandas) {
          unicos.set(comanda.id, comanda)
        }

        return [...unicos.values()]
      })

      setCursor(resultado.cursor)
      setPossuiMais(resultado.possuiMais)
    } catch {
      setErro(
        'Não foi possível carregar mais comandas.'
      )
    } finally {
      processandoRef.current = false
      setCarregando(false)
    }
  }

  const totalExibido = comandas.reduce(
    (soma, comanda) =>
      soma + comanda.totalCentavos,
    0
  )

  return (
    <main className="mesas-page historico-comandas-page">
      <header className="mesas-header">
        <div>
          <h1>Histórico de comandas</h1>

          <p>
            Consulte comandas pagas e seus comprovantes
          </p>
        </div>

        <button
          type="button"
          className="mesas-configurar"
          data-voltar="" onClick={onVoltar}
          disabled={carregando}
        >
          <ArrowLeft size={19} />
          Voltar às mesas
        </button>
      </header>

      <section className="historico-comandas-painel">
        <h2>Consultar comandas</h2>

        <form
          className="historico-comandas-filtros"
          onSubmit={pesquisar}
        >
          <label>
            Data inicial

            <input
              type="date"
              value={dataInicial}
              max={dataFinal || undefined}
              onChange={(event) =>
                setDataInicial(event.target.value)
              }
              disabled={carregando}
              required
            />
          </label>

          <label>
            Data final

            <input
              type="date"
              value={dataFinal}
              min={dataInicial || undefined}
              onChange={(event) =>
                setDataFinal(event.target.value)
              }
              disabled={carregando}
              required
            />
          </label>

          <label>
            Número da mesa

            <input
              type="number"
              min="1"
              max="100"
              step="1"
              placeholder="Todas as mesas"
              value={mesa}
              onChange={(event) =>
                setMesa(event.target.value)
              }
              disabled={carregando}
            />
          </label>

          <button
            type="submit"
            className="mesas-salvar"
            disabled={carregando}
          >
            <Search size={18} />

            {carregando
              ? 'Consultando...'
              : 'Consultar'}
          </button>
        </form>

        <p className="historico-comandas-texto">
          Selecione um período de até 31 dias.
          Deixe a mesa em branco para consultar todas.
        </p>
      </section>

      {erro && (
        <div className="mesas-erro" role="alert">
          {erro}
        </div>
      )}

      {consultado && (
        <section className="historico-comandas-resumo">
          <div>
            <span>Comandas exibidas</span>
            <strong>{comandas.length}</strong>
          </div>

          <div>
            <span>Total das comandas exibidas</span>

            <strong>
              {formatCurrency(totalExibido)}
            </strong>
          </div>
        </section>
      )}

      {!consultado && !carregando && !erro && (
        <div className="mesas-empty">
          <History size={42} />

          <h2>Consulte o histórico</h2>

          <p>
            Informe o período para visualizar as
            comandas pagas.
          </p>
        </div>
      )}

      {carregando && !consultado && (
        <div className="mesas-empty">
          Carregando histórico...
        </div>
      )}

      {consultado && comandas.length === 0 && (
        <div className="mesas-empty">
          <Receipt size={42} />

          <h2>Nenhuma comanda encontrada</h2>

          <p>
            Não existem comandas pagas para os
            filtros informados.
          </p>
        </div>
      )}

      <section className="historico-comandas-lista">
        {comandas.map((comanda) => (
          <CardComanda
            key={comanda.id}
            comanda={comanda}
            bloqueado={carregando}
          />
        ))}
      </section>

      {possuiMais && (
        <div className="historico-comandas-rodape">
          <button
            type="button"
            className="mesas-configurar"
            onClick={carregarMais}
            disabled={carregando}
          >
            <ChevronDown size={18} />

            {carregando
              ? 'Carregando...'
              : 'Carregar mais comandas'}
          </button>
        </div>
      )}
    </main>
  )
}

export default HistoricoComandas