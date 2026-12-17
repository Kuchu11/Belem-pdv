import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Plus,
  Search,
  LayoutGrid,
  Pencil,
  ToggleLeft,
  ToggleRight,
  X,
  Save
} from 'lucide-react'
import {
  observarCategorias,
  cadastrarCategoria,
  editarCategoria,
  alterarStatusCategoria
} from '../services/categorias'
import './Categorias.css'

function Categorias() {
  const [categorias, setCategorias] = useState([])
  const [pesquisa, setPesquisa] = useState('')
  const [nome, setNome] = useState('')
  const [editando, setEditando] = useState(null)
  const [formAberto, setFormAberto] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    return observarCategorias(
      (dados) => {
        setCategorias(dados)
        setCarregando(false)
      },
      () => {
        setErro('Não foi possível carregar as categorias.')
        setCarregando(false)
      }
    )
  }, [])

  const categoriasFiltradas = categorias.filter((categoria) =>
    categoria.nome.toLocaleLowerCase('pt-BR').includes(
      pesquisa.toLocaleLowerCase('pt-BR').trim()
    )
  )

  const totalAtivas = categorias.filter(
    (categoria) => categoria.ativo
  ).length

  const totalInativas = categorias.length - totalAtivas

  function novaCategoria() {
    setNome('')
    setEditando(null)
    setErro('')
    setFormAberto(true)
  }

  function abrirEdicao(categoria) {
    setNome(categoria.nome)
    setEditando(categoria.id)
    setErro('')
    setFormAberto(true)
  }

  function fecharFormulario() {
    setNome('')
    setEditando(null)
    setFormAberto(false)
  }

  async function salvarCategoria(event) {
    event.preventDefault()

    if (salvando) return

    const nomeFormatado = nome.trim()

    if (!nomeFormatado) {
      setErro('Informe o nome da categoria.')
      return
    }

    const duplicada = categorias.some(
      (categoria) =>
        categoria.id !== editando &&
        categoria.nome.toLocaleLowerCase('pt-BR') ===
          nomeFormatado.toLocaleLowerCase('pt-BR')
    )

    if (duplicada) {
      setErro('Já existe uma categoria com esse nome.')
      return
    }

    setSalvando(true)
    setErro('')

    try {
      if (editando) {
        await editarCategoria(editando, nomeFormatado)
      } else {
        await cadastrarCategoria(nomeFormatado)
      }

      fecharFormulario()
    } catch {
      setErro('Não foi possível salvar a categoria.')
    } finally {
      setSalvando(false)
    }
  }

  async function alterarStatus(categoria) {
    if (salvando) return

    setSalvando(true)
    setErro('')

    try {
      await alterarStatusCategoria(
        categoria.id,
        !categoria.ativo,
        categoria.nome
      )
    } catch {
      setErro('Não foi possível alterar a situação da categoria.')
    } finally {
      setSalvando(false)
    }
  }

  return (
    <main className="categorias-page">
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
            <h1>Categorias</h1>
            <p>Gerencie as categorias do cardápio</p>
          </div>
        </div>

        <button
          className="categorias-primary"
          onClick={novaCategoria}
          disabled={salvando}
        >
          <Plus size={20} />
          Nova categoria
        </button>
      </header>

      <section className="categorias-resumo">
        <div className="categorias-stat">
          <span>Total de categorias</span>
          <strong>{categorias.length}</strong>
        </div>

        <div className="categorias-stat">
          <span>Ativas</span>
          <strong className="categorias-verde">
            {totalAtivas}
          </strong>
        </div>

        <div className="categorias-stat">
          <span>Inativas</span>
          <strong className="categorias-inativo">
            {totalInativas}
          </strong>
        </div>
      </section>

      <div className="categorias-search">
        <Search size={20} />

        <input
          type="search"
          aria-label="Pesquisar categoria"
          placeholder="Pesquisar categoria..."
          value={pesquisa}
          onChange={(event) => setPesquisa(event.target.value)}
        />
      </div>

      {erro && (
        <div className="categorias-erro" role="alert">
          {erro}
        </div>
      )}

      {formAberto && (
        <section className="categorias-form-container">
          <div className="categorias-form-header">
            <h2>
              {editando ? 'Editar categoria' : 'Nova categoria'}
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
            onSubmit={salvarCategoria}
          >
            <label htmlFor="nomeCategoria">
              Nome da categoria
            </label>

            <input
              id="nomeCategoria"
              type="text"
              placeholder="Ex.: Quentinhas"
              value={nome}
              maxLength={80}
              onChange={(event) => setNome(event.target.value)}
              disabled={salvando}
              required
            />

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
                {salvando ? 'Salvando...' : 'Salvar categoria'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="categorias-lista">
        {carregando ? (
          <div className="categorias-empty">
            Carregando categorias...
          </div>
        ) : categoriasFiltradas.length === 0 ? (
          <div className="categorias-empty">
            <LayoutGrid size={36} />

            <h3>
              {pesquisa
                ? 'Nenhuma categoria encontrada'
                : 'Nenhuma categoria cadastrada'}
            </h3>

            <p>
              {pesquisa
                ? 'Tente pesquisar outro nome.'
                : 'Cadastre sua primeira categoria para começar.'}
            </p>
          </div>
        ) : (
          categoriasFiltradas.map((categoria) => (
            <article
              className="categorias-item"
              key={categoria.id}
            >
              <div className="categorias-item-icon">
                <LayoutGrid size={22} />
              </div>

              <div className="categorias-item-info">
                <h3>{categoria.nome}</h3>

                <span
                  className={
                    categoria.ativo
                      ? 'categorias-verde'
                      : 'categorias-inativo'
                  }
                >
                  {categoria.ativo ? 'Ativa' : 'Inativa'}
                </span>
              </div>

              <button
                className="categorias-icon-button"
                onClick={() => abrirEdicao(categoria)}
                disabled={salvando}
                aria-label={`Editar ${categoria.nome}`}
              >
                <Pencil size={19} />
              </button>

              <button
                className={`categorias-toggle ${
                  categoria.ativo ? 'ativo' : ''
                }`}
                onClick={() => alterarStatus(categoria)}
                disabled={salvando}
                aria-label={`Alterar situação de ${categoria.nome}`}
                aria-pressed={categoria.ativo}
              >
                {categoria.ativo ? (
                  <ToggleRight size={32} />
                ) : (
                  <ToggleLeft size={32} />
                )}
              </button>
            </article>
          ))
        )}
      </section>
    </main>
  )
}

export default Categorias