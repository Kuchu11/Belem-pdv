import { useRef, useState } from 'react'
import {
  ChefHat,
  PackageCheck,
  Bike,
  CheckCircle2,
  Clock,
  Wallet,
  AlertCircle,
  XCircle
} from 'lucide-react'
import {
  obterProximaSituacao,
  avancarSituacaoPedido
} from '../services/situacaoPedidos'
import { podeReceberPagamento } from '../services/recebimentoPedidos'
import ReceberPagamentoPedido from './ReceberPagamentoPedido'
import './AcoesPedido.css'

const icones = {
  em_preparacao: ChefHat,
  pronto: PackageCheck,
  em_entrega: Bike,
  concluido: CheckCircle2
}

function AcoesPedido({ pedido, bloqueado = false }) {
  const processandoRef = useRef(false)

  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState('')

  const proxima = obterProximaSituacao(pedido)

  const pagamentoPendente =
    proxima?.status === 'concluido' &&
    pedido.statusPagamento !== 'pago'

  const receberPagamento =
    podeReceberPagamento(pedido)

  async function avancarPedido() {
    if (
      processandoRef.current ||
      bloqueado ||
      pagamentoPendente ||
      !proxima
    ) return

    const confirmar = window.confirm(
      `Deseja ${proxima.acao.toLowerCase()}?`
    )

    if (!confirmar) return

    processandoRef.current = true
    setProcessando(true)
    setErro('')

    try {
      await avancarSituacaoPedido(
        pedido.id,
        pedido.status
      )
    } catch (error) {
      setErro(
        error.code
          ? 'Não foi possível atualizar o pedido. Tente novamente.'
          : error.message
      )
    } finally {
      processandoRef.current = false
      setProcessando(false)
    }
  }

  if (pedido.status === 'concluido') {
    return (
      <div className="acoes-pedido-finalizado">
        <CheckCircle2 size={20} />
        <span>Pedido concluído</span>
      </div>
    )
  }

  if (pedido.status === 'cancelado') {
    return (
      <div className="acoes-pedido-cancelado">
        <XCircle size={20} />
        <span>Pedido cancelado</span>
      </div>
    )
  }

  if (!proxima) return null

  const Icon = icones[proxima.status]

  return (
    <div className="acoes-pedido">
      {pagamentoPendente && (
        <div className="acoes-pedido-aviso">
          <Wallet size={20} />

          <div>
            <strong>Pagamento pendente</strong>

            <span>
              Registre o recebimento antes de concluir.
            </span>
          </div>
        </div>
      )}

      {bloqueado && (
        <div className="acoes-pedido-aviso">
          <Clock size={20} />

          <span>
            Aguardando sincronização com o servidor.
          </span>
        </div>
      )}

      {erro && (
        <div className="acoes-pedido-erro" role="alert">
          <AlertCircle size={18} />
          <span>{erro}</span>
        </div>
      )}

      {receberPagamento && (
        <ReceberPagamentoPedido
          pedido={pedido}
          bloqueado={bloqueado || processando}
        />
      )}

      <button
        type="button"
        className={`acoes-pedido-avancar ${
          proxima.status === 'concluido'
            ? 'concluir'
            : ''
        }`}
        onClick={avancarPedido}
        disabled={
          processando ||
          bloqueado ||
          pagamentoPendente
        }
      >
        {processando
          ? <Clock size={20} />
          : <Icon size={20} />}

        {processando
          ? 'Atualizando...'
          : proxima.acao}
      </button>
    </div>
  )
}

export default AcoesPedido