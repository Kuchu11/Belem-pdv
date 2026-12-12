import { useEffect, useState } from 'react'
import {
  Search,
  Plus,
  Minus,
  ShoppingCart,
  Trash2,
  Utensils,
  X,
  ArrowRight
} from 'lucide-react'
import { observarProdutos } from '../services/produtos'
import { observarCategorias } from '../services/categorias'
import formatCurrency from '../utils/formatCurrency'
import ModalProduto from '../components/ModalProduto'
import './Pdv.css'

function Pdv() {
  const [produtos, setProdutos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [pesquisa, setPesquisa] = useState('')
  const [categoriaSelecionada, setCategoriaSelecionada] =
    useState('')
  const [produtoSelecionado, setProdutoSelecionado] =
    useState(null)
  const [carrinho, setCarrinho] = useState([])
  const [carrinhoAberto, setCarrinhoAberto] = useState(false)
  const [carregandoProdutos, setCarregandoProdutos] =
    useState(true)
  const [carregandoCategorias, setCarregandoCategorias] =
    useState(true)
  const [erroProdutos, setErroProdutos] = useState('')
  const [erroCategorias, setErroCategorias] = useState('')
  const [erroCarrinho, setErroCarrinho] = useState('')

  useEffect(() => {
    const cancelarProdutos = observarProdutos(
      (dados) => {
        setProdutos(dados)
        setCarregandoProdutos(false)
        setErroProdutos('')
      },
      () => {
        setErroProdutos('Não foi possível carregar os produtos.')
        setCarregandoProdutos(false)
      }
    )

    const cancelarCategorias = observarCategorias(
      (dados) => {
        setCategorias(dados)
        setCarregandoCategorias(false)
        setErroCategorias('')
      },
      () => {
        setErroCategorias('Não foi possível carregar as categorias.')
        setCarregandoCategorias(false)
      }
    )

    return () => {
      cancelarProdutos()
      cancelarCategorias()
    }
  }, [])

  const carregando =
    carregandoProdutos || carregandoCategorias

  const categoriasAtivas = categorias.filter(
    (categoria) => categoria.ativo
  )

  const produtosDisponiveis = produtos.filter(
    (produto) =>
      produto.ativo &&
      categoriasAtivas.some(
        (categoria) => categoria.id === produto.categoriaId
      )
  )

  const filtroAtual = categoriasAtivas.some(
    (categoria) => categoria.id === categoriaSelecionada
  ) ? categoriaSelecionada : ''

  const produtosFiltrados = produtosDisponiveis.filter(
    (produto) => {
      const correspondePesquisa = produto.nome
        .toLocaleLowerCase('pt-BR')
        .includes(pesquisa.trim().toLocaleLowerCase('pt-BR'))

      const correspondeCategoria =
        !filtroAtual ||
        produto.categoriaId === filtroAtual

      return correspondePesquisa && correspondeCategoria
    }
  )

  const totalItens = carrinho.reduce(
    (total, item) => total + item.quantidade,
    0
  )

  const subtotal = carrinho.reduce(
    (total, item) =>
      total + item.precoUnitarioCentavos * item.quantidade,
    0
  )

  function adicionarProduto(item) {
    const produtoAtual = produtosDisponiveis.find(
      (produto) => produto.id === item.produtoId
    )

    if (
      erroProdutos ||
      erroCategorias ||
      !produtoAtual ||
      produtoAtual.precoCentavos !== item.precoBaseCentavos
    ) {
      setErroCarrinho(
        'O produto foi alterado. Selecione-o novamente.'
      )
      setProdutoSelecionado(null)
      return
    }

    const chave = JSON.stringify([
      item.produtoId,
      item.nome,
      item.precoBaseCentavos,
      item.opcoes,
      item.observacao
    ])

    setCarrinho((anterior) => {
      const existente = anterior.find(
        (produto) => produto.chave === chave
      )

      if (existente) {
        return anterior.map((produto) =>
          produto.chave === chave
            ? {
                ...produto,
                quantidade:
                  produto.quantidade + item.quantidade
              }
            : produto
        )
      }

      return [...anterior, { ...item, chave }]
    })

    setErroCarrinho('')
    setProdutoSelecionado(null)
    setPesquisa('')
  }

  function alterarQuantidade(chave, quantidade) {
    setCarrinho((anterior) =>
      anterior
        .map((item) =>
          item.chave === chave
            ? {
                ...item,
                quantidade: item.quantidade + quantidade
              }
            : item
        )
        .filter((item) => item.quantidade > 0)
    )
  }

  function removerItem(chave) {
    setCarrinho((anterior) =>
      anterior.filter((item) => item.chave !== chave)
    )
  }

  function limparCarrinho() {
    if (window.confirm('Deseja limpar o pedido atual?')) {
      setCarrinho([])
      setCarrinhoAberto(false)
    }
  }

  function selecionarProduto(produto) {
    setErroCarrinho('')
    setProdutoSelecionado(produto)
  }

  return (
    <main className="pdv-page">
      <section className="pdv-catalogo">
        <div className="pdv-catalogo-header">
          <div>
            <h1>Ponto de venda</h1>
            <p>Selecione os produtos para iniciar o pedido</p>
          </div>

          <span className="pdv-produtos-total">
            {produtosDisponiveis.length} produtos
          </span>
        </div>

        <div className="pdv-search">
          <Search size={21} />

          <input
            type="search"
            placeholder="Pesquisar produto..."
            aria-label="Pesquisar produto"
            value={pesquisa}
            onChange={(event) =>
              setPesquisa(event.target.value)
            }
          />

          {pesquisa && (
            <button
              className="pdv-search-clear"
              onClick={() => setPesquisa('')}
              aria-label="Limpar pesquisa"
            >
              <X size={18} />
            </button>
          )}
        </div>

        <nav
          className="pdv-categorias"
          aria-label="Categorias do cardápio"
        >
          <button
            className={!filtroAtual ? 'ativa' : ''}
            onClick={() => setCategoriaSelecionada('')}
            aria-pressed={!filtroAtual}
          >
            Todos
          </button>

          {categoriasAtivas.map((categoria) => (
            <button
              key={categoria.id}
              className={
                filtroAtual === categoria.id ? 'ativa' : ''
              }
              onClick={() =>
                setCategoriaSelecionada(categoria.id)
              }
              aria-pressed={filtroAtual === categoria.id}
            >
              {categoria.nome}
            </button>
          ))}
        </nav>

        {(erroProdutos || erroCategorias || erroCarrinho) && (
          <div className="pdv-erro" role="alert">
            {[erroProdutos, erroCategorias, erroCarrinho]
              .filter(Boolean)
              .join(' ')}
          </div>
        )}

        {carregando ? (
          <div className="pdv-empty">
            Carregando cardápio...
          </div>
        ) : erroProdutos || erroCategorias ? (
          <div className="pdv-empty">
            Não foi possível carregar o cardápio.
          </div>
        ) : produtosFiltrados.length === 0 ? (
          <div className="pdv-empty">
            <Utensils size={42} />
            <h2>Nenhum produto encontrado</h2>
            <p>Verifique a pesquisa ou a categoria selecionada.</p>
          </div>
        ) : (
          <div className="pdv-produtos-grid">
            {produtosFiltrados.map((produto) => (
              <button
                key={produto.id}
                className="pdv-produto"
                onClick={() => selecionarProduto(produto)}
              >
                <div className="pdv-produto-imagem">
                  <Utensils size={36} />
                </div>

                <div className="pdv-produto-info">
                  <h3>{produto.nome}</h3>

                  <span>
                    {categoriasAtivas.find(
                      (categoria) =>
                        categoria.id === produto.categoriaId
                    )?.nome}
                  </span>
                </div>

                <div className="pdv-produto-footer">
                  <div>
                    <span>Preço base</span>

                    <strong>
                      {formatCurrency(produto.precoCentavos)}
                    </strong>
                  </div>

                  <div className="pdv-produto-add">
                    <Plus size={23} />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {carrinhoAberto && (
        <button
          className="pdv-carrinho-overlay"
          onClick={() => setCarrinhoAberto(false)}
          aria-label="Fechar carrinho"
        />
      )}

      <aside
        className={`pdv-carrinho ${
          carrinhoAberto ? 'aberto' : ''
        }`}
        aria-label="Pedido atual"
      >
        <header className="pdv-carrinho-header">
          <div>
            <h2>
              <ShoppingCart size={22} />
              Pedido atual
            </h2>

            <p>{totalItens} item(ns) no pedido</p>
          </div>

          <button
            className="pdv-icon-button pdv-fechar-carrinho"
            onClick={() => setCarrinhoAberto(false)}
            aria-label="Fechar carrinho"
          >
            <X size={22} />
          </button>
        </header>

        <div className="pdv-carrinho-itens">
          {carrinho.length === 0 ? (
            <div className="pdv-carrinho-vazio">
              <ShoppingCart size={48} />
              <h3>Seu carrinho está vazio</h3>
              <p>Adicione produtos para iniciar o pedido.</p>
            </div>
          ) : (
            carrinho.map((item) => (
              <article
                className="pdv-carrinho-item"
                key={item.chave}
              >
                <div className="pdv-item-heading">
                  <h3>{item.nome}</h3>

                  <button
                    className="pdv-remover"
                    onClick={() => removerItem(item.chave)}
                    aria-label={`Remover ${item.nome}`}
                  >
                    <Trash2 size={17} />
                  </button>
                </div>

                {item.opcoes.map((opcao) => (
                  <div
                    className="pdv-item-opcao"
                    key={`${opcao.grupoId}-${opcao.opcaoId}`}
                  >
                    <span>{opcao.nome}</span>

                    <span>
                      {opcao.precoAdicionalCentavos > 0
                        ? `+ ${formatCurrency(
                            opcao.precoAdicionalCentavos
                          )}`
                        : 'Incluso'}
                    </span>
                  </div>
                ))}

                {item.observacao && (
                  <p className="pdv-item-observacao">
                    Obs.: {item.observacao}
                  </p>
                )}

                <div className="pdv-item-footer">
                  <div className="pdv-contador">
                    <button
                      className="pdv-icon-button"
                      onClick={() =>
                        alterarQuantidade(item.chave, -1)
                      }
                      aria-label={`Diminuir ${item.nome}`}
                    >
                      <Minus size={16} />
                    </button>

                    <strong>{item.quantidade}</strong>

                    <button
                      className="pdv-icon-button"
                      onClick={() =>
                        alterarQuantidade(item.chave, 1)
                      }
                      aria-label={`Aumentar ${item.nome}`}
                    >
                      <Plus size={16} />
                    </button>
                  </div>

                  <strong>
                    {formatCurrency(
                      item.precoUnitarioCentavos *
                      item.quantidade
                    )}
                  </strong>
                </div>
              </article>
            ))
          )}
        </div>

        <footer className="pdv-carrinho-footer">
          <div className="pdv-subtotal">
            <span>Subtotal</span>
            <strong>{formatCurrency(subtotal)}</strong>
          </div>

          <div className="pdv-total">
            <span>Total</span>
            <strong>{formatCurrency(subtotal)}</strong>
          </div>

          <button className="pdv-primary" disabled>
            Finalizar pedido
            <ArrowRight size={20} />
          </button>

          <button
            className="pdv-limpar"
            onClick={limparCarrinho}
            disabled={carrinho.length === 0}
          >
            <Trash2 size={17} />
            Limpar pedido
          </button>
        </footer>
      </aside>

      <button
        className="pdv-mobile-cart"
        onClick={() => setCarrinhoAberto(true)}
        aria-expanded={carrinhoAberto}
      >
        <ShoppingCart size={22} />

        <div>
          <strong>Ver carrinho</strong>
          <span>{totalItens} item(ns)</span>
        </div>

        <strong>{formatCurrency(subtotal)}</strong>
      </button>

      {produtoSelecionado && (
        <ModalProduto
          key={produtoSelecionado.id}
          produto={produtoSelecionado}
          onFechar={() => setProdutoSelecionado(null)}
          onAdicionar={adicionarProduto}
        />
      )}
    </main>
  )
}

export default Pdv