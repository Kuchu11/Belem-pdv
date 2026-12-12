import { useEffect, useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import {
  Armchair,
  Settings,
  CheckCircle2,
  Clock,
  Wallet,
  Save,
  X
} from 'lucide-react'
import {
  observarConfiguracaoMesas,
  observarMesas,
  salvarQuantidadeMesas
} from '../services/mesas'
import './Mesas.css'

const situacoes = {
  livre: {
    nome: 'Livre',
    descricao: 'Disponível',
    icon: CheckCircle2
  },
  ocupada: {
    nome: 'Ocupada',
    descricao: 'Comanda aberta',
    icon: Clock
  },
  aguardando_pagamento: {
    nome: 'Aguardando pagamento',
    descricao: 'Conta solicitada',
    icon: Wallet
  }
}

function Mesas() {
  const { usuario } = useOutletContext()
  const administrador = usuario.perfil === 'administrador'

  const [quantidade, setQuantidade] = useState(0)
  const [novaQuantidade, setNovaQuantidade] = useState('')
  const [registros, setRegistros] = useState([])
  const [configurando, setConfigurando] = useState(false)
  const [carregandoConfiguracao, setCarregandoConfiguracao] =
    useState(true)
  const [carregandoMesas, setCarregandoMesas] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [erroConfiguracao, setErroConfiguracao] = useState('')
  const [erroMesas, setErroMesas] = useState('')

  useEffect(() => {
    const cancelarConfiguracao = observarConfiguracaoMesas(
      (dados) => {
        setQuantidade(dados)
        setCarregandoConfiguracao(false)
        setErroConfiguracao('')
      },
      () => {
        setErroConfiguracao(
          'Não foi possível carregar a configuração das mesas.'
        )
        setCarregandoConfiguracao(false)
      }
    )

    const cancelarMesas = observarMesas(
      (dados) => {
        setRegistros(dados)
        setCarregandoMesas(false)
        setErroMesas('')
      },
      () => {
        setErroMesas('Não foi possível carregar as mesas.')
        setCarregandoMesas(false)
      }
    )

    return () => {
      cancelarConfiguracao()
      cancelarMesas()
    }
  }, [])

  const carregando =
    carregandoConfiguracao || carregandoMesas

  const mesas = Array.from(
    { length: quantidade },
    (_, indice) => {
      const numero = indice + 1
      const id = `mesa-${numero}`

      const registro = registros.find(
        (mesa) => mesa.id === id
      )

      return {
        id,
        numero,
        status: registro?.status || 'livre',
        comandaId: registro?.comandaId || null
      }
    }
  )

  const livres = mesas.filter(
    (mesa) => mesa.status === 'livre'
  ).length

  const ocupadas = mesas.filter(
    (mesa) => mesa.status === 'ocupada'
  ).length

  const aguardandoPagamento = mesas.filter(
    (mesa) => mesa.status === 'aguardando_pagamento'
  ).length

  function abrirConfiguracao() {
    setNovaQuantidade(String(quantidade || 10))
    setErro('')
    setConfigurando(true)
  }

  function fecharConfiguracao() {
    setConfigurando(false)
    setErro('')
  }

  async function salvarConfiguracao(event) {
    event.preventDefault()

    if (salvando || !administrador) return

    const valor = Number(novaQuantidade)

    if (
      !Number.isInteger(valor) ||
      valor < 1 ||
      valor > 100
    ) {
      setErro('Informe uma quantidade entre 1 e 100.')
      return
    }

    setSalvando(true)
    setErro('')

    try {
      await salvarQuantidadeMesas(valor)
      fecharConfiguracao()
    } catch (error) {
      setErro(
        error.code
          ? 'Não foi possível salvar a configuração.'
          : error.message
      )
    } finally {
      setSalvando(false)
    }
  }

  return (
    <main className="mesas-page">
      <header className="mesas-header">
        <div>
          <h1>Mesas</h1>
          <p>Gerenciamento do salão</p>
        </div>

        {administrador && (
          <button
            className="mesas-configurar"
            onClick={abrirConfiguracao}
            disabled={
              salvando ||
              carregando ||
              Boolean(erroConfiguracao || erroMesas)
            }
          >
            <Settings size={19} />
            Configurar mesas
          </button>
        )}
      </header>

      <section className="mesas-resumo">
        <div className="mesas-stat livre">
          <CheckCircle2 size={22} />

          <div>
            <span>Livres</span>
            <strong>{livres}</strong>
          </div>
        </div>

        <div className="mesas-stat ocupada">
          <Clock size={22} />

          <div>
            <span>Ocupadas</span>
            <strong>{ocupadas}</strong>
          </div>
        </div>

        <div className="mesas-stat aguardando_pagamento">
          <Wallet size={22} />

          <div>
            <span>Aguardando pagamento</span>
            <strong>{aguardandoPagamento}</strong>
          </div>
        </div>
      </section>

      {(erro || erroConfiguracao || erroMesas) && (
        <div className="mesas-erro" role="alert">
          {[erro, erroConfiguracao, erroMesas]
            .filter(Boolean)
            .join(' ')}
        </div>
      )}

      {configurando && administrador && (
        <section className="mesas-form-container">
          <div className="mesas-form-header">
            <h2>Configuração do salão</h2>

            <button
              className="mesas-fechar"
              onClick={fecharConfiguracao}
              disabled={salvando}
              aria-label="Fechar configuração"
            >
              <X size={20} />
            </button>
          </div>

          <form
            className="mesas-form"
            onSubmit={salvarConfiguracao}
          >
            <label htmlFor="quantidadeMesas">
              Quantidade de mesas
            </label>

            <input
              id="quantidadeMesas"
              type="number"
              min="1"
              max="100"
              step="1"
              value={novaQuantidade}
              onChange={(event) =>
                setNovaQuantidade(event.target.value)
              }
              disabled={salvando}
              required
            />

            <p>
              As mesas serão numeradas automaticamente.
              Mesas em uso não poderão ser removidas
              pela configuração.
            </p>

            <div className="mesas-form-actions">
              <button
                type="button"
                className="mesas-cancelar"
                onClick={fecharConfiguracao}
                disabled={salvando}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="mesas-salvar"
                disabled={salvando}
              >
                <Save size={18} />
                {salvando ? 'Salvando...' : 'Salvar configuração'}
              </button>
            </div>
          </form>
        </section>
      )}

      {carregando ? (
        <div className="mesas-empty">
          Carregando mesas...
        </div>
      ) : erroConfiguracao || erroMesas ? (
        <div className="mesas-empty">
          Não foi possível carregar o salão.
        </div>
      ) : mesas.length === 0 ? (
        <div className="mesas-empty">
          <Armchair size={48} />

          <h2>Nenhuma mesa configurada</h2>

          <p>
            {administrador
              ? 'Configure a quantidade de mesas do restaurante.'
              : 'Aguarde a configuração das mesas pelo administrador.'}
          </p>

          {administrador && (
            <button
              className="mesas-salvar"
              onClick={abrirConfiguracao}
            >
              <Settings size={18} />
              Configurar mesas
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="mesas-lista-header">
            <h2>Salão principal</h2>
            <span>{quantidade} mesas</span>
          </div>

          <section className="mesas-grid">
            {mesas.map((mesa) => {
              const situacao = situacoes[mesa.status]

              return (
                <article
                  key={mesa.id}
                  className={`mesa-card ${mesa.status}`}
                >
                  <div className="mesa-icon">
                    <Armchair size={36} />
                  </div>

                  <h3>
                    Mesa {String(mesa.numero).padStart(2, '0')}
                  </h3>

                  <span className="mesa-status">
                    <span className="mesa-indicador" />
                    {situacao?.nome || 'Situação desconhecida'}
                  </span>

                  <p>
                    {situacao?.descricao || 'Verifique a mesa'}
                  </p>
                </article>
              )
            })}
          </section>
        </>
      )}
    </main>
  )
}

export default Mesas