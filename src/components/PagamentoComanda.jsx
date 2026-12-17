import { useRef, useState } from 'react'
import {
  Banknote,
  CreditCard,
  QrCode,
  CheckCircle2,
  Wallet
} from 'lucide-react'
import {
  registrarPagamentoComanda
} from '../services/pagamentos'
import formatCurrency from '../utils/formatCurrency'

const formasPagamento = [
  {
    campo: 'pix',
    nome: 'Pix',
    icon: QrCode
  },
  {
    campo: 'dinheiro',
    nome: 'Dinheiro',
    icon: Banknote
  },
  {
    campo: 'credito',
    nome: 'Cartão de crédito',
    icon: CreditCard
  },
  {
    campo: 'debito',
    nome: 'Cartão de débito',
    icon: CreditCard
  }
]

const valoresIniciais = {
  pix: '',
  dinheiro: '',
  credito: '',
  debito: ''
}

function converterCentavos(valor) {
  const texto = valor.trim()

  if (!texto) return 0

  if (!/^\d{1,9}([,.]\d{1,2})?$/.test(texto)) {
    return null
  }

  const [reais, centavos = ''] = texto.split(/[,.]/)

  return Number(reais) * 100 +
    Number(centavos.padEnd(2, '0'))
}

function formatarCampo(centavos) {
  return (centavos / 100)
    .toFixed(2)
    .replace('.', ',')
}

