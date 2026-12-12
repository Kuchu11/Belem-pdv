import { useEffect, useRef, useState } from 'react'
import {
  X,
  Utensils,
  ShoppingBag,
  Bike,
  Wallet,
  ArrowLeft
} from 'lucide-react'
import formatCurrency from '../utils/formatCurrency'
import './FinalizacaoPedido.css'

const tiposPedido = [
  { id: 'local', nome: 'No local', icon: Utensils },
  { id: 'retirada', nome: 'Retirada', icon: ShoppingBag },
  { id: 'entrega', nome: 'Entrega', icon: Bike }
]

function FinalizacaoPedido({ carrinho, subtotal, onFechar }) {
  const dialogRef = useRef(null)

  const [tipo, setTipo] = useState('local')
  const [momentoPagamento, setMomentoPagamento] =
    useState('antecipado')

  const [cliente, setCliente] = useState({
    nome: '',
    telefone: '',
    rua: '',
    numero: '',
    bairro: '',
    complemento: '',
    referencia: ''
  })

  useEffect(() => {
    const dialog = dialogRef.current

    dialog.showModal()

    return () => dialog.close()
  }, [])

  const totalItens = carrinho.reduce(
    (total, item) => total + item.quantidade,
    0
  )

  function alterarCliente(campo, valor) {
    setCliente((anterior) => ({
      ...anterior,
      [campo]: valor
    }))
  }

  function selecionarTipo(novoTipo) {
    setTipo(novoTipo)

    if (novoTipo === 'local') {
      setMomentoPagamento('antecipado')
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="pdv-modal finalizacao-modal"
      aria-labelledby="finalizacao-titulo"
      onCancel={(event) => {
        event.preventDefault()
        onFechar()
      }}
    >
      <header className="pdv-modal-header">
        <div>
          <h2 id="finalizacao-titulo">Finalizar pedido</h2>
          <p>{totalItens} item(ns) no pedido</p>
        </div>

        <button
          className="pdv-icon-button"
          onClick={onFechar}
          aria-label="Fechar finalização"
        >
          <X size={22} />
        </button>
      </header>

      <div className="pdv-modal-body finalizacao-body">
        <section className="finalizacao-section">
          <h3>Tipo de pedido</h3>

          <div className="finalizacao-tipos">
            {tiposPedido.map(({ id, nome, icon: Icon }) => (
              <button
                key={id}
                className={`finalizacao-tipo ${
                  tipo === id ? 'selecionado' : ''
                }`}
                onClick={() => selecionarTipo(id)}
                aria-pressed={tipo === id}
              >
                <Icon size={26} />
                <span>{nome}</span>
              </button>
            ))}
          </div>
        </section>

        {tipo !== 'local' && (
          <section className="finalizacao-section">
            <h3>Dados do cliente</h3>

            <label className="finalizacao-campo">
              Nome

              <input
                type="text"
                placeholder="Nome do cliente"
                maxLength={120}
                value={cliente.nome}
                onChange={(event) =>
                  alterarCliente('nome', event.target.value)
                }
              />
            </label>

            <label className="finalizacao-campo">
              Telefone

              <input
                type="tel"
                placeholder="(85) 99999-9999"
                maxLength={20}
                value={cliente.telefone}
                onChange={(event) =>
                  alterarCliente('telefone', event.target.value)
                }
              />
            </label>
          </section>
        )}

        {tipo === 'entrega' && (
          <section className="finalizacao-section">
            <h3>Endereço de entrega</h3>

            <div className="finalizacao-endereco">
              <label className="finalizacao-campo">
                Rua

                <input
                  type="text"
                  placeholder="Nome da rua"
                  maxLength={150}
                  value={cliente.rua}
                  onChange={(event) =>
                    alterarCliente('rua', event.target.value)
                  }
                />
              </label>

              <label className="finalizacao-campo">
                Número

                <input
                  type="text"
                  placeholder="Nº"
                  maxLength={20}
                  value={cliente.numero}
                  onChange={(event) =>
                    alterarCliente('numero', event.target.value)
                  }
                />
              </label>
            </div>

            <label className="finalizacao-campo">
              Bairro ou região

              <input
                type="text"
                placeholder="Informe o bairro"
                maxLength={100}
                value={cliente.bairro}
                onChange={(event) =>
                  alterarCliente('bairro', event.target.value)
                }
              />
            </label>

            <label className="finalizacao-campo">
              Complemento

              <input
                type="text"
                placeholder="Casa, apartamento..."
                maxLength={120}
                value={cliente.complemento}
                onChange={(event) =>
                  alterarCliente('complemento', event.target.value)
                }
              />
            </label>

            <label className="finalizacao-campo">
              Ponto de referência

              <input
                type="text"
                placeholder="Ex.: Próximo à praça"
                maxLength={150}
                value={cliente.referencia}
                onChange={(event) =>
                  alterarCliente('referencia', event.target.value)
                }
              />
            </label>
          </section>
        )}

        <section className="finalizacao-section">
          <h3>
            <Wallet size={20} />
            Pagamento
          </h3>

          {tipo === 'local' ? (
            <div className="finalizacao-pagamento-info">
              Pagamento no balcão
            </div>
          ) : (
            <div className="finalizacao-pagamento-opcoes">
              <button
                className={`pdv-opcao ${
                  momentoPagamento === 'antecipado'
                    ? 'selecionada'
                    : ''
                }`}
                onClick={() =>
                  setMomentoPagamento('antecipado')
                }
                aria-pressed={
                  momentoPagamento === 'antecipado'
                }
              >
                Pagamento antecipado
              </button>

              <button
                className={`pdv-opcao ${
                  momentoPagamento === 'recebimento'
                    ? 'selecionada'
                    : ''
                }`}
                onClick={() =>
                  setMomentoPagamento('recebimento')
                }
                aria-pressed={
                  momentoPagamento === 'recebimento'
                }
              >
                {tipo === 'entrega'
                  ? 'Pagamento na entrega'
                  : 'Pagamento na retirada'}
              </button>
            </div>
          )}
        </section>

        <section className="finalizacao-section">
          <h3>Resumo do pedido</h3>

          <div className="finalizacao-resumo">
            {carrinho.map((item) => (
              <article
                key={item.chave}
                className="finalizacao-item"
              >
                <div className="finalizacao-item-header">
                  <strong>
                    {item.quantidade}× {item.nome}
                  </strong>

                  <strong>
                    {formatCurrency(
                      item.precoUnitarioCentavos *
                      item.quantidade
                    )}
                  </strong>
                </div>

                {item.opcoes.map((opcao) => (
                  <p
                    key={`${opcao.grupoId}-${opcao.opcaoId}`}
                  >
                    {opcao.grupoNome}: {opcao.nome}
                  </p>
                ))}

                {item.observacao && (
                  <p className="pdv-item-observacao">
                    Obs.: {item.observacao}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>

        <p className="finalizacao-aviso">
          Registro de pedidos em desenvolvimento.
          Nenhuma venda será registrada nesta etapa.
        </p>
      </div>

      <footer className="pdv-modal-footer">
        <div className="pdv-subtotal">
          <span>Subtotal</span>
          <strong>{formatCurrency(subtotal)}</strong>
        </div>

        {tipo === 'entrega' && (
          <div className="pdv-subtotal">
            <span>Taxa de entrega</span>
            <strong className="finalizacao-taxa">
              A definir
            </strong>
          </div>
        )}

        <div className="pdv-total">
          <span>
            {tipo === 'entrega' ? 'Total parcial' : 'Total'}
          </span>

          <strong>{formatCurrency(subtotal)}</strong>
        </div>

        <button className="pdv-primary" disabled>
          Confirmar pedido
        </button>

        <button
          className="pdv-limpar"
          onClick={onFechar}
        >
          <ArrowLeft size={18} />
          Voltar ao carrinho
        </button>
      </footer>
    </dialog>
  )
}

export default FinalizacaoPedido