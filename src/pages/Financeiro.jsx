import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Wallet,
  TrendingUp,
  Undo2,
  ShoppingBag,
  CalendarDays,
  RefreshCw,
  ArrowLeft,
  CreditCard,
  Bike,
  AlertCircle
} from 'lucide-react'
import {
  consultarFinanceiro,
  dataHoje
} from '../services/financeiro'
import formatCurrency from '../utils/formatCurrency'
import './Financeiro.css'

const formas = [
  { id: 'pixCentavos', nome: 'Pix', cor: '#2dd4bf' },
  { id: 'dinheiroCentavos', nome: 'Dinheiro', cor: '#22c55e' },
  { id: 'creditoCentavos', nome: 'Crédito', cor: '#60a5fa' },
  { id: 'debitoCentavos', nome: 'Débito', cor: '#a78bfa' }
]

const origens = [
  { id: 'local', nome: 'Balcão' },
  { id: 'mesa', nome: 'Mesas' },
  { id: 'retirada', nome: 'Retirada' },
  { id: 'entrega', nome: 'Entrega' }
]

function Indicador({ icon: Icon, titulo, valor, classe = '' }) {
  return (
    <article className={`financeiro-indicador ${classe}`}>
      <Icon size={25} />

      <span>{titulo}</span>
      <strong>{valor}</strong>
    </article>
  )
}

