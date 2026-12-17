import { useRef, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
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
import {
  podeCancelarPedido,
  cancelarPedido
} from '../services/cancelamentoPedidos'
import ReceberPagamentoPedido from './ReceberPagamentoPedido'
import formatCurrency from '../utils/formatCurrency'
import SelecionarEntregador from './SelecionarEntregador'
import './AcoesPedido.css'

const icones = {
  em_preparacao: ChefHat,
  pronto: PackageCheck,
  em_entrega: Bike,
  concluido: CheckCircle2
}

function AcoesPedido({ pedido, bloqueado = false }) {
  const contexto = useOutletContext()
  const usuario = contexto?.usuario ?? contexto
  const administrador = usuario?.perfil === 'administrador'

  const processandoRef = useRef(false)

  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState('')
  const [cancelamentoAberto, setCancelamentoAberto] = useState(false)
  const [motivo, setMotivo] = useState('')
  const [estornoConfirmado, setEstornoConfirmado] = useState(false)

  const proxima = obterProximaSituacao(pedido)
  const pago = pedido.statusPagamento === 'pago'

  const pagamentoPendente =
    proxima?.status === 'concluido' &&
    !pago

  const receberPagamento = podeReceberPagamento(pedido)

  const semEntregador =
    proxima?.status === 'em_entrega' &&
    !pedido.entregadorId

  const cancelamentoDisponivel = podeCancelarPedido(
    pedido,
    administrador
  )

  async function avancarPedido() {
    if (
      processandoRef.current ||
      bloqueado ||
      pagamentoPendente || semEntregador ||
      cancelamentoAberto ||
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

  function abrirCancelamento() {
    if (
      processandoRef.current ||
      bloqueado ||
      !cancelamentoDisponivel
    ) return

    setMotivo('')
    setEstornoConfirmado(false)
    setErro('')
    setCancelamentoAberto(true)
  }

  function fecharCancelamento() {
    if (processandoRef.current) return

    setCancelamentoAberto(false)
    setMotivo('')
    setEstornoConfirmado(false)
    setErro('')
  }

  async function confirmarCancelamento() {
    if (
      processandoRef.current ||
      bloqueado ||
      !cancelamentoDisponivel
    ) return

    setErro('')

    if (motivo.trim().length < 5) {
      setErro('Informe o motivo do cancelamento.')
      return
    }

    if (pago && !estornoConfirmado) {
      setErro('Confirme a devolução do pagamento.')
      return
    }

    const confirmar = window.confirm(
      'Confirma o cancelamento deste pedido? Esta ação não poderá ser desfeita.'
    )

    if (!confirmar) return

    processandoRef.current = true
    setProcessando(true)

    try {
      await cancelarPedido(
        pedido.id,
        pedido.status,
        pedido.statusPagamento,
        motivo,
        estornoConfirmado
      )

      setCancelamentoAberto(false)
      setMotivo('')
      setEstornoConfirmado(false)
    } catch (error) {
      setErro(
        error.code
          ? 'Não foi possível cancelar o pedido. Confira sua permissão e tente novamente.'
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
      <div className="acoes-pedido-cancelado cancelamento-resultado">
        <div>
          <XCircle size={20} />
          <strong>Pedido cancelado</strong>
        </div>

        {pedido.motivoCancelamento && (
          <p>
            Motivo: {pedido.motivoCancelamento}
          </p>
        )}

        {pedido.statusPagamento === 'estornado' && (
          <p>
            Valor devolvido: {formatCurrency(pedido.estornoCentavos)}
          </p>
        )}

        {pedido.canceladoEm?.toDate && (
          <span>
            {pedido.canceladoEm.toDate().toLocaleString('pt-BR', {
              timeZone: 'America/Fortaleza'
            })}
          </span>
        )}
      </div>
    )
  }

  if (!proxima) return null

  const Icon = icones[proxima.status]

  return (
    <div className="acoes-pedido" aria-busy={processando}>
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
          <span>Aguardando sincronização com o servidor.</span>
        </div>
      )}

      {erro && (
        <div className="acoes-pedido-erro" role="alert">
          <AlertCircle size={18} />
          <span>{erro}</span>
        </div>
      )}

      {!cancelamentoAberto && (
        <SelecionarEntregador
          pedido={pedido}
          bloqueado={bloqueado || processando}
        />
      )}

      {receberPagamento && !cancelamentoAberto && (
        <ReceberPagamentoPedido
          pedido={pedido}
          bloqueado={bloqueado || processando}
        />
      )}

      <button
        type="button"
        className={`acoes-pedido-avancar ${
          proxima.status === 'concluido' ? 'concluir' : ''
        }`}
        onClick={avancarPedido}
        disabled={
          processando ||
          bloqueado ||
          pagamentoPendente || semEntregador ||
          cancelamentoAberto
        }
      >
        {processando
          ? <Clock size={20} />
          : <Icon size={20} />}

        {processando
          ? 'Processando...'
          : proxima.acao}
      </button>

      {cancelamentoDisponivel && !cancelamentoAberto && (
        <button
          type="button"
          className="cancelamento-abrir"
          onClick={abrirCancelamento}
          disabled={processando || bloqueado}
        >
          <XCircle size={18} />
          Cancelar pedido
        </button>
      )}

      {cancelamentoAberto && cancelamentoDisponivel && (
        <fieldset
          className="cancelamento-formulario"
          disabled={processando || bloqueado}
        >
          <h3>
            <XCircle size={20} />
            Cancelar pedido
          </h3>

          <p>
            O pedido continuará armazenado no histórico.
          </p>

          <label className="cancelamento-campo">
            Motivo do cancelamento

            <textarea
              rows={3}
              maxLength={300}
              placeholder="Informe o motivo..."
              value={motivo}
              onChange={(event) => setMotivo(event.target.value)}
            />
          </label>

          <span className="cancelamento-contador">
            {motivo.length}/300
          </span>

          {pago && (
            <div className="cancelamento-estorno">
              <strong>
                Valor a devolver: {formatCurrency(pedido.totalCentavos)}
              </strong>

              <p>
                Realize a devolução integral pelos meios de
                pagamento originais antes de confirmar.
                O sistema não realiza estornos automaticamente.
              </p>

              <label>
                <input
                  type="checkbox"
                  checked={estornoConfirmado}
                  onChange={(event) =>
                    setEstornoConfirmado(event.target.checked)
                  }
                />

                Confirmo que o valor integral foi devolvido.
              </label>
            </div>
          )}

          <button
            type="button"
            className="cancelamento-confirmar"
            onClick={confirmarCancelamento}
            disabled={
              processando ||
              motivo.trim().length < 5 ||
              (pago && !estornoConfirmado)
            }
          >
            {processando
              ? 'Cancelando...'
              : 'Confirmar cancelamento'}
          </button>

          <button
            type="button"
            className="cancelamento-voltar"
            onClick={fecharCancelamento}
            disabled={processando}
          >
            Voltar
          </button>
        </fieldset>
      )}
    </div>
  )
}

export default AcoesPedido