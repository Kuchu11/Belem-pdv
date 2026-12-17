import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Plus,
  Search,
  Utensils,
  Pencil,
  ToggleLeft,
  ToggleRight,
  X,
  Save
} from 'lucide-react'
import {
  observarProdutos,
  cadastrarProduto,
  editarProduto,
  alterarStatusProduto
} from '../services/produtos'
import { observarCategorias } from '../services/categorias'
import formatCurrency from '../utils/formatCurrency'
import './Categorias.css'
import './Produtos.css'

function Produtos() {
  const [produtos, setProdutos] = useState([])
  const [categorias, setCategorias] = useState([])
  const [pesquisa, setPesquisa] = useState('')
  const [filtroCategoria, setFiltroCategoria] = useState('')
  const [nome, setNome] = useState('')
  const [categoriaId, setCategoriaId] = useState('')
  const [preco, setPreco] = useState('')
  const [editando, setEditando] = useState(null)
  const [formAberto, setFormAberto] = useState(false)
  const [carregandoProdutos, setCarregandoProdutos] = useState(true)
  const [carregandoCategorias, setCarregandoCategorias] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [erroProdutos, setErroProdutos] = useState('')
  const [erroCategorias, setErroCategorias] = useState('')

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

  const carregando = carregandoProdutos || carregandoCategorias

  const categoriasAtivas = categorias.filter(
    (categoria) => categoria.ativo
  )

  const categoriasFormulario = categorias.filter(
    (categoria) =>
      categoria.ativo || categoria.id === categoriaId
  )

  function nomeCategoria(id) {
    return categorias.find(
      (categoria) => categoria.id === id
    )?.nome || 'Categoria não encontrada'
  }

  function produtoDisponivel(produto) {
    return produto.ativo && categorias.some(
      (categoria) =>
        categoria.id === produto.categoriaId && categoria.ativo
    )
  }

  const produtosFiltrados = produtos.filter((produto) => {
    const correspondeNome = produto.nome
      .toLocaleLowerCase('pt-BR')
      .includes(pesquisa.trim().toLocaleLowerCase('pt-BR'))

    const correspondeCategoria =
      !filtroCategoria ||
      produto.categoriaId === filtroCategoria

    return correspondeNome && correspondeCategoria
  })

  const totalDisponiveis = produtos.filter(
    produtoDisponivel
  ).length

  const totalIndisponiveis =
    produtos.length - totalDisponiveis

  function novoProduto() {
    setNome('')
    setCategoriaId('')
    setPreco('')
    setEditando(null)
    setErro('')
    setFormAberto(true)
  }

  function abrirEdicao(produto) {
    setNome(produto.nome)
    setCategoriaId(produto.categoriaId)
    setPreco(
      (produto.precoCentavos / 100)
        .toFixed(2)
        .replace('.', ',')
    )
    setEditando(produto.id)
    setErro('')
    setFormAberto(true)
  }

  function fecharFormulario() {
    setNome('')
    setCategoriaId('')
    setPreco('')
    setEditando(null)
    setFormAberto(false)
    setErro('')
  }

  async function salvarProduto(event) {
    event.preventDefault()

    if (salvando) return

    const nomeFormatado = nome.trim()
    const precoFormatado = preco.trim()

    if (!nomeFormatado) {
      setErro('Informe o nome do produto.')
      return
    }

    const categoria = categorias.find(
      (item) => item.id === categoriaId
    )

    if (!categoria || (!categoria.ativo && !editando)) {
      setErro('Selecione uma categoria válida.')
      return
    }

    if (!/^\d{1,5}([,.]\d{1,2})?$/.test(precoFormatado)) {
      setErro('Informe um preço válido. Ex.: 17,50.')
      return
    }

    const [reais, centavos = ''] = precoFormatado.split(/[,.]/)

    const precoCentavos =
      Number(reais) * 100 +
      Number(centavos.padEnd(2, '0'))

    const duplicado = produtos.some(
      (produto) =>
        produto.id !== editando &&
        produto.categoriaId === categoriaId &&
        produto.nome.toLocaleLowerCase('pt-BR') ===
          nomeFormatado.toLocaleLowerCase('pt-BR')
    )

    if (duplicado) {
      setErro('Já existe um produto com esse nome nesta categoria.')
      return
    }

    const produto = {
      nome: nomeFormatado,
      categoriaId,
      precoCentavos
    }

    setSalvando(true)
    setErro('')

    try {
      if (editando) {
        await editarProduto(editando, produto)
      } else {
        await cadastrarProduto(produto)
      }

      fecharFormulario()
    } catch {
      setErro('Não foi possível salvar o produto.')
    } finally {
      setSalvando(false)
    }
  }

  async function alterarStatus(produto) {
    if (salvando) return

    setSalvando(true)
    setErro('')

    try {
      await alterarStatusProduto(
        produto.id,
        !produto.ativo,
        produto.nome
      )
    } catch {
      setErro('Não foi possível alterar a disponibilidade.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <main className="categorias-page produtos-page">
      <header className="categorias-header">
        <div className="categorias-heading">
          <Link
            to="/administracao"
            className="categorias-voltar"
            aria-label="Voltar"
          >
            <ArrowLeft size={22} />
          </Link>

          <div>
            <h1>Produtos</h1>
            <p>Gerencie os produtos do cardápio</p>
          </div>
        </div>

        <button
          className="categorias-primary"
          onClick={novoProduto}
          disabled={
            salvando ||
            carregando ||
            categoriasAtivas.length === 0 ||
            Boolean(erroProdutos || erroCategorias)
          }
        >
          <Plus size={20} />
          Novo produto
        </button>
      </header>

      <section className="categorias-resumo">
        <div className="categorias-stat">
          <span>Total de produtos</span>
          <strong>{produtos.length}</strong>
        </div>

        <div className="categorias-stat">
          <span>Disponíveis</span>
          <strong className="categorias-verde">
            {totalDisponiveis}
          </strong>
        </div>

        <div className="categorias-stat">
          <span>Indisponíveis</span>
          <strong className="categorias-inativo">
            {totalIndisponiveis}
          </strong>
        </div>
      </section>

      <div className="produtos-filtros">
        <div className="categorias-search">
          <Search size={20} />

          <input
            type="search"
            placeholder="Pesquisar produto..."
            aria-label="Pesquisar produto"
            value={pesquisa}
            onChange={(event) => setPesquisa(event.target.value)}
          />
        </div>

        <select
          className="produtos-select"
          aria-label="Filtrar por categoria"
          value={filtroCategoria}
          onChange={(event) =>
            setFiltroCategoria(event.target.value)
          }
        >
          <option value="">Todas as categorias</option>

          {categorias.map((categoria) => (
            <option
              key={categoria.id}
              value={categoria.id}
            >
              {categoria.nome}
            </option>
          ))}
        </select>
      </div>

      {(!carregando && !erroCategorias &&
        categoriasAtivas.length === 0) && (
        <div className="produtos-aviso">
          Cadastre ou ative uma categoria antes de adicionar produtos.

          <Link to="/administracao/categorias">
            Gerenciar categorias
          </Link>
        </div>
      )}

      {(erro || erroProdutos || erroCategorias) && (
        <div className="categorias-erro" role="alert">
          {[erro, erroProdutos, erroCategorias]
            .filter(Boolean)
            .join(' ')}
        </div>
      )}

      {formAberto && (
        <section className="categorias-form-container">
          <div className="categorias-form-header">
            <h2>
              {editando ? 'Editar produto' : 'Novo produto'}
            </h2>

            <button
              className="categorias-icon-button"
              onClick={fecharFormulario}
              disabled={salvando}
              aria-label="Fechar formulário"
            >
              <X size={20} />
            </button>
          </div>

          <form
            className="categorias-form"
            onSubmit={salvarProduto}
          >
            <div className="produtos-campo">
              <label htmlFor="nomeProduto">
                Nome do produto
              </label>

              <input
                id="nomeProduto"
                type="text"
                placeholder="Ex.: Quentinha"
                value={nome}
                maxLength={120}
                onChange={(event) =>
                  setNome(event.target.value)
                }
                disabled={salvando}
                required
              />
            </div>

            <div className="produtos-form-grid">
              <div className="produtos-campo">
                <label htmlFor="categoriaProduto">
                  Categoria
                </label>

                <select
                  id="categoriaProduto"
                  className="produtos-select"
                  value={categoriaId}
                  onChange={(event) =>
                    setCategoriaId(event.target.value)
                  }
                  disabled={salvando}
                  required
                >
                  <option value="">
                    Selecione uma categoria
                  </option>

                  {categoriasFormulario.map((categoria) => (
                    <option
                      key={categoria.id}
                      value={categoria.id}
                    >
                      {categoria.nome}
                      {!categoria.ativo ? ' (Inativa)' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="produtos-campo">
                <label htmlFor="precoProduto">
                  Preço (R$)
                </label>

                <input
                  id="precoProduto"
                  type="text"
                  inputMode="decimal"
                  placeholder="0,00"
                  value={preco}
                  onChange={(event) =>
                    setPreco(event.target.value)
                  }
                  disabled={salvando}
                  required
                />
              </div>
            </div>

            <div className="categorias-form-actions">
              <button
                type="button"
                className="categorias-secondary"
                onClick={fecharFormulario}
                disabled={salvando}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="categorias-primary"
                disabled={salvando}
              >
                <Save size={18} />
                {salvando ? 'Salvando...' : 'Salvar produto'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="categorias-lista">
        {carregando ? (
          <div className="categorias-empty">
            Carregando produtos...
          </div>
        ) : erroProdutos || erroCategorias ? (
          <div className="categorias-empty">
            Não foi possível carregar o catálogo.
          </div>
        ) : produtosFiltrados.length === 0 ? (
          <div className="categorias-empty">
            <Utensils size={36} />

            <h3>
              {pesquisa || filtroCategoria
                ? 'Nenhum produto encontrado'
                : 'Nenhum produto cadastrado'}
            </h3>

            <p>
              {pesquisa || filtroCategoria
                ? 'Altere os filtros da pesquisa.'
                : 'Cadastre seu primeiro produto para começar.'}
            </p>
          </div>
        ) : (
          produtosFiltrados.map((produto) => (
            <article
              className="categorias-item produtos-item"
              key={produto.id}
            >
              <div className="categorias-item-icon">
                <Utensils size={22} />
              </div>

              <div className="categorias-item-info">
                <h3>{produto.nome}</h3>

                <p className="produtos-categoria">
                  {nomeCategoria(produto.categoriaId)}
                </p>

                <span
                  className={
                    produtoDisponivel(produto)
                      ? 'categorias-verde'
                      : 'categorias-inativo'
                  }
                >
                  {produtoDisponivel(produto)
                    ? 'Disponível'
                    : produto.ativo
                      ? 'Categoria inativa'
                      : 'Indisponível'}
                </span>
              </div>

              <strong className="produtos-preco">
                {formatCurrency(produto.precoCentavos)}
              </strong>

              <div className="produtos-item-actions">
                <Link
                to={`/administracao/produtos/${produto.id}/opcoes`}
                className="produtos-opcoes-link"
>
                 Configurar opções
                </Link>
                <button
                  className="categorias-icon-button"
                  onClick={() => abrirEdicao(produto)}
                  disabled={salvando}
                  aria-label={`Editar ${produto.nome}`}
                >
                  <Pencil size={19} />
                </button>

                <button
                  className={`categorias-toggle ${
                    produto.ativo ? 'ativo' : ''
                  }`}
                  onClick={() => alterarStatus(produto)}
                  disabled={salvando}
                  aria-label={`Alterar situação de ${produto.nome}`}
                  aria-pressed={produto.ativo}
                >
                  {produto.ativo ? (
                    <ToggleRight size={32} />
                  ) : (
                    <ToggleLeft size={32} />
                  )}
                </button>
              </div>
            </article>
          ))
        )}
      </section>
    </main>
  )
}

export default Produtos