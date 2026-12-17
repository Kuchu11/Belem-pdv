import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { doc, onSnapshot } from 'firebase/firestore'
import {
  ArrowLeft,
  Plus,
  Pencil,
  ToggleLeft,
  ToggleRight,
  Save,
  X,
  SlidersHorizontal
} from 'lucide-react'
import { db } from '../services/firebase'
import {
  observarGrupos,
  observarOpcoes,
  cadastrarGrupo,
  editarGrupo,
  alterarStatusGrupo,
  cadastrarOpcao,
  editarOpcao,
  alterarStatusOpcao
} from '../services/variacoes'
import formatCurrency from '../utils/formatCurrency'
import './Categorias.css'
import './Variacoes.css'

function GrupoOpcoes({
  produtoId,
  grupo,
  onEditar,
  onAlterarStatus,
  bloqueado
}) {
  const [opcoes, setOpcoes] = useState([])
  const [nome, setNome] = useState('')
  const [preco, setPreco] = useState('0,00')
  const [editando, setEditando] = useState(null)
  const [formAberto, setFormAberto] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [erroLeitura, setErroLeitura] = useState('')

  useEffect(() => {
    return observarOpcoes(
      produtoId,
      grupo.id,
      (dados) => {
        setOpcoes(dados)
        setCarregando(false)
        setErroLeitura('')
      },
      () => {
        setErroLeitura('Não foi possível carregar as opções.')
        setCarregando(false)
      }
    )
  }, [produtoId, grupo.id])

  function novaOpcao() {
    setNome('')
    setPreco('0,00')
    setEditando(null)
    setErro('')
    setFormAberto(true)
  }

  function abrirEdicao(opcao) {
    setNome(opcao.nome)
    setPreco(
      (opcao.precoAdicionalCentavos / 100)
        .toFixed(2)
        .replace('.', ',')
    )
    setEditando(opcao.id)
    setErro('')
    setFormAberto(true)
  }

  function fecharFormulario() {
    setFormAberto(false)
    setEditando(null)
    setNome('')
    setPreco('0,00')
    setErro('')
  }

  async function salvarOpcao(event) {
    event.preventDefault()

    if (salvando || bloqueado) return

    const nomeFormatado = nome.trim()
    const precoFormatado = preco.trim()

    if (!nomeFormatado) {
      setErro('Informe o nome da opção.')
      return
    }

    if (!/^\d{1,5}([,.]\d{1,2})?$/.test(precoFormatado)) {
      setErro('Informe um valor válido.')
      return
    }

    const duplicada = opcoes.some(
      (opcao) =>
        opcao.id !== editando &&
        opcao.nome.toLocaleLowerCase('pt-BR') ===
          nomeFormatado.toLocaleLowerCase('pt-BR')
    )

    if (duplicada) {
      setErro('Já existe uma opção com esse nome.')
      return
    }

    const [reais, centavos = ''] =
      precoFormatado.split(/[,.]/)

    const opcao = {
      nome: nomeFormatado,
      precoAdicionalCentavos:
        Number(reais) * 100 +
        Number(centavos.padEnd(2, '0'))
    }

    setSalvando(true)
    setErro('')

    try {
      if (editando) {
        await editarOpcao(
          produtoId,
          grupo.id,
          editando,
          opcao
        )
      } else {
        await cadastrarOpcao(
          produtoId,
          grupo.id,
          opcao
        )
      }

      fecharFormulario()
    } catch {
      setErro('Não foi possível salvar a opção.')
    } finally {
      setSalvando(false)
    }
  }

  async function alterarStatus(opcao) {
    if (salvando || bloqueado) return

    setSalvando(true)
    setErro('')

    try {
      await alterarStatusOpcao(
        produtoId,
        grupo.id,
        opcao.id,
        !opcao.ativo,
        opcao.nome
      )
    } catch {
      setErro('Não foi possível alterar a opção.')
    } finally {
      setSalvando(false)
    }
  }

  const totalAtivas = opcoes.filter(
    (opcao) => opcao.ativo
  ).length

  return (
    <article className="variacoes-grupo">
      <div className="variacoes-grupo-header">
        <div className="variacoes-grupo-info">
          <h2>{grupo.nome}</h2>

          <p>
            {grupo.minimo > 0 ? 'Obrigatório' : 'Opcional'}
            {' · '}
            Mínimo: {grupo.minimo}
            {' · '}
            Máximo: {grupo.maximo}
          </p>

          <span
            className={
              grupo.ativo
                ? 'categorias-verde'
                : 'categorias-inativo'
            }
          >
            {grupo.ativo ? 'Grupo ativo' : 'Grupo inativo'}
          </span>
        </div>

        <button
          className="categorias-icon-button"
          onClick={() => onEditar(grupo)}
          disabled={bloqueado || salvando}
          aria-label={`Editar ${grupo.nome}`}
        >
          <Pencil size={19} />
        </button>

        <button
          className={`categorias-toggle ${
            grupo.ativo ? 'ativo' : ''
          }`}
          onClick={() => onAlterarStatus(grupo)}
          disabled={bloqueado || salvando}
          aria-label={`Alterar situação de ${grupo.nome}`}
          aria-pressed={grupo.ativo}
        >
          {grupo.ativo ? (
            <ToggleRight size={32} />
          ) : (
            <ToggleLeft size={32} />
          )}
        </button>
      </div>

      {!carregando &&
        !erroLeitura &&
        grupo.ativo &&
        totalAtivas < grupo.minimo && (
          <div className="variacoes-aviso">
            Este grupo precisa de pelo menos {grupo.minimo}
            {' '}opção(ões) ativa(s) para ser utilizado no PDV.
          </div>
        )}

      {(erro || erroLeitura) && (
        <div className="categorias-erro" role="alert">
          {erro || erroLeitura}
        </div>
      )}

      <div className="variacoes-opcoes">
        {carregando ? (
          <p>Carregando opções...</p>
        ) : erroLeitura ? null : opcoes.length === 0 ? (
          <p>Nenhuma opção cadastrada.</p>
        ) : (
          opcoes.map((opcao) => (
            <div
              className="variacoes-opcao"
              key={opcao.id}
            >
              <div className="variacoes-opcao-info">
                <strong>{opcao.nome}</strong>

                <span
                  className={
                    opcao.ativo
                      ? 'categorias-verde'
                      : 'categorias-inativo'
                  }
                >
                  {opcao.ativo ? 'Ativa' : 'Inativa'}
                </span>
              </div>

              <strong className="variacoes-preco">
                {opcao.precoAdicionalCentavos === 0
                  ? 'Incluso'
                  : `+ ${formatCurrency(
                      opcao.precoAdicionalCentavos
                    )}`}
              </strong>

              <button
                className="categorias-icon-button"
                onClick={() => abrirEdicao(opcao)}
                disabled={salvando || bloqueado}
                aria-label={`Editar ${opcao.nome}`}
              >
                <Pencil size={17} />
              </button>

              <button
                className={`categorias-toggle ${
                  opcao.ativo ? 'ativo' : ''
                }`}
                onClick={() => alterarStatus(opcao)}
                disabled={salvando || bloqueado}
                aria-label={`Alterar situação de ${opcao.nome}`}
                aria-pressed={opcao.ativo}
              >
                {opcao.ativo ? (
                  <ToggleRight size={28} />
                ) : (
                  <ToggleLeft size={28} />
                )}
              </button>
            </div>
          ))
        )}
      </div>

      {formAberto ? (
        <form
          className="categorias-form variacoes-form-opcao"
          onSubmit={salvarOpcao}
        >
          <div className="categorias-form-header">
            <h2>
              {editando ? 'Editar opção' : 'Nova opção'}
            </h2>

            <button
              type="button"
              className="categorias-icon-button"
              onClick={fecharFormulario}
              disabled={salvando}
              aria-label="Fechar formulário"
            >
              <X size={20} />
            </button>
          </div>

          <div className="variacoes-form-grid">
            <label className="variacoes-campo">
              Nome da opção

              <input
                type="text"
                placeholder="Ex.: Catupiry"
                value={nome}
                maxLength={120}
                onChange={(event) =>
                  setNome(event.target.value)
                }
                disabled={salvando || bloqueado}
                required
              />
            </label>

            <label className="variacoes-campo">
              Valor adicional (R$)

              <input
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={preco}
                onChange={(event) =>
                  setPreco(event.target.value)
                }
                disabled={salvando || bloqueado}
                required
              />
            </label>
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
              disabled={salvando || bloqueado}
            >
              <Save size={18} />
              {salvando ? 'Salvando...' : 'Salvar opção'}
            </button>
          </div>
        </form>
      ) : (
        <button
          className="variacoes-adicionar"
          onClick={novaOpcao}
          disabled={
            salvando ||
            bloqueado ||
            carregando ||
            Boolean(erroLeitura)
          }
        >
          <Plus size={18} />
          Adicionar opção
        </button>
      )}
    </article>
  )
}

