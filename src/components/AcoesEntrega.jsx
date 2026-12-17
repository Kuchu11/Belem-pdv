import { useRef, useState } from 'react'
import {
  Navigation,
  MapPin,
  Phone,
  MessageCircle,
  Bike,
  CheckCircle2,
  X,
  Wallet
} from 'lucide-react'
import PagamentoPedido from './PagamentoPedido'
import { atualizarEntrega } from '../services/operacoesEntregas'
import { montarPagamentoRecebido } from '../services/recebimentoPedidos'
import { obterLocalizacao } from '../services/localizacao'
import './AcoesEntrega.css'

function converterCampo(valor) {
  return valor > 0
    ? (valor / 100).toFixed(2).replace('.', ',')
    : ''
}

function valoresIniciais(pedido) {
  const previsao = pedido.previsaoPagamento

  return {
    pix: converterCampo(previsao?.pixCentavos),
    dinheiro: converterCampo(previsao?.dinheiroCentavos),
    credito: converterCampo(previsao?.creditoCentavos),
    debito: converterCampo(previsao?.debitoCentavos),
    dinheiroRecebido: ''
  }
}

function AcoesEntrega({ pedido }) {
  const processandoRef = useRef(false)

  const [processando, setProcessando] = useState(false)
  const [aberto, setAberto] = useState(false)
  const [erro, setErro] = useState('')

  const [valores, setValores] = useState(
    () => valoresIniciais(pedido)
  )

  const pago = pedido.statusPagamento === 'pago'

  const telefone = String(
    pedido.clienteTelefone || ''
  ).replace(/\D/g, '')

  const telefoneValido = /^[1-9]\d{9,10}$/.test(telefone)

  const endereco = pedido.endereco

  const localizacao = obterLocalizacao(
    endereco?.localizacao
  )

  const destino = [
    endereco?.rua,
    endereco?.numero,
    endereco?.bairro,
    endereco?.cep,
    'Caucaia',
    'Ceará',
    'Brasil'
  ].filter(Boolean).join(', ')

  const mapsUrl =
    `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destino)}&travelmode=driving`

  const whatsappUrl =
    `https://wa.me/55${telefone}`

  async function executar(acao) {
    if (processandoRef.current) return

    setErro('')

    try {
      if (acao === 'concluir' && !pago) {
        montarPagamentoRecebido(
          valores,
          pedido.totalCentavos
        )
      }

      const mensagem = acao === 'iniciar'
        ? 'Confirma a saída para entrega?'
        : pago
          ? 'Confirma que o pedido foi entregue ao cliente?'
          : 'Confirma que o pedido foi entregue e o pagamento foi recebido integralmente?'

      if (!window.confirm(mensagem)) return

      processandoRef.current = true
      setProcessando(true)

      await atualizarEntrega(
        pedido.id,
        acao,
        {
          totalEsperado: pedido.totalCentavos,
          pagamentoEsperado: pedido.statusPagamento,
          valores
        }
      )

      setAberto(false)
    } catch (error) {
      setErro(
        error.code
          ? 'Não foi possível atualizar a entrega. Confira a conexão e a situação do pedido.'
          : error.message
      )
    } finally {
      processandoRef.current = false
      setProcessando(false)
    }
  }

  function abrirPagamento() {
    setValores(valoresIniciais(pedido))
    setErro('')
    setAberto(true)
  }

  return (
    <div className="acoes-entrega" aria-busy={processando}>
      {localizacao && (
        <a
          className="acoes-entrega-maps"
          href={localizacao}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MapPin size={21} />
          Abrir localização do cliente
        </a>
      )}

      {endereco?.rua && (
        <a
          className="acoes-entrega-maps"
          href={mapsUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Navigation size={21} />

          {localizacao
            ? 'Navegar pelo endereço'
            : 'Abrir no Google Maps'}
        </a>
      )}

      {telefoneValido && (
        <div className="acoes-entrega-contatos">
          <a
            className="acoes-entrega-ligar"
            href={`tel:+55${telefone}`}
          >
            <Phone size={19} />
            Ligar
          </a>

          <a
            className="acoes-entrega-whatsapp"
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
          >
            <MessageCircle size={19} />
            WhatsApp
          </a>
        </div>
      )}

      {erro && (
        <p className="acoes-entrega-erro" role="alert">
          {erro}
        </p>
      )}

      {pedido.status === 'pronto' && (
        <button
          type="button"
          className="acoes-entrega-iniciar"
          onClick={() => executar('iniciar')}
          disabled={processando}
        >
          <Bike size={21} />

          {processando
            ? 'Atualizando...'
            : 'Iniciar entrega'}
        </button>
      )}

      {pedido.status === 'em_entrega' && !aberto && (
        <button
          type="button"
          className="acoes-entrega-concluir"
          onClick={() =>
            pago
              ? executar('concluir')
              : abrirPagamento()
          }
          disabled={processando}
        >
          <CheckCircle2 size={21} />

          {processando
            ? 'Atualizando...'
            : pago
              ? 'Concluir entrega'
              : 'Receber e concluir entrega'}
        </button>
      )}

      {aberto && !pago && (
        <fieldset
          className="acoes-entrega-formulario"
          disabled={processando}
        >
          <h3>
            <Wallet size={21} />
            Confirmar recebimento
          </h3>

          <p>
            Informe os valores realmente recebidos
            do cliente.
          </p>

          <PagamentoPedido
            total={pedido.totalCentavos}
            momentoPagamento="antecipado"
            disponivel={!processando}
            valores={valores}
            onChange={setValores}
          />

          <button
            type="button"
            className="acoes-entrega-concluir"
            onClick={() => executar('concluir')}
            disabled={processando}
          >
            <CheckCircle2 size={20} />

            {processando
              ? 'Registrando...'
              : 'Confirmar pagamento e entrega'}
          </button>

          <button
            type="button"
            className="acoes-entrega-voltar"
            onClick={() => {
              setAberto(false)
              setErro('')
            }}
            disabled={processando}
          >
            <X size={19} />
            Voltar
          </button>
        </fieldset>
      )}
    </div>
  )
}

export default AcoesEntrega