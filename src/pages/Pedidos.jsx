import { useEffect, useState } from 'react'
import {
  ClipboardList,
  Search,
  Utensils,
  ShoppingBag,
  Bike,
  Clock,
  Wallet,
  Package,
  ChefHat,
  ChevronDown,
  MapPin,
  Phone,
  UserRound
} from 'lucide-react'
import { observarPedidos } from '../services/consultaPedidos'
import formatCurrency from '../utils/formatCurrency'
import AcoesPedido from '../components/AcoesPedido'
import './Pedidos.css'

const tiposPedido = {
  local: {
    nome: 'No local',
    icon: Utensils
  },
  retirada: {
    nome: 'Retirada',
    icon: ShoppingBag
  },
  entrega: {
    nome: 'Entrega',
    icon: Bike
  }
}

const situacoesPedido = {
  recebido: 'Recebido',
  em_preparacao: 'Em preparação',
  pronto: 'Pronto',
  em_entrega: 'Em entrega',
  concluido: 'Concluído',
  cancelado: 'Cancelado'
}

const formasPagamento = [
  { campo: 'pixCentavos', nome: 'Pix' },
  { campo: 'dinheiroCentavos', nome: 'Dinheiro' },
  { campo: 'creditoCentavos', nome: 'Crédito' },
  { campo: 'debitoCentavos', nome: 'Débito' }
]

function formatarData(valor) {
  if (!valor?.toDate) {
    return 'Aguardando confirmação'
  }

  return valor.toDate().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Fortaleza'
  })
}

