import ImpressaoPedido from '../components/ImpressaoPedido'
import { sincronizarEntregasExistentes } from '../services/entregasDisponiveis'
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
  UserRound,
  History,
  CheckCircle2,
  XCircle
} from 'lucide-react'
import { observarPedidos } from '../services/consultaPedidos'
import AcoesPedido from '../components/AcoesPedido'
import formatCurrency from '../utils/formatCurrency'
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

const situacoesPagamento = {
  pago: 'Pago',
  pendente: 'Pagamento pendente',
  cancelado: 'Pagamento cancelado',
  estornado: 'Estornado'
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
  const pago = pedido.statusPagamento === 'pago'
  const estornado = pedido.statusPagamento === 'estornado'
  const cancelado = pedido.statusPagamento === 'cancelado'

  const pagamento = pago || estornado
    ? pedido.pagamento
    : pedido.previsaoPagamento

  let titulo = 'Previsão de pagamento'

  if (pago) {
    titulo = 'Pagamento registrado'
  }

  if (estornado) {
    titulo = 'Pagamento original (estornado)'
  }

  if (cancelado) {
    titulo = 'Previsão original (cancelada)'
  }

  return (
    <section className="pedido-detalhes-secao">
      <h3>
        <Wallet size={18} />
        {titulo}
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
                  {pago || estornado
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
                  {pago || estornado
                    ? 'Troco'
                    : 'Troco previsto'}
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

          {estornado && (
            <div className="pedido-detalhes-valor">
              <span>Valor devolvido</span>

              <strong>
                {formatCurrency(pedido.estornoCentavos)}
              </strong>
            </div>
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

          <span>{tipo?.nome || pedido.tipo}</span>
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

          <span>{pedido.totalItens} item(ns)</span>
        </div>
      </div>

      <div className="pedido-card-status">
        <span
          className={`pedido-status pedido-status-${pedido.status}`}
        >
          {situacoesPedido[pedido.status] || pedido.status}
        </span>

        <span
          className={`pedido-status pedido-status-${pedido.statusPagamento}`}
        >
          {situacoesPagamento[pedido.statusPagamento]
            || pedido.statusPagamento}
        </span>
      </div>

      <AcoesPedido
  pedido={pedido}
  bloqueado={bloqueado}
/>

<div className="pedido-card-impressao">
  <ImpressaoPedido
    pedidoId={pedido.id}
    status={pedido.status}
    bloqueado={bloqueado}
  />
</div>

      <button
        type="button"
        className="pedido-detalhes-botao"
        onClick={() => setExpandido((anterior) => !anterior)}
        aria-expanded={expandido}
      >
        {expandido ? 'Ocultar detalhes' : 'Ver detalhes'}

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
                {pedido.endereco.rua}, {pedido.endereco.numero}
              </p>

              <p>{pedido.endereco.bairro}</p>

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

          {pedido.status === 'concluido' &&
            pedido.statusAlteradoEm && (
              <section className="pedido-detalhes-secao">
                <h3>
                  <CheckCircle2 size={18} />
                  Conclusão
                </h3>

                <p>
                  {formatarData(pedido.statusAlteradoEm)}
                </p>
              </section>
            )}

          <span className="pedido-id-completo">
            Código: {pedido.id}
          </span>
        </div>
      )}
    </article>
  )
}

function ListaPedidos({ historico }) {
  const [falhaOfertas, setFalhaOfertas] = useState(false)
  const [pedidos, setPedidos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [dadosEmCache, setDadosEmCache] = useState(true)

  const [quantidade, setQuantidade] = useState(100)
  const [possuiMais, setPossuiMais] = useState(false)
  const [tentativa, setTentativa] = useState(0)

  const [busca, setBusca] = useState('')
  const [filtroTipo, setFiltroTipo] = useState('todos')
  const [filtroStatus, setFiltroStatus] = useState('todos')
  const [filtroPagamento, setFiltroPagamento] = useState('todos')

  useEffect(() => {
    let sincronizar = !historico
    const parar = observarPedidos(
      (dados, cache, mais) => {
        if (sincronizar && !cache) {
          sincronizar = false
          sincronizarEntregasExistentes(dados)
            .then(() => setFalhaOfertas(false))
            .catch(() => setFalhaOfertas(true))
        }
        setPedidos(dados)
        setDadosEmCache(cache)
        setPossuiMais(mais)
        setCarregando(false)
        setErro('')
      },
      (error) => {
        console.error(error)

        setErro(
          error.code === 'failed-precondition'
            ? 'A consulta ainda não está disponível. Confira os índices do Firebase.'
            : 'Não foi possível carregar os pedidos.'
        )

        setCarregando(false)
        setDadosEmCache(true)
        setPedidos([])
        setPossuiMais(false)
      },
      { historico, quantidade }
    )
    return parar
  }, [historico, quantidade, tentativa])

  const termo = normalizarBusca(busca)
  const telefoneBusca = busca.replace(/\D/g, '')

  const pedidosFiltrados = pedidos.filter((pedido) => {
    const correspondeBusca =
      !termo ||
      normalizarBusca(pedido.id).includes(
        termo.replace(/^#/, '')
      ) ||
      normalizarBusca(pedido.clienteNome).includes(termo) ||
      normalizarBusca(pedido.regiaoNome).includes(termo) ||
      (
        telefoneBusca &&
        /^[\d\s()+-]+$/.test(busca) &&
        pedido.clienteTelefone?.includes(telefoneBusca)
      )

    return (
      correspondeBusca &&
      (
        filtroTipo === 'todos' ||
        pedido.tipo === filtroTipo
      ) &&
      (
        filtroStatus === 'todos' ||
        pedido.status === filtroStatus
      ) &&
      (
        filtroPagamento === 'todos' ||
        pedido.statusPagamento === filtroPagamento
      )
    )
  })

  const contarStatus = (status) =>
    pedidos.filter((pedido) => pedido.status === status).length

  const pagamentosPendentes = pedidos.filter(
    (pedido) => pedido.statusPagamento === 'pendente'
  ).length

  const estornados = pedidos.filter(
    (pedido) => pedido.statusPagamento === 'estornado'
  ).length

  const indicadores = historico
    ? [
        {
          titulo: 'Pedidos no histórico',
          valor: pedidos.length,
          icon: History
        },
        {
          titulo: 'Concluídos',
          valor: contarStatus('concluido'),
          icon: CheckCircle2
        },
        {
          titulo: 'Cancelados',
          valor: contarStatus('cancelado'),
          icon: XCircle
        },
        {
          titulo: 'Estornados',
          valor: estornados,
          icon: Wallet
        }
      ]
    : [
        {
          titulo: 'Pedidos ativos',
          valor: pedidos.length,
          icon: ClipboardList
        },
        {
          titulo: 'Pagamentos pendentes',
          valor: pagamentosPendentes,
          icon: Wallet
        },
        {
          titulo: 'Recebidos',
          valor: contarStatus('recebido'),
          icon: Package
        },
        {
          titulo: 'Em preparação',
          valor: contarStatus('em_preparacao'),
          icon: ChefHat
        }
      ]

  const statusDisponiveis = historico
    ? ['concluido', 'cancelado']
    : ['recebido', 'em_preparacao', 'pronto', 'em_entrega']

  const pagamentosDisponiveis = historico
    ? ['pago', 'cancelado', 'estornado']
    : ['pago', 'pendente']

  function limparFiltros() {
    setBusca('')
    setFiltroTipo('todos')
    setFiltroStatus('todos')
    setFiltroPagamento('todos')
  }

  function carregarMais() {
    setCarregando(true)
    setQuantidade((anterior) => anterior + 100)
  }

  function tentarNovamente() {
    setErro('')
    setCarregando(true)
    setTentativa((anterior) => anterior + 1)
  }

  return (
    <>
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

      {falhaOfertas && !historico && (
        <div className="pedidos-erro" role="alert">
          Não foi possível sincronizar as entregas anteriores.
          <button type="button" className="pedidos-carregar-mais" onClick={tentarNovamente}>
            Tentar novamente
          </button>
        </div>
      )}
      {!carregando && !erro && (
        <div className="pedidos-indicadores">
          {indicadores.map((indicador) => (
            <ResumoIndicador
              key={indicador.titulo}
              icon={indicador.icon}
              titulo={indicador.titulo}
              valor={indicador.valor}
            />
          ))}
        </div>
      )}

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

              {statusDisponiveis.map((status) => (
                <option key={status} value={status}>
                  {situacoesPedido[status]}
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

              {pagamentosDisponiveis.map((status) => (
                <option key={status} value={status}>
                  {situacoesPagamento[status]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <button
          type="button"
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
          <p>{erro}</p>

          <button
            type="button"
            className="pedidos-carregar-mais"
            onClick={tentarNovamente}
          >
            Tentar novamente
          </button>
        </div>
      ) : (
        <>
          {pedidosFiltrados.length === 0 ? (
            <div className="pedidos-vazio">
              {historico
                ? <History size={44} />
                : <ClipboardList size={44} />}

              <h2>
                {dadosEmCache
                  ? 'Aguardando sincronização'
                  : 'Nenhum pedido encontrado'}
              </h2>

              <p>
                {dadosEmCache
                  ? 'Os dados ainda não foram confirmados pelo servidor.'
                  : historico
                    ? 'Os pedidos concluídos e cancelados aparecerão aqui.'
                    : 'Os pedidos em andamento aparecerão aqui.'}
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

          {historico && possuiMais && (
            <button
              type="button"
              className="pedidos-carregar-mais"
              onClick={carregarMais}
              disabled={dadosEmCache}
            >
              <History size={18} />
              Carregar mais pedidos
            </button>
          )}

          <p className="pedidos-limite">
            {historico
              ? `${pedidos.length} registros carregados. Os filtros e indicadores consideram somente esses registros.`
              : 'Exibindo os pedidos avulsos em andamento, do mais antigo ao mais recente.'}
          </p>
        </>
      )}
    </>
  )
}

function Pedidos() {
  const [aba, setAba] = useState('ativos')

  return (
    <main className="pedidos-page">
      <header className="pedidos-heading">
        <div>
          <h1>Pedidos</h1>

          <p>
            Acompanhe os pedidos e consulte o histórico.
          </p>
        </div>
      </header>

      <nav
        className="pedidos-abas"
        aria-label="Visualização dos pedidos"
      >
        <button
          type="button"
          className={`pedidos-aba ${
            aba === 'ativos' ? 'selecionada' : ''
          }`}
          onClick={() => setAba('ativos')}
          aria-pressed={aba === 'ativos'}
        >
          <ClipboardList size={20} />
          Em andamento
        </button>

        <button
          type="button"
          className={`pedidos-aba ${
            aba === 'historico' ? 'selecionada' : ''
          }`}
          onClick={() => setAba('historico')}
          aria-pressed={aba === 'historico'}
        >
          <History size={20} />
          Histórico
        </button>
      </nav>

      <ListaPedidos
        key={aba}
        historico={aba === 'historico'}
      />
    </main>
  )
}

export default Pedidos