function PagamentoComanda({ comanda }) {
  const processandoRef = useRef(false)

  const [valores, setValores] = useState(valoresIniciais)
  const [dinheiroRecebido, setDinheiroRecebido] = useState('')
  const [processando, setProcessando] = useState(false)
  const [erro, setErro] = useState('')

  const pixCentavos = converterCentavos(valores.pix)
  const dinheiroCentavos = converterCentavos(valores.dinheiro)
  const creditoCentavos = converterCentavos(valores.credito)
  const debitoCentavos = converterCentavos(valores.debito)

  const valoresValidos = [
    pixCentavos,
    dinheiroCentavos,
    creditoCentavos,
    debitoCentavos
  ].every((valor) => valor !== null)

  const totalPago =
    (pixCentavos || 0) +
    (dinheiroCentavos || 0) +
    (creditoCentavos || 0) +
    (debitoCentavos || 0)

  const restante = comanda.totalCentavos - totalPago

  const dinheiroRecebidoCentavos =
    dinheiroCentavos > 0
      ? dinheiroRecebido.trim() === ''
        ? dinheiroCentavos
        : converterCentavos(dinheiroRecebido)
      : 0

  const dinheiroValido =
    dinheiroRecebidoCentavos !== null &&
    dinheiroRecebidoCentavos >= (dinheiroCentavos || 0)

  const trocoCentavos = dinheiroValido
    ? dinheiroRecebidoCentavos - (dinheiroCentavos || 0)
    : 0

  const pagamentoValido =
    valoresValidos &&
    dinheiroValido &&
    restante === 0

  function alterarValor(campo, valor) {
    setValores((anterior) => ({
      ...anterior,
      [campo]: valor
    }))

    setErro('')
  }

  function preencherRestante(campo) {
    if (
      !valoresValidos ||
      restante <= 0 ||
      processando
    ) return

    const valorAtual =
      converterCentavos(valores[campo]) || 0

    alterarValor(
      campo,
      formatarCampo(valorAtual + restante)
    )
  }

  function limparValores() {
    setValores(valoresIniciais)
    setDinheiroRecebido('')
    setErro('')
  }

  async function confirmarPagamento(event) {
    event.preventDefault()

    if (
      !pagamentoValido ||
      processandoRef.current ||
      comanda.status !== 'aguardando_pagamento'
    ) return

    const confirmar = window.confirm(
      `Confirma o recebimento de ${formatCurrency(
        comanda.totalCentavos
      )} da Mesa ${comanda.mesaNumero}? A mesa será liberada.`
    )

    if (!confirmar) return

    processandoRef.current = true
    setProcessando(true)
    setErro('')

    try {
      await registrarPagamentoComanda(
        comanda.id,
        comanda.totalCentavos,
        {
          pixCentavos,
          dinheiroCentavos,
          creditoCentavos,
          debitoCentavos,
          dinheiroRecebidoCentavos,
          trocoCentavos
        }
      )
    } catch (error) {
      setErro(
        error.code
          ? 'Não foi possível confirmar o pagamento. Confira a situação da comanda antes de tentar novamente.'
          : error.message
      )
    } finally {
      processandoRef.current = false
      setProcessando(false)
    }
  }

  return (
    <section className="pagamento-container" aria-busy={processando}
      data-alterado={Object.values(valores).some(Boolean) || !!dinheiroRecebido}>
      <header className="pagamento-header">
        <Wallet size={22} />

        <div>
          <h2>Formas de pagamento</h2>
          <p>Informe os valores recebidos do cliente</p>
        </div>
      </header>

      <form
        className="pagamento-form"
        onSubmit={confirmarPagamento}
      >
        {formasPagamento.map((forma) => {
          const Icon = forma.icon

          return (
            <div
              className="pagamento-forma"
              key={forma.campo}
            >
              <label htmlFor={`pagamento-${forma.campo}`}>
                <Icon size={20} />
                {forma.nome}
              </label>

              <div className="pagamento-campo">
                <span>R$</span>

                <input
                  id={`pagamento-${forma.campo}`}
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={valores[forma.campo]}
                  maxLength={12}
                  onChange={(event) =>
                    alterarValor(
                      forma.campo,
                      event.target.value
                    )
                  }
                  disabled={processando}
                />
              </div>

              <button
                type="button"
                className="pagamento-restante-button"
                onClick={() =>
                  preencherRestante(forma.campo)
                }
                disabled={
                  restante <= 0 ||
                  !valoresValidos ||
                  processando
                }
                aria-label={`Preencher restante em ${forma.nome}`}
              >
                Restante
              </button>
            </div>
          )
        })}

        {dinheiroCentavos > 0 && (
          <div className="pagamento-dinheiro">
            <label htmlFor="dinheiro-recebido">
              Valor recebido em dinheiro
            </label>

            <div className="pagamento-campo">
              <span>R$</span>

              <input
                id="dinheiro-recebido"
                type="text"
                inputMode="decimal"
                placeholder={formatarCampo(dinheiroCentavos)}
                value={dinheiroRecebido}
                maxLength={12}
                onChange={(event) =>
                  setDinheiroRecebido(event.target.value)
                }
                disabled={processando}
              />
            </div>

            <div className="pagamento-troco">
              <span>Troco</span>

              <strong>
                {formatCurrency(trocoCentavos)}
              </strong>
            </div>
          </div>
        )}

        <div className="pagamento-resumo">
          <div>
            <span>Valor da conta</span>

            <strong>
              {formatCurrency(comanda.totalCentavos)}
            </strong>
          </div>

          <div>
            <span>Total informado</span>

            <strong>
              {formatCurrency(totalPago)}
            </strong>
          </div>

          <div className={
            restante === 0
              ? 'pagamento-completo'
              : 'pagamento-pendente'
          }>
            <span>
              {restante < 0
                ? 'Valor excedente'
                : 'Valor restante'}
            </span>

            <strong>
              {formatCurrency(Math.abs(restante))}
            </strong>
          </div>
        </div>

        {!valoresValidos && (
          <div className="pdv-erro" role="alert">
            Informe valores monetários válidos.
          </div>
        )}

        {!dinheiroValido && (
          <div className="pdv-erro" role="alert">
            Confira o valor recebido em dinheiro.
          </div>
        )}

        {restante < 0 && (
          <div className="pdv-erro" role="alert">
            O total informado excede o valor da conta.
            Utilize o campo de dinheiro recebido para
            calcular o troco.
          </div>
        )}

        {erro && (
          <div className="pdv-erro" role="alert">
            {erro}
          </div>
        )}

        <button
          type="submit"
          className="pdv-primary"
          disabled={!pagamentoValido || processando}
        >
          <CheckCircle2 size={20} />

          {processando
            ? 'Registrando pagamento...'
            : 'Confirmar pagamento'}
        </button>

        <button
          type="button"
          className="pdv-limpar"
          onClick={limparValores}
          disabled={processando}
        >
          Limpar valores
        </button>
      </form>
    </section>
  )
}

export default PagamentoComanda