function TabelaFinanceira({ itens }) {
  return (
    <div className="financeiro-tabela-container">
      <table className="financeiro-tabela">
        <thead>
          <tr>
            <th>Descrição</th>
            <th>Recebido</th>
            <th>Estornos</th>
            <th>Líquido</th>
          </tr>
        </thead>

        <tbody>
          {itens.map(({ nome, valores }) => (
            <tr key={nome}>
              <td>{nome}</td>
              <td>{formatCurrency(valores.bruto)}</td>

              <td className="financeiro-negativo">
                {formatCurrency(valores.estornos)}
              </td>

              <td>
                <strong>
                  {formatCurrency(valores.liquido)}
                </strong>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Financeiro() {
  const consultandoRef = useRef(false)

  const [dataInicial, setDataInicial] = useState(dataHoje)
  const [dataFinal, setDataFinal] = useState(dataHoje)

  const [resultado, setResultado] = useState(null)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')

  function alterarPeriodo(setData, valor) {
    setData(valor)
    setResultado(null)
    setErro('')
  }

  async function consultar(event) {
    event.preventDefault()

    if (consultandoRef.current) return

    consultandoRef.current = true

    setCarregando(true)
    setErro('')
    setResultado(null)

    try {
      const dados = await consultarFinanceiro(
        dataInicial,
        dataFinal
      )

      setResultado(dados)
    } catch (error) {
      console.error(error)

      setErro(
        error.code
          ? 'Não foi possível consultar os dados financeiros. Confira a conexão e as permissões.'
          : error.message
      )
    } finally {
      consultandoRef.current = false
      setCarregando(false)
    }
  }

  return (
    <main className="financeiro-page">
      <header className="financeiro-heading">
        <div>
          <h1>
            <Wallet size={28} />
            Financeiro
          </h1>

          <p>
            Acompanhe os recebimentos e estornos do restaurante.
          </p>
        </div>

        <Link
          to="/administracao"
          className="financeiro-voltar"
        >
          <ArrowLeft size={19} />
          Administração
        </Link>
      </header>

      <form
        className="financeiro-filtros"
        onSubmit={consultar}
      >
        <label>
          Data inicial

          <input
            type="date"
            value={dataInicial}
            max={dataHoje()}
            onChange={(event) =>
              alterarPeriodo(setDataInicial, event.target.value)
            }
            required
            disabled={carregando}
          />
        </label>

        <label>
          Data final

          <input
            type="date"
            value={dataFinal}
            min={dataInicial}
            max={dataHoje()}
            onChange={(event) =>
              alterarPeriodo(setDataFinal, event.target.value)
            }
            required
            disabled={carregando}
          />
        </label>

        <button
          type="submit"
          className="financeiro-consultar"
          disabled={carregando}
        >
          <RefreshCw size={19} />

          {carregando
            ? 'Consultando...'
            : 'Consultar período'}
        </button>
      </form>

      {erro && (
        <div className="financeiro-erro" role="alert">
          <AlertCircle size={20} />
          <p>{erro}</p>
        </div>
      )}

      {!resultado && !erro && (
        <div className="financeiro-vazio">
          <CalendarDays size={44} />

          <h2>
            {carregando
              ? 'Consultando recebimentos...'
              : 'Selecione o período'}
          </h2>

          <p>
            Consulte os dados financeiros de até 31 dias.
          </p>
        </div>
      )}

      {resultado && (
        <>
          <p className="financeiro-atualizacao">
            Consultado em {
              resultado.consultadoEm.toLocaleString('pt-BR', {
                timeZone: 'America/Fortaleza'
              })
            }
          </p>

          <div className="financeiro-indicadores">
            <Indicador
              icon={TrendingUp}
              titulo="Recebimentos brutos"
              valor={formatCurrency(resultado.totais.bruto)}
              classe="positivo"
            />

            <Indicador
              icon={Undo2}
              titulo="Estornos"
              valor={formatCurrency(resultado.totais.estornos)}
              classe="negativo"
            />

            <Indicador
              icon={Wallet}
              titulo="Recebimentos líquidos"
              valor={formatCurrency(resultado.totais.liquido)}
              classe={
                resultado.totais.liquido < 0
                  ? 'negativo'
                  : 'positivo'
              }
            />

            <Indicador
              icon={ShoppingBag}
              titulo="Vendas pagas"
              valor={resultado.vendasPagas}
            />
          </div>

          <section className="financeiro-painel">
            <h2>
              <CreditCard size={22} />
              Formas de pagamento
            </h2>

            <div className="financeiro-grafico">
              {formas.map((forma) => {
                const valores =
                  resultado.pagamentos[forma.id]

                const percentual =
                  resultado.totais.bruto > 0
                    ? valores.bruto / resultado.totais.bruto * 100
                    : 0

                return (
                  <div
                    className="financeiro-barra-item"
                    key={forma.id}
                  >
                    <div className="financeiro-barra-heading">
                      <span>{forma.nome}</span>

                      <strong>
                        {formatCurrency(valores.bruto)}
                      </strong>
                    </div>

                    <div
                      className="financeiro-barra"
                      role="img"
                      aria-label={`${percentual.toFixed(1)}% dos recebimentos brutos`}
                    >
                      <div
                        style={{
                          width: `${percentual}%`,
                          background: forma.cor
                        }}
                      />
                    </div>
                  </div>
                )
              })}

              <p className="financeiro-nota">
                Distribuição dos recebimentos antes dos estornos.
              </p>
            </div>

            <TabelaFinanceira
              itens={formas.map((forma) => ({
                nome: forma.nome,
                valores: resultado.pagamentos[forma.id]
              }))}
            />
          </section>

          <section className="financeiro-painel">
            <h2>
              <ShoppingBag size={22} />
              Origem dos recebimentos
            </h2>

            <TabelaFinanceira
              itens={origens.map((origem) => ({
                nome: origem.nome,
                valores: resultado.origens[origem.id]
              }))}
            />

            <div className="financeiro-cancelamentos">
              <div>
                <span>Pedidos cancelados</span>

                <strong>
                  {resultado.quantidadeCancelamentos}
                </strong>
              </div>

              <div>
                <span>Pedidos estornados</span>

                <strong>
                  {resultado.quantidadeEstornos}
                </strong>
              </div>
            </div>
          </section>

          <section className="financeiro-painel">
            <h2>
              <Bike size={23} />
              Recebimentos dos entregadores
            </h2>

            <p className="financeiro-nota">
              Valores brutos registrados pelos próprios entregadores.
              Não representam repasses confirmados ao caixa.
            </p>

            {resultado.entregadores.length === 0 ? (
              <p className="financeiro-nota">
                Nenhum recebimento registrado por entregadores no período.
              </p>
            ) : (
              <div className="financeiro-entregadores">
                {resultado.entregadores.map((entregador) => (
                  <article
                    className="financeiro-entregador"
                    key={entregador.id}
                  >
                    <header>
                      <div>
                        <h3>{entregador.nome}</h3>

                        <span>
                          {entregador.pedidos} pagamento(s)
                        </span>
                      </div>

                      <strong>
                        {formatCurrency(entregador.totalCentavos)}
                      </strong>
                    </header>

                    {formas.map(({ id, nome }) => (
                      <div
                        className="financeiro-entregador-valor"
                        key={id}
                      >
                        <span>{nome}</span>

                        <strong>
                          {formatCurrency(entregador[id])}
                        </strong>
                      </div>
                    ))}
                  </article>
                ))}
              </div>
            )}
          </section>

          <p className="financeiro-nota">
            Os valores representam recebimentos e devoluções
            registrados no sistema. Não incluem despesas,
            comissões, taxas das operadoras ou outras movimentações
            do caixa.
          </p>
        </>
      )}
    </main>
  )
}

export default Financeiro