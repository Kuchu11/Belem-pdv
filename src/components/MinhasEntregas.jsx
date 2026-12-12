import { useEffect, useState } from 'react'
import {
  Bike,
  Package,
  MapPin,
  Phone,
  UserRound,
  Wallet,
  Clock,
  CheckCircle2,
  RefreshCw,
  ChevronDown
} from 'lucide-react'
import { observarMinhasEntregas } from '../services/consultaEntregas'
import formatCurrency from '../utils/formatCurrency'
import './MinhasEntregas.css'

const formasPagamento = [
  { campo: 'pixCentavos', nome: 'Pix' },
  { campo: 'dinheiroCentavos', nome: 'Dinheiro' },
  { campo: 'creditoCentavos', nome: 'Crédito' },
  { campo: 'debitoCentavos', nome: 'Débito' }
]

function formatarTelefone(telefone) {
  const numero = String(telefone || '')
    .replace(/\D/g, '')

  if (numero.length === 11) {
    return numero.replace(
      /^(\d{2})(\d{5})(\d{4})$/,
      '($1) $2-$3'
    )
  }

  if (numero.length === 10) {
    return numero.replace(
      /^(\d{2})(\d{4})(\d{4})$/,
      '($1) $2-$3'
    )
  }

  return telefone || 'Não informado'
}

function formatarData(valor) {
  if (!valor?.toDate) return 'Horário indisponível'

  return valor.toDate().toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Fortaleza'
  })
}

function PagamentoEntrega({ pedido }) {
  const pago = pedido.statusPagamento === 'pago'
  const previsao = pedido.previsaoPagamento

  if (pago) {
    return (
      <section className="minha-entrega-pagamento pago">
        <div className="minha-entrega-pagamento-heading">
          <CheckCircle2 size={22} />
          <strong>Pedido já pago</strong>
        </div>

        <p>Não é necessário cobrar do cliente.</p>

        <div className="minha-entrega-valor">
          <span>Valor a receber</span>
          <strong>{formatCurrency(0)}</strong>
        </div>
      </section>
    )
  }

  return (
    <section className="minha-entrega-pagamento">
      <div className="minha-entrega-pagamento-heading">
        <Wallet size={20} />
        <strong>Pagamento na entrega</strong>
      </div>

      <div className="minha-entrega-receber">
        <span>Receber do cliente</span>

        <strong>
          {formatCurrency(pedido.totalCentavos)}
        </strong>
      </div>

      <div className="minha-entrega-formas">
        {formasPagamento.map(({ campo, nome }) =>
          previsao?.[campo] > 0 && (
            <div
              className="minha-entrega-valor"
              key={campo}
            >
              <span>{nome}</span>

              <strong>
                {formatCurrency(previsao[campo])}
              </strong>
            </div>
          )
        )}
      </div>

      {previsao?.dinheiroCentavos > 0 && (
        <>
          <div className="minha-entrega-valor">
            <span>Cliente vai pagar com</span>

            <strong>
              {previsao.dinheiroRecebidoCentavos == null
                ? 'A definir'
                : formatCurrency(
                    previsao.dinheiroRecebidoCentavos
                  )}
            </strong>
          </div>

          <div className="minha-entrega-troco">
            <span>Troco previsto</span>

            <strong>
              {previsao.trocoCentavos == null
                ? 'A definir'
                : formatCurrency(
                    previsao.trocoCentavos
                  )}
            </strong>
          </div>
        </>
      )}

      <p>
        Confira a forma de pagamento com o cliente.
      </p>
    </section>
  )
}

