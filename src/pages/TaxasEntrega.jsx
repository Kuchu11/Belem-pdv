import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft,
  Plus,
  Search,
  MapPin,
  Pencil,
  ToggleLeft,
  ToggleRight,
  X,
  Save
} from 'lucide-react'
import {
  bairrosDaRegiao,
  observarTaxasEntrega,
  cadastrarTaxaEntrega,
  editarTaxaEntrega,
  alterarStatusTaxaEntrega
} from '../services/taxasEntrega'
import formatCurrency from '../utils/formatCurrency'
import './Categorias.css'
import './Produtos.css'

function normalizar(texto) {
  return texto
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/\s+/g, ' ')
}

function TaxasEntrega() {
  const [taxas, setTaxas] = useState([])
  const [pesquisa, setPesquisa] = useState('')
  const [nome, setNome] = useState('')
  const [valor, setValor] = useState('')
  const [bairros, setBairros] = useState('')
  const [editando, setEditando] = useState(null)
  const [formAberto, setFormAberto] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [erroLeitura, setErroLeitura] = useState('')

  useEffect(() => {
    return observarTaxasEntrega(
      (dados) => {
        setTaxas(dados)
        setCarregando(false)
        setErroLeitura('')
      },
      () => {
        setErroLeitura(
          'Não foi possível carregar as regiões.'
        )
        setCarregando(false)
      }
    )
  }, [])

  const ativas = taxas.filter(
    (taxa) => taxa.ativo
  ).length

  const inativas = taxas.length - ativas

  const taxasFiltradas = taxas.filter((taxa) =>
    bairrosDaRegiao(taxa).some(
      (bairro) => bairro.includes(normalizar(pesquisa))
    )
  )

  function novaRegiao() {
    setNome('')
    setBairros('')
    setValor('')
    setEditando(null)
    setErro('')
    setFormAberto(true)
  }

  function abrirEdicao(taxa) {
    setNome(taxa.nome)
    setBairros((taxa.bairros || []).join(', '))
    setValor(
      (taxa.taxaCentavos / 100)
        .toFixed(2)
        .replace('.', ',')
    )
    setEditando(taxa.id)
    setErro('')
    setFormAberto(true)

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }

  function fecharFormulario() {
    setNome('')
    setBairros('')
    setValor('')
    setEditando(null)
    setErro('')
    setFormAberto(false)
  }

  async function salvarRegiao(event) {
    event.preventDefault()

    if (salvando || erroLeitura) return

    const nomeFormatado = nome.trim()
    const valorFormatado = valor.trim()

    if (!nomeFormatado) {
      setErro('Informe o nome da região.')
      return
    }

    if (!/^\d{1,3}([,.]\d{1,2})?$/.test(valorFormatado)) {
      setErro('Informe um valor válido. Ex.: 4,00.')
      return
    }

    const [reais, centavos = ''] =
      valorFormatado.split(/[,.]/)

    const taxaCentavos =
      Number(reais) * 100 +
      Number(centavos.padEnd(2, '0'))

    const bairrosLista = [
      ...new Set(
        bairros.split(/[,;\n]/)
          .map(normalizar)
          .filter(Boolean)
      )
    ]

    if (
      bairrosLista.length > 30 ||
      bairrosLista.some((bairro) => bairro.length > 100)
    ) {
      setErro('Informe até 30 bairros, com até 100 caracteres cada.')
      return
    }

    const nomesRegiao = [
      normalizar(nomeFormatado),
      ...bairrosLista
    ]

    const conflito = taxas.find(
      (taxa) =>
        taxa.id !== editando &&
        bairrosDaRegiao(taxa).some(
          (bairro) => nomesRegiao.includes(bairro)
        )
    )

    if (conflito) {
      setErro(`Um dos bairros já está associado à região ${conflito.nome}.`)
      return
    }

    const duplicada = taxas.some(
      (taxa) =>
        taxa.id !== editando &&
        normalizar(taxa.nome) ===
          normalizar(nomeFormatado)
    )

    if (duplicada) {
      setErro('Já existe uma região com esse nome.')
      return
    }

    setSalvando(true)
    setErro('')

    try {
      const taxa = {
        nome: nomeFormatado,
        taxaCentavos,
        bairros: bairrosLista
      }

      if (editando) {
        await editarTaxaEntrega(editando, taxa)
      } else {
        await cadastrarTaxaEntrega(taxa)
      }

      fecharFormulario()
    } catch {
      setErro('Não foi possível salvar a região.')
    } finally {
      setSalvando(false)
    }
  }

  async function alterarStatus(taxa) {
    if (salvando) return

    setSalvando(true)
    setErro('')

    try {
      await alterarStatusTaxaEntrega(
        taxa.id,
        !taxa.ativo,
        taxa.nome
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
            <h1>Taxas de entrega</h1>
            <p>Gerencie as regiões atendidas pelo restaurante</p>
          </div>
        </div>

        <button
          className="categorias-primary"
          onClick={novaRegiao}
          disabled={
            salvando ||
            carregando ||
            Boolean(erroLeitura)
          }
        >
          <Plus size={20} />
          Nova região
        </button>
      </header>

      <section className="categorias-resumo">
        <div className="categorias-stat">
          <span>Total de regiões</span>
          <strong>{taxas.length}</strong>
        </div>

        <div className="categorias-stat">
          <span>Ativas</span>

          <strong className="categorias-verde">
            {ativas}
          </strong>
        </div>

        <div className="categorias-stat">
          <span>Inativas</span>

          <strong className="categorias-inativo">
            {inativas}
          </strong>
        </div>
      </section>

      <div className="categorias-search">
        <Search size={20} />

        <input
          type="search"
          placeholder="Pesquisar região..."
          aria-label="Pesquisar região"
          value={pesquisa}
          onChange={(event) =>
            setPesquisa(event.target.value)
          }
        />
      </div>

      {(erro || erroLeitura) && (
        <div className="categorias-erro" role="alert">
          {[erro, erroLeitura].filter(Boolean).join(' ')}
        </div>
      )}

      {formAberto && (
        <section className="categorias-form-container">
          <div className="categorias-form-header">
            <h2>
              {editando ? 'Editar região' : 'Nova região'}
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
            onSubmit={salvarRegiao}
          >
            <div className="produtos-campo">
              <label htmlFor="nomeRegiao">
                Nome da região
              </label>

              <input
                id="nomeRegiao"
                type="text"
                placeholder="Ex.: Arianópolis"
                value={nome}
                maxLength={100}
                onChange={(event) =>
                  setNome(event.target.value)
                }
                disabled={salvando}
                required
              />
            </div>

            <div className="produtos-campo">
              <label htmlFor="valorTaxa">
                Taxa de entrega (R$)
              </label>

              <input
                id="valorTaxa"
                type="text"
                inputMode="decimal"
                placeholder="0,00"
                value={valor}
                maxLength={6}
                onChange={(event) =>
                  setValor(event.target.value)
                }
                disabled={salvando}
                required
              />
            </div>

            <div className="produtos-campo">
              <label htmlFor="bairrosRegiao">
                Bairros e nomes alternativos
              </label>

              <input
                id="bairrosRegiao"
                type="text"
                value={bairros}
                placeholder="Separe os bairros por vírgula"
                maxLength={3030}
                onChange={(event) =>
                  setBairros(event.target.value)
                }
                disabled={salvando}
              />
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

                {salvando
                  ? 'Salvando...'
                  : 'Salvar região'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="categorias-lista">
        {carregando ? (
          <div className="categorias-empty">
            Carregando regiões...
          </div>
        ) : erroLeitura ? (
          <div className="categorias-empty">
            Não foi possível carregar as regiões.
          </div>
        ) : taxasFiltradas.length === 0 ? (
          <div className="categorias-empty">
            <MapPin size={36} />

            <h3>
              {pesquisa
                ? 'Nenhuma região encontrada'
                : 'Nenhuma região cadastrada'}
            </h3>

            <p>
              {pesquisa
                ? 'Altere os termos da pesquisa.'
                : 'Cadastre as regiões atendidas pelo restaurante.'}
            </p>
          </div>
        ) : (
          taxasFiltradas.map((taxa) => (
            <article
              className="categorias-item produtos-item"
              key={taxa.id}
            >
              <div className="categorias-item-icon">
                <MapPin size={22} />
              </div>

              <div className="categorias-item-info">
                <h3>{taxa.nome}</h3>

                {taxa.bairros?.length > 0 && (
                  <span>
                    Bairros: {taxa.bairros.join(', ')}
                  </span>
                )}

                <span className={
                  taxa.ativo
                    ? 'categorias-verde'
                    : 'categorias-inativo'
                }>
                  {taxa.ativo
                    ? 'Entrega disponível'
                    : 'Entrega indisponível'}
                </span>
              </div>

              <strong className="produtos-preco">
                {taxa.taxaCentavos === 0
                  ? 'Grátis'
                  : formatCurrency(taxa.taxaCentavos)}
              </strong>

              <div className="produtos-item-actions">
                <button
                  className="categorias-icon-button"
                  onClick={() => abrirEdicao(taxa)}
                  disabled={salvando}
                  aria-label={`Editar ${taxa.nome}`}
                >
                  <Pencil size={19} />
                </button>

                <button
                  className={`categorias-toggle ${
                    taxa.ativo ? 'ativo' : ''
                  }`}
                  onClick={() => alterarStatus(taxa)}
                  disabled={salvando}
                  aria-label={`Alterar situação de ${taxa.nome}`}
                  aria-pressed={taxa.ativo}
                >
                  {taxa.ativo ? (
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

export default TaxasEntrega