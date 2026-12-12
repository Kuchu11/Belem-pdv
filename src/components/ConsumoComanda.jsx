import { useEffect, useState } from 'react'
import { ClipboardList, ChevronDown } from 'lucide-react'
import { observarLancamentos } from '../services/lancamentos'
import formatCurrency from '../utils/formatCurrency'
import ImprimirComprovante from './ImprimirComprovante'
import {
  consultarComprovanteComanda,
  consultarLancamentoCozinha
} from '../services/consultaComprovantes'

function formatarHorario(data) {
  if (!data?.toDate) return 'Registrando...'

  return data.toDate().toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Fortaleza'
  })
}

function ConsumoComanda({ comandaId }) {
  const [lancamentos, setLancamentos] = useState([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    return observarLancamentos(
      comandaId,
      (dados) => {
        setLancamentos(dados)
        setCarregando(false)
        setErro('')
      },
      () => {
        setErro('Não foi possível carregar o histórico.')
        setCarregando(false)
      }
    )
  }, [comandaId])

  return (
    <details className="pdv-historico">
      <summary className="pdv-historico-header">
        <ClipboardList size={20} />

        <strong>Consumo registrado</strong>

        <span>{lancamentos.length} lançamento(s)</span>

        <ChevronDown size={18} />
      </summary>

      <div className="pdv-historico-body">
        {carregando ? (
          <p>Carregando consumo...</p>
        ) : erro ? (
          <div className="pdv-erro" role="alert">
            {erro}
          </div>
        ) : lancamentos.length === 0 ? (
          <p>Nenhum consumo registrado nesta comanda.</p>
        ) : (
          <>
            <ImprimirComprovante
              titulo="Consumo completo da comanda"
              rotulo="Imprimir consumo completo"
              gerar={() =>
                consultarComprovanteComanda(comandaId)
              }
            />

            {lancamentos.map((lancamento, indice) => (
              <article
                className="pdv-lancamento"
                key={lancamento.id}
              >
                <header className="pdv-lancamento-header">
                  <strong>Lançamento {indice + 1}</strong>

                  <span>
                    {formatarHorario(lancamento.criadoEm)}
                  </span>
                </header>

                {lancamento.itens.map((item, itemIndice) => (
                  <div
                    className="pdv-lancamento-item"
                    key={itemIndice}
                  >
                    <div className="pdv-lancamento-item-heading">
                      <strong>
                        {item.quantidade}× {item.nome}
                      </strong>

                      <strong>
                        {formatCurrency(item.totalCentavos)}
                      </strong>
                    </div>

                    {item.opcoes.map((opcao) => (
                      <div
                        className="pdv-lancamento-opcao"
                        key={`${opcao.grupoId}-${opcao.opcaoId}`}
                      >
                        <span>
                          {opcao.grupoNome}: {opcao.nome}
                        </span>

                        <span>
                          {opcao.precoAdicionalCentavos > 0
                            ? `+ ${formatCurrency(
                                opcao.precoAdicionalCentavos
                              )}/un.`
                            : 'Incluso'}
                        </span>
                      </div>
                    ))}

                    {item.observacao && (
                      <p className="pdv-item-observacao">
                        Obs.: {item.observacao}
                      </p>
                    )}
                  </div>
                ))}

                <footer className="pdv-lancamento-total">
                  <span>Subtotal do lançamento</span>

                  <strong>
                    {formatCurrency(lancamento.totalCentavos)}
                  </strong>
                </footer>

                <div className="comanda-impressao-lancamento">
                  <ImprimirComprovante
                    titulo={`Lançamento ${indice + 1} - Cozinha`}
                    rotulo="Imprimir para cozinha"
                    gerar={() =>
                      consultarLancamentoCozinha(
                        comandaId,
                        lancamento.id
                      )
                    }
                    bloqueado={!lancamento.criadoEm}
                  />
                </div>
              </article>
            ))}
          </>
        )}
      </div>
    </details>
  )
}

export default ConsumoComanda