function EntregaCard({ pedido }) {
  const [expandido, setExpandido] = useState(false)

  const emEntrega = pedido.status === 'em_entrega'
  const endereco = pedido.endereco

  return (
    <article className="minha-entrega-card">
      <header className="minha-entrega-header">
        <div className="minha-entrega-icone">
          <Bike size={24} />
        </div>

        <div className="minha-entrega-identificacao">
          <h3>
            #{pedido.id.slice(-6).toUpperCase()}
          </h3>

          <span>
            {formatarData(pedido.atribuidoEm)}
          </span>
        </div>

        <span className={`minha-entrega-status ${
          emEntrega ? 'em-entrega' : 'pronto'
        }`}>
          {emEntrega
            ? 'Em entrega'
            : 'Aguardando saída'}
        </span>
      </header>

      <section className="minha-entrega-cliente">
        <div className="minha-entrega-info">
          <UserRound size={20} />

          <div>
            <span>Cliente</span>

            <strong>
              {pedido.clienteNome}
            </strong>
          </div>
        </div>

        <div className="minha-entrega-info">
          <Phone size={20} />

          <div>
            <span>Telefone</span>

            <strong>
              {formatarTelefone(pedido.clienteTelefone)}
            </strong>
          </div>
        </div>

        <div className="minha-entrega-info">
          <MapPin size={20} />

          <div>
            <span>Endereço de entrega</span>

            <strong>
              {endereco?.rua}, {endereco?.numero}
            </strong>

            <p>{endereco?.bairro}</p>

            {endereco?.cep && (
              <p>CEP: {endereco.cep}</p>
            )}

            {endereco?.complemento && (
              <p>
                Complemento: {endereco.complemento}
              </p>
            )}

            {endereco?.referencia && (
              <p>
                Referência: {endereco.referencia}
              </p>
            )}

            {pedido.regiaoNome && (
              <p>Região: {pedido.regiaoNome}</p>
            )}
          </div>
        </div>
      </section>

      <PagamentoEntrega pedido={pedido} />

      <button
        type="button"
        className="minha-entrega-detalhes-botao"
        onClick={() => setExpandido((anterior) => !anterior)}
        aria-expanded={expandido}
      >
        <Package size={19} />

        <span>
          {pedido.totalItens} item(ns) no pedido
        </span>

        <ChevronDown
          size={18}
          className={expandido ? 'expandido' : ''}
        />
      </button>

      {expandido && (
        <section className="minha-entrega-itens">
          {pedido.itens?.map((item, indice) => (
            <div
              className="minha-entrega-item"
              key={`${item.produtoId}-${indice}`}
            >
              <strong>
                {item.quantidade}× {item.nome}
              </strong>

              {item.opcoes?.map((opcao) => (
                <p key={`${opcao.grupoId}-${opcao.opcaoId}`}>
                  {opcao.grupoNome}: {opcao.nome}
                </p>
              ))}

              {item.observacao && (
                <p className="minha-entrega-observacao">
                  Obs.: {item.observacao}
                </p>
              )}
            </div>
          ))}
        </section>
      )}
    </article>
  )
}

function MinhasEntregas({ entregadorId }) {
  const [entregas, setEntregas] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [sincronizado, setSincronizado] = useState(false)
  const [erro, setErro] = useState('')
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => {
    if (!entregadorId) return

    return observarMinhasEntregas(
      entregadorId,
      (dados, atualizado) => {
        setEntregas(dados)
        setSincronizado(atualizado)
        setCarregando(false)
        setErro('')
      },
      (error) => {
        console.error(error)

        setEntregas([])
        setSincronizado(false)
        setCarregando(false)

        setErro(
          error.code === 'permission-denied'
            ? 'Não foi possível acessar suas entregas. Confira as permissões da conta.'
            : error.code === 'failed-precondition'
              ? 'A consulta precisa de um índice no Firebase.'
              : 'Não foi possível carregar as entregas.'
        )
      }
    )
  }, [entregadorId, tentativa])

  const aguardando = entregas.filter(
    (pedido) => pedido.status === 'pronto'
  ).length

  const emEntrega = entregas.filter(
    (pedido) => pedido.status === 'em_entrega'
  ).length

  function tentarNovamente() {
    setErro('')
    setEntregas([])
    setSincronizado(false)
    setCarregando(true)
    setTentativa((anterior) => anterior + 1)
  }

  if (!entregadorId) {
    return (
      <div className="minhas-entregas-erro" role="alert">
        Não foi possível identificar sua conta.
        Entre novamente no sistema.
      </div>
    )
  }

  return (
    <>
      <div className={`minhas-entregas-conexao ${
        sincronizado ? 'online' : 'offline'
      }`}>
        <span />

        {sincronizado
          ? 'Atualizado em tempo real'
          : 'Aguardando sincronização'}
      </div>

      <div className="minhas-entregas-indicadores">
        <article>
          <Package size={24} />

          <strong>
            {sincronizado ? aguardando : '—'}
          </strong>

          <span>Aguardando saída</span>
        </article>

        <article>
          <Bike size={24} />

          <strong>
            {sincronizado ? emEntrega : '—'}
          </strong>

          <span>Em entrega</span>
        </article>
      </div>

      <section className="entregas-secao">
        <div className="entregas-secao-heading">
          <Bike size={22} />
          <h3>Minhas entregas</h3>
        </div>

        {erro ? (
          <div className="minhas-entregas-erro" role="alert">
            <p>{erro}</p>

            <button
              type="button"
              onClick={tentarNovamente}
            >
              <RefreshCw size={18} />
              Tentar novamente
            </button>
          </div>
        ) : carregando || !sincronizado ? (
          <div className="entregas-vazio">
            <Clock size={42} />

            <h3>
              {carregando
                ? 'Carregando entregas...'
                : 'Aguardando conexão'}
            </h3>

            <p>
              Os pedidos serão exibidos após a
              confirmação do servidor.
            </p>
          </div>
        ) : entregas.length === 0 ? (
          <div className="entregas-vazio">
            <Package size={48} />

            <h3>Nenhuma entrega no momento</h3>

            <p>
              Os pedidos atribuídos a você
              aparecerão automaticamente aqui.
            </p>
          </div>
        ) : (
          <div className="minhas-entregas-lista">
            {entregas.map((pedido) => (
              <EntregaCard
                key={pedido.id}
                pedido={pedido}
              />
            ))}
          </div>
        )}
      </section>
    </>
  )
}

export default MinhasEntregas