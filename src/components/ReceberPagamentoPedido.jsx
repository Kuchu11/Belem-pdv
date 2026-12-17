import { useRef, useState } from 'react'
import {
  Wallet,
  X,
  CheckCircle2,
  AlertCircle
} from 'lucide-react'
import PagamentoPedido from './PagamentoPedido'
import {
  montarPagamentoRecebido,
  registrarRecebimentoPedido
} from '../services/recebimentoPedidos'
import './ReceberPagamentoPedido.css'

function converterCampo(valor) {
  if (!Number.isSafeInteger(valor) || valor <= 0) {
    return ''
  }

  return (valor / 100)
    .toFixed(2)
    .replace('.', ',')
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

function ReceberPagamentoPedido({
  pedido,
  bloqueado = false
}) {
  const processandoRef = useRef(false)

  const [aberto, setAberto] = useState(false)
  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState('')

  const [valores, setValores] = useState(
    () => valoresIniciais(pedido)
  )

  function abrirFormulario() {
    setValores(valoresIniciais(pedido))
    setErro('')
    setAberto(true)
  }

  function fecharFormulario() {
    if (processandoRef.current) return

    setAberto(false)
    setErro('')
  }

  async function confirmarRecebimento() {
    if (processandoRef.current || bloqueado) return

    setErro('')

    try {
      montarPagamentoRecebido(
        valores,
        pedido.totalCentavos
      )

      const confirmar = window.confirm(
        'Confirma que o pagamento deste pedido foi recebido?'
      )

      if (!confirmar) return

      processandoRef.current = true
      setProcessando(true)

      await registrarRecebimentoPedido(
        pedido.id,
        pedido.totalCentavos,
        valores
      )

      setAberto(false)
    } catch (error) {
      setErro(
        error.code
          ? 'Não foi possível registrar o recebimento. Confira a situação do pedido e tente novamente.'
          : error.message
      )
    } finally {
      processandoRef.current = false
      setProcessando(false)
    }
  }

  if (!aberto) {
    return (
      <button
        type="button"
        className="receber-pagamento-abrir"
        onClick={abrirFormulario}
        disabled={bloqueado}
      >
        <Wallet size={20} />
        Registrar pagamento
      </button>
    )
  }

  return (
    <section className="receber-pagamento" aria-busy={processando}>
      <header className="receber-pagamento-header">
        <h3>
          <Wallet size={20} />
          Receber pagamento
        </h3>

        <button
          type="button"
          data-voltar="" onClick={fecharFormulario}
          disabled={processando}
          aria-label="Fechar pagamento"
        >
          <X size={20} />
        </button>
      </header>

      <p className="receber-pagamento-descricao">
        Confira os valores efetivamente recebidos.
        As formas de pagamento podem ser alteradas.
      </p>

      <fieldset
        className="receber-pagamento-campos"
        disabled={processando || bloqueado}
      >
        <PagamentoPedido
          total={pedido.totalCentavos}
          momentoPagamento="antecipado"
          disponivel={!bloqueado}
          valores={valores}
          onChange={setValores}
        />

        {erro && (
          <div
            className="receber-pagamento-erro"
            role="alert"
          >
            <AlertCircle size={18} />
            <span>{erro}</span>
          </div>
        )}

        <button
          type="button"
          className="receber-pagamento-confirmar"
          onClick={confirmarRecebimento}
          disabled={processando || bloqueado}
        >
          <CheckCircle2 size={20} />

          {processando
            ? 'Registrando...'
            : 'Confirmar recebimento'}
        </button>
      </fieldset>
    </section>
  )
}

export default ReceberPagamentoPedido