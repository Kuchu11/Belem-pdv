import ImprimirComprovante from './ImprimirComprovante'
import {
  consultarComprovantePedido,
  consultarPedidoCozinha
} from '../services/consultaComprovantes'

function ImpressaoPedido({
  pedidoId,
  status,
  bloqueado = false
}) {
  if (!pedidoId) return null

  return (
    <div className="impressao-acoes">
      <ImprimirComprovante
        titulo="Comprovante do cliente"
        rotulo="Imprimir comprovante"
        gerar={() =>
          consultarComprovantePedido(pedidoId)
        }
        bloqueado={bloqueado}
      />

      {status !== 'cancelado' && (
        <ImprimirComprovante
          titulo="Pedido para cozinha"
          rotulo="Imprimir para cozinha"
          gerar={() =>
            consultarPedidoCozinha(pedidoId)
          }
          bloqueado={bloqueado}
        />
      )}
    </div>
  )
}

export default ImpressaoPedido