function normalizarBusca(valor) {
  return String(valor ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function ResumoIndicador({ icon: Icon, titulo, valor }) {
  return (
    <article className="pedidos-indicador">
      <div className="pedidos-indicador-icone">
        <Icon size={22} />
      </div>

      <div>
        <span>{titulo}</span>
        <strong>{valor}</strong>
      </div>
    </article>
  )
}

function DetalhesPagamento({ pedido }) {
  const pago = ['pago', 'estornado'].includes(pedido.statusPagamento)

  const pagamento = pago
    ? pedido.pagamento
    : pedido.previsaoPagamento

  return (
    <section className="pedido-detalhes-secao">
      <h3>
        <Wallet size={18} />

        {pago
          ? (pedido.statusPagamento === 'estornado' ? 'Pagamento original (estornado)' : 'Pagamento registrado')
          : (pedido.statusPagamento === 'cancelado' ? 'Previsão original (cancelada)' : 'Previsão de pagamento')}
      </h3>

      {!pagamento ? (
        <p>Nenhuma informação disponível.</p>
      ) : (
        <>
          {formasPagamento.map(({ campo, nome }) =>
            pagamento[campo] > 0 && (
              <div
                className="pedido-detalhes-valor"
                key={campo}
              >
                <span>{nome}</span>

                <strong>
                  {formatCurrency(pagamento[campo])}
                </strong>
              </div>
            )
          )}

          {pagamento.dinheiroCentavos > 0 && (
            <>
              <div className="pedido-detalhes-valor">
                <span>
                  {pago
                    ? 'Dinheiro recebido'
                    : 'Cliente vai pagar com'}
                </span>

                <strong>
                  {pagamento.dinheiroRecebidoCentavos == null
                    ? 'A definir'
                    : formatCurrency(
                        pagamento.dinheiroRecebidoCentavos
                      )}
                </strong>
              </div>

              <div className="pedido-detalhes-valor">
                <span>
                  {pago ? 'Troco' : 'Troco previsto'}
                </span>

                <strong>
                  {pagamento.trocoCentavos == null
                    ? 'A definir'
                    : formatCurrency(
                        pagamento.trocoCentavos
                      )}
                </strong>
              </div>
            </>
          )}
        </>
      )}
    </section>
  )
}

function PedidoCard({ pedido, bloqueado }) {
  const [expandido, setExpandido] = useState(false)

  const tipo = tiposPedido[pedido.tipo]

  const Icon = tipo?.icon || Package

  const pago = ['pago', 'estornado'].includes(pedido.statusPagamento)

  return (
    <article className="pedido-card">
      <header className="pedido-card-header">
        <div className="pedido-tipo-icone">
          <Icon size={24} />
        </div>

        <div className="pedido-card-identificacao">
          <h2>
            #{pedido.id.slice(-6).toUpperCase()}
          </h2>

          <span>
            {tipo?.nome || pedido.tipo}
          </span>
        </div>

        <strong className="pedido-card-total">
          {formatCurrency(pedido.totalCentavos)}
        </strong>
      </header>

      <div className="pedido-card-informacoes">
        <div>
          <UserRound size={16} />

          <span>
            {pedido.clienteNome || 'Consumidor final'}
          </span>
        </div>

        <div>
          <Clock size={16} />

          <span>
            {formatarData(pedido.criadoEm)}
          </span>
        </div>

        {pedido.tipo === 'entrega' && (
          <div>
            <MapPin size={16} />
            <span>{pedido.regiaoNome}</span>
          </div>
        )}

        <div>
          <Package size={16} />

          <span>
            {pedido.totalItens} item(ns)
          </span>
        </div>
      </div>

      <div className="pedido-card-status">
        <span
          className={`pedido-status pedido-status-${pedido.status}`}
        >
          {situacoesPedido[pedido.status] || pedido.status}
        </span>

        <span
          className={`pedido-status ${
            pedido.statusPagamento === 'estornado'
              ? 'pedido-status-estornado'
              : pedido.statusPagamento === 'cancelado'
                ? 'pedido-status-cancelado'
                : pago
                  ? 'pedido-status-pago'
                  : 'pedido-status-pendente'
          }`}
        >
          {pedido.statusPagamento === 'estornado'
            ? 'Estornado'
            : pedido.statusPagamento === 'cancelado'
              ? 'Pagamento cancelado'
              : pago
                ? 'Pago'
                : 'Pagamento pendente'}
        </span>
      </div>

      <AcoesPedido
        pedido={pedido}
        bloqueado={bloqueado}
      />

      <button
        className="pedido-detalhes-botao"
        onClick={() => setExpandido((anterior) => !anterior)}
        aria-expanded={expandido}
      >
        {expandido
          ? 'Ocultar detalhes'
          : 'Ver detalhes'}

        <ChevronDown
          size={18}
          className={expandido ? 'expandido' : ''}
        />
      </button>

      {expandido && (
        <div className="pedido-detalhes">
          <section className="pedido-detalhes-secao">
            <h3>
              <UserRound size={18} />
              Cliente
            </h3>

            <p>
              {pedido.clienteNome || 'Consumidor final'}
            </p>

            {pedido.clienteTelefone && (
              <p className="pedido-contato">
                <Phone size={15} />
                {pedido.clienteTelefone}
              </p>
            )}

            <span className="pedido-texto-secundario">
              {pedido.clienteId
                ? 'Cliente cadastrado'
                : 'Cliente avulso'}
            </span>
          </section>

          {pedido.endereco && (
            <section className="pedido-detalhes-secao">
              <h3>
                <MapPin size={18} />
                Endereço de entrega
              </h3>

              <p>
                {pedido.endereco.rua},
                {' '}
                {pedido.endereco.numero}
              </p>

              <p>
                {pedido.endereco.bairro}
              </p>

              {pedido.endereco.cep && (
                <p>CEP: {pedido.endereco.cep}</p>
              )}

              {pedido.endereco.complemento && (
                <p>
                  Complemento: {pedido.endereco.complemento}
                </p>
              )}

              {pedido.endereco.referencia && (
                <p>
                  Referência: {pedido.endereco.referencia}
                </p>
              )}

              <p>Região: {pedido.regiaoNome}</p>
            </section>
          )}

          <section className="pedido-detalhes-secao">
            <h3>
              <Package size={18} />
              Produtos
            </h3>

            {pedido.itens?.map((item, indice) => (
              <div
                className="pedido-item"
                key={`${item.produtoId}-${indice}`}
              >
                <div className="pedido-item-header">
                  <strong>
                    {item.quantidade}× {item.nome}
                  </strong>

                  <strong>
                    {formatCurrency(item.totalCentavos)}
                  </strong>
                </div>

                {item.opcoes?.map((opcao) => (
                  <div
                    className="pedido-item-opcao"
                    key={`${opcao.grupoId}-${opcao.opcaoId}`}
                  >
                    <span>
                      {opcao.grupoNome}: {opcao.nome}
                    </span>

                    {opcao.precoAdicionalCentavos > 0 && (
                      <span>
                        +{formatCurrency(
                          opcao.precoAdicionalCentavos
                        )}/un.
                      </span>
                    )}
                  </div>
                ))}

                {item.observacao && (
                  <p className="pedido-item-observacao">
                    Obs.: {item.observacao}
                  </p>
                )}
              </div>
            ))}

            <div className="pedido-detalhes-valor">
              <span>Subtotal</span>

              <strong>
                {formatCurrency(pedido.subtotalCentavos)}
              </strong>
            </div>

            {pedido.tipo === 'entrega' && (
              <div className="pedido-detalhes-valor">
                <span>Taxa de entrega</span>

                <strong>
                  {formatCurrency(pedido.taxaEntregaCentavos)}
                </strong>
              </div>
            )}

            <div className="pedido-detalhes-valor pedido-detalhes-total">
              <span>Total</span>

              <strong>
                {formatCurrency(pedido.totalCentavos)}
              </strong>
            </div>
          </section>

          <DetalhesPagamento pedido={pedido} />

          <span className="pedido-id-completo">
            Código: {pedido.id}
          </span>
        </div>
      )}
    </article>
  )
}

function Pedidos() {
  const [pedidos, setPedidos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [dadosEmCache, setDadosEmCache] = useState(false)

  const [busca, setBusca] = useState('')
  const [filtroTipo, setFiltroTipo] = useState('todos')
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [filtroPagamento, setFiltroPagamento] = useState('todos')

  useEffect(() => {
    return observarPedidos(
      (dados, cache) => {
        setPedidos(dados)
        setDadosEmCache(cache)
        setCarregando(false)
        setErro('')
      },
      () => {
        setErro('Não foi possível carregar os pedidos.')
        setCarregando(false)
        setPedidos([])
      }
    )
  }, [])

  const termo = normalizarBusca(busca)
  const telefoneBusca = busca.replace(/\D/g, '')

  const pedidosFiltrados = pedidos.filter((pedido) => {
    const correspondeBusca =
      !termo ||
      normalizarBusca(pedido.id).includes(termo.replace(/^#/, '')) ||
      normalizarBusca(pedido.clienteNome).includes(termo) ||
      normalizarBusca(pedido.regiaoNome).includes(termo) ||
      (
        telefoneBusca &&
        /^[\d\s()+-]+$/.test(busca) &&
        pedido.clienteTelefone?.includes(telefoneBusca)
      )

    const correspondeTipo =
      filtroTipo === 'todos' ||
      pedido.tipo === filtroTipo

    const correspondeStatus =
      filtroStatus === 'todos' ||
      pedido.status === filtroStatus

    const correspondePagamento =
      filtroPagamento === 'todos' ||
      pedido.statusPagamento === filtroPagamento

    return (
      correspondeBusca &&
      correspondeTipo &&
      correspondeStatus &&
      correspondePagamento
    )
  })

  const recebidos = pedidos.filter(
    (pedido) => pedido.status === 'recebido'
  ).length

  const preparando = pedidos.filter(
    (pedido) => pedido.status === 'em_preparacao'
  ).length

  const pagamentosPendentes = pedidos.filter(
    (pedido) =>
      pedido.statusPagamento === 'pendente' &&
      pedido.status !== 'cancelado'
  ).length

  function limparFiltros() {
    setBusca('')
    setFiltroTipo('todos')
    setFiltroStatus('todos')
    setFiltroPagamento('todos')
  }

  return (
    <main className="pedidos-page">
      <header className="pedidos-heading">
        <div>
          <h1>Pedidos</h1>

          <p>
            Acompanhe os pedidos do restaurante.
          </p>
        </div>

        {!carregando && !erro && (
          <span className={`pedidos-conexao ${
            dadosEmCache ? 'cache' : 'online'
          }`}>
            <span />

            {dadosEmCache
              ? 'Aguardando sincronização'
              : 'Atualizado em tempo real'}
          </span>
        )}
      </header>

      <div className="pedidos-indicadores">
        <ResumoIndicador
          icon={ClipboardList}
          titulo="Pedidos recentes"
          valor={pedidos.length}
        />

        <ResumoIndicador
          icon={Wallet}
          titulo="Pagamentos pendentes"
          valor={pagamentosPendentes}
        />

        <ResumoIndicador
          icon={Package}
          titulo="Recebidos"
          valor={recebidos}
        />

        <ResumoIndicador
          icon={ChefHat}
          titulo="Em preparação"
          valor={preparando}
        />
      </div>

      <section className="pedidos-filtros">
        <div className="pedidos-busca">
          <Search size={20} />

          <input
            type="search"
            placeholder="Pesquisar pedido, cliente ou telefone..."
            value={busca}
            onChange={(event) => setBusca(event.target.value)}
            aria-label="Pesquisar pedidos"
          />
        </div>

        <div className="pedidos-filtros-grid">
          <label>
            Tipo de pedido

            <select
              value={filtroTipo}
              onChange={(event) =>
                setFiltroTipo(event.target.value)
              }
            >
              <option value="todos">Todos os tipos</option>

              {Object.entries(tiposPedido).map(([id, tipo]) => (
                <option key={id} value={id}>
                  {tipo.nome}
                </option>
              ))}
            </select>
          </label>

          <label>
            Situação

            <select
              value={filtroStatus}
              onChange={(event) =>
                setFiltroStatus(event.target.value)
              }
            >
              <option value="todos">Todas as situações</option>

              {Object.entries(situacoesPedido).map(([id, nome]) => (
                <option key={id} value={id}>
                  {nome}
                </option>
              ))}
            </select>
          </label>

          <label>
            Pagamento

            <select
              value={filtroPagamento}
              onChange={(event) =>
                setFiltroPagamento(event.target.value)
              }
            >
              <option value="todos">Todos</option>
              <option value="pago">Pago</option>
              <option value="pendente">Pendente</option>
              <option value="cancelado">Cancelado</option>
              <option value="estornado">Estornado</option>
            </select>
          </label>
        </div>

        <button
          className="pedidos-limpar-filtros"
          onClick={limparFiltros}
        >
          Limpar filtros
        </button>
      </section>

      {carregando ? (
        <div className="pedidos-vazio">
          <Clock size={36} />
          <h2>Carregando pedidos...</h2>
        </div>
      ) : erro ? (
        <div className="pedidos-erro" role="alert">
          {erro}
        </div>
      ) : pedidosFiltrados.length === 0 ? (
        <div className="pedidos-vazio">
          <ClipboardList size={44} />

          <h2>Nenhum pedido encontrado</h2>

          <p>
            Os pedidos registrados aparecerão aqui.
          </p>
        </div>
      ) : (
        <>
          <div className="pedidos-resultados">
            {pedidosFiltrados.length} pedido(s) encontrado(s)
          </div>

          <div className="pedidos-grid">
            {pedidosFiltrados.map((pedido) => (
              <PedidoCard
                key={pedido.id}
                pedido={pedido}
                bloqueado={dadosEmCache}
              />
            ))}
          </div>
        </>
      )}

      <p className="pedidos-limite">
        Exibindo até os 100 pedidos avulsos mais recentes.
        Os indicadores e filtros consideram apenas esses registros.
      </p>
    </main>
  )
}

export default Pedidos