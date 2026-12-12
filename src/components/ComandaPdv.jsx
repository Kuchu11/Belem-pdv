import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  ClipboardList,
  Wallet,
  CheckCircle2
} from 'lucide-react'
import { observarComanda } from '../services/comandas'
import formatCurrency from '../utils/formatCurrency'
import ConsumoComanda from './ConsumoComanda'
import PagamentoComanda from './PagamentoComanda'
import ImprimirComprovante from './ImprimirComprovante'
import {
  consultarComprovanteComanda
} from '../services/consultaComprovantes'

function ComandaPdv({ comandaId, children }) {
  const [comanda, setComanda] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    return observarComanda(
      comandaId,
      (dados) => {
        setComanda(dados)
        setCarregando(false)
        setErro('')
      },
      () => {
        setErro('Não foi possível carregar a comanda.')
        setCarregando(false)
      }
    )
  }, [comandaId])

  if (carregando) {
    return (
      <div className="pdv-comanda-estado">
        Carregando comanda...
      </div>
    )
  }

  if (erro || !comanda) {
    return (
      <div className="pdv-comanda-estado">
        <ClipboardList size={48} />

        <h2>Comanda indisponível</h2>

        <p>
          {erro || 'Comanda não encontrada.'}
        </p>

        <Link className="pdv-primary" to="/mesas">
          <ArrowLeft size={20} />
          Voltar às mesas
        </Link>
      </div>
    )
  }

  if (comanda.status === 'paga') {
    return (
      <main className="pdv-conferencia">
        <section className="pagamento-sucesso">
          <div className="pagamento-sucesso-icon">
            <CheckCircle2 size={48} />
          </div>

          <h1>Pagamento registrado!</h1>

          <p>
            O atendimento da Mesa {String(
              comanda.mesaNumero
            ).padStart(2, '0')} foi encerrado.
          </p>

          <span>Valor total recebido</span>

          <strong>
            {formatCurrency(comanda.totalCentavos)}
          </strong>

          <div className="pagamento-sucesso-formas">
            {[
              {
                nome: 'Pix',
                valor: comanda.pagamento?.pixCentavos
              },
              {
                nome: 'Dinheiro',
                valor: comanda.pagamento?.dinheiroCentavos
              },
              {
                nome: 'Cartão de crédito',
                valor: comanda.pagamento?.creditoCentavos
              },
              {
                nome: 'Cartão de débito',
                valor: comanda.pagamento?.debitoCentavos
              }
            ].filter((forma) => forma.valor > 0)
              .map((forma) => (
                <div key={forma.nome}>
                  <span>{forma.nome}</span>

                  <strong>
                    {formatCurrency(forma.valor)}
                  </strong>
                </div>
              ))}

            {(comanda.pagamento?.trocoCentavos || 0) > 0 && (
              <div>
                <span>Troco</span>

                <strong>
                  {formatCurrency(
                    comanda.pagamento.trocoCentavos
                  )}
                </strong>
              </div>
            )}
          </div>

          <p>A comanda foi finalizada e a mesa liberada.</p>

          <div className="pagamento-impressao">
            <ImprimirComprovante
              titulo={`Comprovante da Mesa ${comanda.mesaNumero}`}
              rotulo="Imprimir comprovante"
              gerar={() =>
                consultarComprovanteComanda(comanda.id)
              }
            />
          </div>

          <Link className="pdv-primary" to="/mesas">
            <ArrowLeft size={20} />
            Voltar às mesas
          </Link>
        </section>

        <ConsumoComanda comandaId={comanda.id} />
      </main>
    )
  }

  if (
    !['aberta', 'aguardando_pagamento'].includes(
      comanda.status
    )
  ) {
    return (
      <div className="pdv-comanda-estado">
        <ClipboardList size={48} />

        <h2>Comanda indisponível</h2>

        <p>Esta comanda não está mais aberta.</p>

        <Link className="pdv-primary" to="/mesas">
          <ArrowLeft size={20} />
          Voltar às mesas
        </Link>
      </div>
    )
  }

  if (comanda.status === 'aguardando_pagamento') {
    return (
      <main className="pdv-conferencia">
        <header className="pdv-comanda-banner">
          <Link
            to="/mesas"
            className="pdv-icon-button"
            aria-label="Voltar às mesas"
          >
            <ArrowLeft size={22} />
          </Link>

          <div>
            <h2>
              Mesa {String(comanda.mesaNumero).padStart(2, '0')}
            </h2>

            <p>Aguardando pagamento</p>
          </div>
        </header>

        <section className="pdv-conta-resumo">
          <Wallet size={36} />

          <span>Valor total da conta</span>

          <strong>
            {formatCurrency(comanda.totalCentavos)}
          </strong>

          <p>{comanda.totalItens || 0} item(ns) registrados</p>
        </section>

        <ConsumoComanda comandaId={comanda.id} />

        <PagamentoComanda
          key={comanda.id}
          comanda={comanda}
        />

        <div className="pdv-conta-aviso">
          Confirme o pagamento somente após receber
          os valores do cliente. Para adicionar novos
          produtos, reabra o atendimento pela tela de mesas.
        </div>

        <Link className="pdv-limpar" to="/mesas">
          <ArrowLeft size={20} />
          Voltar às mesas
        </Link>
      </main>
    )
  }

  return children(comanda)
}

export default ComandaPdv