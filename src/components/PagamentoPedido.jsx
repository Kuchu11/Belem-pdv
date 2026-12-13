import {
  QrCode,
  Banknote,
  CreditCard,
  CheckCircle2,
  AlertCircle
} from 'lucide-react'
import formatCurrency from '../utils/formatCurrency'
import './PagamentoPedido.css'

const formasPagamento = [
  { id: 'pix', nome: 'Pix', icon: QrCode },
  { id: 'dinheiro', nome: 'Dinheiro', icon: Banknote },
  { id: 'credito', nome: 'Crédito', icon: CreditCard },
  { id: 'debito', nome: 'Débito', icon: CreditCard }
]

function converterCentavos(valor) {
  const texto = String(valor ?? '').trim()

  if (!texto) return 0

  if (!/^\d{1,10}([,.]\d{1,2})?$/.test(texto)) {
    return null
  }

  const [inteiro, decimal = ''] = texto
    .replace(',', '.')
    .split('.')

  return (
    Number(inteiro) * 100 +
    Number(decimal.padEnd(2, '0'))
  )
}

function converterCampo(centavos) {
  return (centavos / 100)
    .toFixed(2)
    .replace('.', ',')
}

function PagamentoPedido({
  total,
  momentoPagamento,
  disponivel,
  valores,
  onChange
}) {
  const antecipado =
    momentoPagamento === 'antecipado'

  const centavos = Object.fromEntries(
    formasPagamento.map(({ id }) => [
      id,
      converterCentavos(valores[id])
    ])
  )

  const valoresValidos = Object.values(centavos).every(
    (valor) => valor !== null
  )

  const totalDistribuido = Object.values(centavos).reduce(
    (soma, valor) => soma + (valor ?? 0),
    0
  )

  const restante = Math.max(
    0,
    total - totalDistribuido
  )

  const excedente = Math.max(
    0,
    totalDistribuido - total
  )

  const dinheiro = centavos.dinheiro ?? 0

  const recebido = converterCentavos(
    valores.dinheiroRecebido
  )

  const informouRecebido = Boolean(
    valores.dinheiroRecebido.trim()
  )

  const troco =
    dinheiro > 0 &&
    recebido !== null &&
    informouRecebido
      ? Math.max(0, recebido - dinheiro)
      : 0

  const dinheiroValido =
    dinheiro === 0 ||
    (
      !antecipado &&
      !informouRecebido
    ) ||
    (
      informouRecebido &&
      recebido !== null &&
      recebido >= dinheiro
    )

  const semPrevisao =
    !antecipado &&
    valoresValidos &&
    totalDistribuido === 0

  const pagamentoValido =
    disponivel &&
    valoresValidos &&
    (semPrevisao || restante === 0) &&
    excedente === 0 &&
    dinheiroValido

  const quantidadeFormas = Object.values(
    centavos
  ).filter((valor) => valor > 0).length

  function alterarValor(campo, valor) {
    onChange((anterior) => ({
      ...anterior,
      [campo]: valor,
      ...(campo === 'dinheiro' &&
        converterCentavos(valor) === 0
          ? { dinheiroRecebido: '' }
          : {})
    }))
  }

  function preencherRestante(campo) {
    if (!disponivel || !valoresValidos) return

    const outrasFormas =
      totalDistribuido - centavos[campo]

    const valor = Math.max(
      0,
      total - outrasFormas
    )

    alterarValor(
      campo,
      converterCampo(valor)
    )
  }

  function limparPagamento() {
    onChange({
      pix: '',
      dinheiro: '',
      credito: '',
      debito: '',
      dinheiroRecebido: ''
    })
  }

  let mensagem

  if (!disponivel) {
    mensagem = 'Selecione uma região de entrega.'
  } else if (!valoresValidos) {
    mensagem = 'Informe valores monetários válidos.'
  } else if (excedente > 0) {
    mensagem = 'O valor informado ultrapassa o total.'
  } else if (semPrevisao) {
    mensagem = 'Pagamento a definir. Você pode confirmar o pedido.'
  } else if (restante > 0) {
    mensagem = antecipado
      ? 'Distribua o valor restante.'
      : 'Complete a previsão ou deixe todos os valores em branco.'
  } else if (!dinheiroValido) {
    mensagem = antecipado
      ? 'Confira o valor recebido em dinheiro.'
      : 'Confira o valor informado para troco.'
  } else {
    mensagem = antecipado
      ? 'Valores do pagamento conferidos.'
      : 'Formas de pagamento previstas conferidas.'
  }

  return (
    <div className="pagamento-pedido">
      <div className="pagamento-pedido-total">
        <span>Total do pedido</span>
        <strong>{formatCurrency(total)}</strong>
      </div>

      {!antecipado && (
        <div className="pagamento-pedido-pendente">
          <AlertCircle size={20} />

          <span>
            O pagamento será realizado no recebimento.
            A forma de pagamento é opcional e poderá ser definida posteriormente.
          </span>
        </div>
      )}

      <fieldset
        className="pagamento-pedido-campos"
        disabled={!disponivel}
      >
        {formasPagamento.map(({
          id,
          nome,
          icon: Icon
        }) => (
          <div
            className="pagamento-pedido-forma"
            key={id}
          >
            <label htmlFor={`pagamento-${id}`}>
              <Icon size={22} />
              <span>{nome}</span>
            </label>

            <div className="pagamento-pedido-valor">
              <span>R$</span>

              <input
                id={`pagamento-${id}`}
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                maxLength={13}
                value={valores[id]}
                aria-invalid={centavos[id] === null}
                onChange={(event) =>
                  alterarValor(
                    id,
                    event.target.value
                  )
                }
              />
            </div>

            <button
              type="button"
              className="pagamento-pedido-restante"
              onClick={() =>
                preencherRestante(id)
              }
              disabled={!valoresValidos}
            >
              Restante
            </button>
          </div>
        ))}

        {dinheiro > 0 && (
          <div className="pagamento-pedido-dinheiro">
            <label className="finalizacao-campo">
              {antecipado
                ? 'Dinheiro recebido'
                : 'Cliente vai pagar com (opcional)'}

              <input
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                maxLength={13}
                value={valores.dinheiroRecebido}
                onChange={(event) =>
                  alterarValor(
                    'dinheiroRecebido',
                    event.target.value
                  )
                }
              />
            </label>

            <button
              type="button"
              className="pagamento-pedido-restante"
              onClick={() =>
                alterarValor(
                  'dinheiroRecebido',
                  converterCampo(dinheiro)
                )
              }
            >
              Valor exato
            </button>

            <div className="pagamento-pedido-troco">
              <span>
                {antecipado
                  ? 'Troco'
                  : 'Troco previsto'}
              </span>

              <strong>
                {!informouRecebido && !antecipado
                  ? 'A definir'
                  : dinheiroValido
                    ? formatCurrency(troco)
                    : '—'}
              </strong>
            </div>
          </div>
        )}

        <div className="pagamento-pedido-resumo">
          <div>
            <span>{antecipado ? 'Valor distribuído' : 'Valor previsto'}</span>

            <strong>
              {valoresValidos
                ? formatCurrency(totalDistribuido)
                : '—'}
            </strong>
          </div>

          <div>
            <span>
              {semPrevisao
                ? 'Forma de pagamento'
                : excedente > 0
                  ? 'Valor excedente'
                  : 'Valor restante'}
            </span>

            <strong className={
              (!semPrevisao && restante > 0) || excedente > 0
                ? 'pagamento-pedido-alerta'
                : 'pagamento-pedido-sucesso'
            }>
              {valoresValidos
                ? semPrevisao
                  ? 'A definir'
                  : formatCurrency(
                      excedente > 0
                        ? excedente
                        : restante
                    )
                : '—'}
            </strong>
          </div>

          {quantidadeFormas > 1 && (
            <div>
              <span>Tipo de pagamento</span>
              <strong>Pagamento misto</strong>
            </div>
          )}
        </div>

        <div
          className={`pagamento-pedido-status ${
            pagamentoValido ? 'valido' : 'pendente'
          }`}
          role="status"
        >
          {pagamentoValido
            ? <CheckCircle2 size={20} />
            : <AlertCircle size={20} />}

          <span>{mensagem}</span>
        </div>

        <button
          type="button"
          className="pagamento-pedido-limpar"
          onClick={limparPagamento}
        >
          Limpar valores
        </button>
      </fieldset>
    </div>
  )
}

export default PagamentoPedido