function ConfiguracaoProduto({ produtoId }) {
  const [produto, setProduto] = useState(null)
  const [grupos, setGrupos] = useState([])
  const [nome, setNome] = useState('')
  const [minimo, setMinimo] = useState('0')
  const [maximo, setMaximo] = useState('1')
  const [editando, setEditando] = useState(null)
  const [formAberto, setFormAberto] = useState(false)
  const [carregandoProduto, setCarregandoProduto] =
    useState(true)
  const [carregandoGrupos, setCarregandoGrupos] =
    useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [erroProduto, setErroProduto] = useState('')
  const [erroGrupos, setErroGrupos] = useState('')

  useEffect(() => {
    const cancelarProduto = onSnapshot(
      doc(db, 'produtos', produtoId),
      (snapshot) => {
        if (snapshot.exists()) {
          setProduto({
            ...snapshot.data(),
            id: snapshot.id
          })
          setErroProduto('')
        } else {
          setProduto(null)
          setErroProduto('Produto não encontrado.')
        }

        setCarregandoProduto(false)
      },
      () => {
        setErroProduto('Não foi possível carregar o produto.')
        setCarregandoProduto(false)
      }
    )

    const cancelarGrupos = observarGrupos(
      produtoId,
      (dados) => {
        setGrupos(dados)
        setCarregandoGrupos(false)
        setErroGrupos('')
      },
      () => {
        setErroGrupos('Não foi possível carregar os grupos.')
        setCarregandoGrupos(false)
      }
    )

    return () => {
      cancelarProduto()
      cancelarGrupos()
    }
  }, [produtoId])

  function novoGrupo() {
    setNome('')
    setMinimo('0')
    setMaximo('1')
    setEditando(null)
    setErro('')
    setFormAberto(true)
  }

  function abrirEdicao(grupo) {
    setNome(grupo.nome)
    setMinimo(String(grupo.minimo))
    setMaximo(String(grupo.maximo))
    setEditando(grupo.id)
    setErro('')
    setFormAberto(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  function fecharFormulario() {
    setFormAberto(false)
    setEditando(null)
    setNome('')
    setMinimo('0')
    setMaximo('1')
    setErro('')
  }

  async function salvarGrupo(event) {
    event.preventDefault()

    if (salvando) return

    const nomeFormatado = nome.trim()
    const minimoNumero = Number(minimo)
    const maximoNumero = Number(maximo)

    if (!nomeFormatado) {
      setErro('Informe o nome do grupo.')
      return
    }

    if (
      minimo === '' ||
      maximo === '' ||
      !Number.isInteger(minimoNumero) ||
      !Number.isInteger(maximoNumero) ||
      minimoNumero < 0 ||
      maximoNumero < 1 ||
      maximoNumero > 20 ||
      minimoNumero > maximoNumero
    ) {
      setErro('Informe limites de seleção válidos.')
      return
    }

    const duplicado = grupos.some(
      (grupo) =>
        grupo.id !== editando &&
        grupo.nome.toLocaleLowerCase('pt-BR') ===
          nomeFormatado.toLocaleLowerCase('pt-BR')
    )

    if (duplicado) {
      setErro('Já existe um grupo com esse nome.')
      return
    }

    const grupo = {
      nome: nomeFormatado,
      minimo: minimoNumero,
      maximo: maximoNumero
    }

    setSalvando(true)
    setErro('')

    try {
      if (editando) {
        await editarGrupo(
          produtoId,
          editando,
          grupo
        )
      } else {
        await cadastrarGrupo(produtoId, grupo)
      }

      fecharFormulario()
    } catch {
      setErro('Não foi possível salvar o grupo.')
    } finally {
      setSalvando(false)
    }
  }

  async function alterarStatus(grupo) {
    if (salvando) return

    setSalvando(true)
    setErro('')

    try {
      await alterarStatusGrupo(
        produtoId,
        grupo.id,
        !grupo.ativo,
        grupo.nome
      )
    } catch {
      setErro('Não foi possível alterar o grupo.')
    } finally {
      setSalvando(false)
    }
  }

  const carregando =
    carregandoProduto || carregandoGrupos

  return (
    <main className="categorias-page variacoes-page">
      <header className="categorias-header">
        <div className="categorias-heading">
          <Link
            to="/administracao/produtos"
            className="categorias-voltar"
            aria-label="Voltar aos produtos"
          >
            <ArrowLeft size={22} />
          </Link>

          <div>
            <h1>Opções do produto</h1>
            <p>
              {produto
                ? `${produto.nome} · Preço base ${formatCurrency(
                    produto.precoCentavos
                  )}`
                : 'Gerenciamento de variações e adicionais'}
            </p>
          </div>
        </div>

        <button
          className="categorias-primary"
          onClick={novoGrupo}
          disabled={
            carregando ||
            salvando ||
            !produto ||
            Boolean(erroProduto || erroGrupos)
          }
        >
          <Plus size={20} />
          Novo grupo
        </button>
      </header>

      {(erro || erroProduto || erroGrupos) && (
        <div className="categorias-erro" role="alert">
          {[erro, erroProduto, erroGrupos]
            .filter(Boolean)
            .join(' ')}
        </div>
      )}

      {formAberto && produto && (
        <section className="categorias-form-container">
          <div className="categorias-form-header">
            <h2>
              {editando ? 'Editar grupo' : 'Novo grupo'}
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
            onSubmit={salvarGrupo}
          >
            <label className="variacoes-campo">
              Nome do grupo

              <input
                type="text"
                placeholder="Ex.: Tamanho"
                value={nome}
                maxLength={80}
                onChange={(event) =>
                  setNome(event.target.value)
                }
                disabled={salvando}
                required
              />
            </label>

            <div className="variacoes-form-grid">
              <label className="variacoes-campo">
                Mínimo de escolhas

                <input
                  type="number"
                  min="0"
                  max="20"
                  step="1"
                  value={minimo}
                  onChange={(event) =>
                    setMinimo(event.target.value)
                  }
                  disabled={salvando}
                  required
                />
              </label>

              <label className="variacoes-campo">
                Máximo de escolhas

                <input
                  type="number"
                  min="1"
                  max="20"
                  step="1"
                  value={maximo}
                  onChange={(event) =>
                    setMaximo(event.target.value)
                  }
                  disabled={salvando}
                  required
                />
              </label>
            </div>

            <p className="variacoes-ajuda">
              Utilize mínimo 0 para opções não obrigatórias
              ou mínimo 1 para exigir uma escolha.
            </p>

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
                {salvando ? 'Salvando...' : 'Salvar grupo'}
              </button>
            </div>
          </form>
        </section>
      )}

      {carregando ? (
        <div className="categorias-empty">
          Carregando configurações...
        </div>
      ) : erroProduto || erroGrupos ? null :
        grupos.length === 0 ? (
          <div className="categorias-empty">
            <SlidersHorizontal size={36} />
            <h3>Nenhum grupo cadastrado</h3>
            <p>
              Adicione tamanhos, sabores ou acompanhamentos.
            </p>
          </div>
        ) : (
          <section className="variacoes-lista">
            {grupos.map((grupo) => (
              <GrupoOpcoes
                key={grupo.id}
                produtoId={produtoId}
                grupo={grupo}
                onEditar={abrirEdicao}
                onAlterarStatus={alterarStatus}
                bloqueado={salvando}
              />
            ))}
          </section>
        )}
    </main>
  )
}

function Variacoes() {
  const { produtoId } = useParams()

  return (
    <ConfiguracaoProduto
      key={produtoId}
      produtoId={produtoId}
    />
  )
}

export default Variacoes