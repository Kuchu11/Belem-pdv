import ImpressaoPedido from '../components/ImpressaoPedido'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Search,
  Plus,
  Minus,
  ShoppingCart,
  Trash2,
  Utensils,
  X,
  ArrowRight,
  ArrowLeft,
  Armchair,
  ClipboardList,
  CheckCircle2
} from 'lucide-react'
import { observarProdutos } from '../services/produtos'
import { observarCategorias } from '../services/categorias'
import { registrarLancamento } from '../services/lancamentos'
import formatCurrency from '../utils/formatCurrency'
import ModalProduto from '../components/ModalProduto'
import ComandaPdv from '../components/ComandaPdv'
import ConsumoComanda from '../components/ConsumoComanda'
import FinalizacaoPedido from '../components/FinalizacaoPedido'
import './Pdv.css'

function PdvCatalogo({ comanda = null }) {
  const registrandoRef = useRef(false)

  const [produtos, setProdutos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [pesquisa, setPesquisa] = useState('')
  const [categoriaSelecionada, setCategoriaSelecionada] =
    useState('')
  const [produtoSelecionado, setProdutoSelecionado] =
    useState(null)
  const [carrinho, setCarrinho] = useState([])
  const [carrinhoAberto, setCarrinhoAberto] = useState(false)
  const [finalizacaoAberta, setFinalizacaoAberta] =
    useState(false)
  const [carregandoProdutos, setCarregandoProdutos] =
    useState(true)
  const [carregandoCategorias, setCarregandoCategorias] =
    useState(true)
  const [erroProdutos, setErroProdutos] = useState('')
  const [erroCategorias, setErroCategorias] = useState('')
  const [erroCarrinho, setErroCarrinho] = useState('')
  const [registrando, setRegistrando] = useState(false)
  const [mensagem, setMensagem] = useState('')
  const [pedidoImpressao, setPedidoImpressao] = useState(null)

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

  const modoComanda = Boolean(comanda)

  const numeroMesa = modoComanda
    ? String(comanda.mesaNumero).padStart(2, '0')
    : ''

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

  const consumoRegistrado = comanda?.totalCentavos || 0
  const itensRegistrados = comanda?.totalItens || 0
  const totalPrevisto = consumoRegistrado + subtotal

  function adicionarProduto(item) {
    if (registrandoRef.current) return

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

    const existente = carrinho.find(
      (produto) => produto.chave === chave
    )

    if (
      item.quantidade > 100 ||
      (existente &&
        existente.quantidade + item.quantidade > 100)
    ) {
      setErroCarrinho(
        'O limite é de 100 unidades por item.'
      )
      setProdutoSelecionado(null)
      return
    }

    if (!existente && carrinho.length >= 30) {
      setErroCarrinho(
        'O limite é de 30 itens diferentes por lançamento.'
      )
      setProdutoSelecionado(null)
      return
    }

    setCarrinho((anterior) => {
      const encontrado = anterior.find(
        (produto) => produto.chave === chave
      )

      if (encontrado) {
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
    setMensagem('')
    setProdutoSelecionado(null)
    setPesquisa('')
  }

  function alterarQuantidade(chave, quantidade) {
    if (registrandoRef.current) return

    setCarrinho((anterior) =>
      anterior
        .map((item) =>
          item.chave === chave
            ? {
                ...item,
                quantidade: Math.min(
                  100,
                  item.quantidade + quantidade
                )
              }
            : item
        )
        .filter((item) => item.quantidade > 0)
    )
  }

  function removerItem(chave) {
    if (registrandoRef.current) return

    setCarrinho((anterior) =>
      anterior.filter((item) => item.chave !== chave)
    )
  }

  function limparCarrinho() {
    if (registrandoRef.current) return

    if (window.confirm('Deseja limpar os itens do carrinho?')) {
      setCarrinho([])
      setCarrinhoAberto(false)
      setErroCarrinho('')
    }
  }

  function selecionarProduto(produto) {
    if (registrandoRef.current) return

    setErroCarrinho('')
    setMensagem('')
    setProdutoSelecionado(produto)
  }

  function confirmarRetorno(event) {
    if (registrandoRef.current) {
      event.preventDefault()
      return
    }

    if (
      carrinho.length > 0 &&
      !window.confirm(
        'Existem itens ainda não registrados. Deseja sair mesmo assim?'
      )
    ) {
      event.preventDefault()
    }
  }

  function abrirFinalizacao() {
    if (
      modoComanda ||
      carrinho.length === 0 ||
      carregando ||
      erroProdutos ||
      erroCategorias ||
      registrandoRef.current
    ) return

    setErroCarrinho('')
    setFinalizacaoAberta(true)
  }

  async function lancarItens() {
    if (
      !comanda ||
      comanda.status !== 'aberta' ||
      carrinho.length === 0 ||
      registrandoRef.current
    ) return

    const confirmar = window.confirm(
      `Registrar ${totalItens} item(ns) na Mesa ${numeroMesa}, no valor de ${formatCurrency(subtotal)}?`
    )

    if (!confirmar) return

    registrandoRef.current = true
    setRegistrando(true)
    setErroCarrinho('')
    setMensagem('')

    try {
      await registrarLancamento(
        comanda.id,
        carrinho
      )

      setCarrinho([])
      setCarrinhoAberto(false)

      setMensagem(
        `Consumo de ${formatCurrency(subtotal)} registrado com sucesso na Mesa ${numeroMesa}.`
      )
    } catch (error) {
      setErroCarrinho(
        error.code
          ? 'Não foi possível registrar o consumo. Confira a conexão e o histórico antes de tentar novamente.'
          : error.message
      )
    } finally {
      registrandoRef.current = false
      setRegistrando(false)
    }
  }

  return (
    <main className="pdv-page" aria-busy={registrando}>
      <section className="pdv-catalogo">
        {pedidoImpressao && !modoComanda && (
  <section className="impressao-venda-finalizada">
    <div className="impressao-venda-sucesso">
      <CheckCircle2 size={32} />

      <h3>Pedido registrado com sucesso!</h3>

      <p>
        Pedido #{pedidoImpressao.slice(-6).toUpperCase()}
      </p>
    </div>

    <ImpressaoPedido
      pedidoId={pedidoImpressao}
      status="recebido"
    />

    <button
      type="button"
      className="pdv-limpar"
      onClick={() => setPedidoImpressao(null)}
    >
      <X size={18} />
      Fechar
    </button>
  </section>
)}
        {modoComanda && (
          <>
            <div className="pdv-comanda-banner">
              <Link
                to="/mesas"
                className="pdv-icon-button"
                onClick={confirmarRetorno}
                aria-label="Voltar às mesas"
              >
                <ArrowLeft size={22} />
              </Link>

              <div className="pdv-comanda-identificacao">
                <Armchair size={25} />

                <div>
                  <strong>Mesa {numeroMesa}</strong>
                  <span>Comanda aberta</span>
                </div>
              </div>

              <div className="pdv-comanda-consumo">
                <span>Consumo registrado</span>

                <strong>
                  {formatCurrency(consumoRegistrado)}
                </strong>
              </div>
            </div>

            <ConsumoComanda comandaId={comanda.id} />
          </>
        )}

        {mensagem && (
          <div className="pdv-sucesso" role="status">
            <CheckCircle2 size={20} />

            <span>{mensagem}</span>

            <button
              onClick={() => setMensagem('')}
              aria-label="Fechar mensagem"
            >
              <X size={18} />
            </button>
          </div>
        )}

        <div className="pdv-catalogo-header">
          <div>
            <h1>
              {modoComanda
                ? `Atendimento — Mesa ${numeroMesa}`
                : 'Ponto de venda'}
            </h1>

            <p>
              {modoComanda
                ? 'Selecione os novos produtos da comanda'
                : 'Selecione os produtos para iniciar o pedido'}
            </p>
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

        {(erroProdutos || erroCategorias ||
          (erroCarrinho && !carrinhoAberto)) && (
          <div className="pdv-erro" role="alert">
            {[
              erroProdutos,
              erroCategorias,
              !carrinhoAberto ? erroCarrinho : ''
            ].filter(Boolean).join(' ')}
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

            <p>
              Verifique a pesquisa ou a categoria selecionada.
            </p>
          </div>
        ) : (
          <div className="pdv-produtos-grid">
            {produtosFiltrados.map((produto) => (
              <button
                key={produto.id}
                className="pdv-produto"
                onClick={() => selecionarProduto(produto)}
                disabled={registrando}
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
          disabled={registrando}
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
              {modoComanda
                ? <ClipboardList size={22} />
                : <ShoppingCart size={22} />}

              {modoComanda
                ? `Mesa ${numeroMesa} — Novos itens`
                : 'Pedido atual'}
            </h2>

            <p>{totalItens} item(ns) no carrinho</p>
          </div>

          <button
            className="pdv-icon-button pdv-fechar-carrinho"
            onClick={() => setCarrinhoAberto(false)}
            aria-label="Fechar carrinho"
            disabled={registrando}
          >
            <X size={22} />
          </button>
        </header>

        {modoComanda && (
          <div className="pdv-consumo-anterior">
            <span>Consumo registrado anteriormente</span>

            <strong>
              {formatCurrency(consumoRegistrado)}
            </strong>

            <span>
              {itensRegistrados} item(ns) registrados
            </span>
          </div>
        )}

        <div className="pdv-carrinho-itens" data-pedido={carrinho.length > 0}>
          {carrinho.length === 0 ? (
            <div className="pdv-carrinho-vazio">
              <ShoppingCart size={48} />

              <h3>
                {modoComanda
                  ? 'Nenhum novo item'
                  : 'Seu carrinho está vazio'}
              </h3>

              <p>
                Adicione produtos para continuar o atendimento.
              </p>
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
                    disabled={registrando}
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
                      disabled={registrando}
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
                      disabled={
                        registrando || item.quantidade >= 100
                      }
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
          {erroCarrinho && carrinhoAberto && (
            <div className="pdv-erro" role="alert">
              {erroCarrinho}
            </div>
          )}

          <div className="pdv-subtotal">
            <span>
              {modoComanda ? 'Novos itens' : 'Subtotal'}
            </span>

            <strong>{formatCurrency(subtotal)}</strong>
          </div>

          <div className="pdv-total">
            <span>
              {modoComanda ? 'Total previsto' : 'Total'}
            </span>

            <strong>
              {registrando
                ? '—'
                : formatCurrency(totalPrevisto)}
            </strong>
          </div>

          <button
            className="pdv-primary"
            onClick={
              modoComanda ? lancarItens : abrirFinalizacao
            }
            disabled={
              carrinho.length === 0 ||
              registrando ||
              carregando ||
              Boolean(erroProdutos || erroCategorias)
            }
          >
            {registrando
              ? 'Registrando...'
              : modoComanda
                ? 'Lançar itens na comanda'
                : 'Finalizar pedido'}

            <ArrowRight size={20} />
          </button>

          <button
            className="pdv-limpar"
            onClick={limparCarrinho}
            disabled={
              carrinho.length === 0 || registrando
            }
          >
            <Trash2 size={17} />

            {modoComanda
              ? 'Limpar novos itens'
              : 'Limpar pedido'}
          </button>

          {modoComanda && (
            <Link
              className="pdv-limpar"
              to="/mesas"
              onClick={confirmarRetorno}
              aria-disabled={registrando}
            >
              <ArrowLeft size={17} />
              Voltar às mesas
            </Link>
          )}
        </footer>
      </aside>

      <button
        className="pdv-mobile-cart"
        onClick={() => setCarrinhoAberto(true)}
        aria-expanded={carrinhoAberto}
      >
        <ShoppingCart size={22} />

        <div>
          <strong>
            {modoComanda
              ? `Mesa ${numeroMesa} — Ver itens`
              : 'Ver carrinho'}
          </strong>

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

     {finalizacaoAberta && !modoComanda && (
  <FinalizacaoPedido
    carrinho={carrinho}
    subtotal={subtotal}
    onFechar={() => setFinalizacaoAberta(false)}
    onConfirmado={(pedidoId) => {
      setCarrinho([])
      setCarrinhoAberto(false)
      setFinalizacaoAberta(false)
      setErroCarrinho('')
      setPedidoImpressao(pedidoId)
    }}
  />
)}
    </main>
  )
}

function Pdv() {
  const [parametros] = useSearchParams()
  const comandaId = parametros.get('comanda')

  if (comandaId === null) {
    return <PdvCatalogo key="pedido-avulso" />
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(comandaId)) {
    return (
      <div className="pdv-comanda-estado">
        <h2>Comanda inválida</h2>

        <Link className="pdv-primary" to="/mesas">
          Voltar às mesas
        </Link>
      </div>
    )
  }

  return (
    <ComandaPdv
      key={comandaId}
      comandaId={comandaId}
    >
      {(comanda) => (
        <PdvCatalogo
          key={comanda.id}
          comanda={comanda}
        />
      )}
    </ComandaPdv>
  )
}

export default Pdv