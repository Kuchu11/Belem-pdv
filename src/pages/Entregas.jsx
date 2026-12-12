import { useState } from 'react'
import {
  Bike,
  LogOut,
  UserRound,
  ShieldCheck,
  Mail,
  Package
} from 'lucide-react'
import './Entregas.css'

function Entregas({ usuario, onLogout }) {
  const [aba, setAba] = useState('entregas')
  const [saindo, setSaindo] = useState(false)

  async function sair() {
    if (saindo) return

    const confirmar = window.confirm(
      'Deseja sair da sua conta?'
    )

    if (!confirmar) return

    setSaindo(true)

    try {
      await onLogout()
    } finally {
      setSaindo(false)
    }
  }

  const primeiroNome = usuario.nome
    ?.trim()
    .split(/\s+/)[0] || 'Entregador'

  return (
    <div className="entregas-layout">
      <header className="entregas-header">
        <div className="entregas-identidade">
          <div className="entregas-logo">
            <Bike size={26} />
          </div>

          <div>
            <h1>PDV Belém</h1>
            <span>Área do entregador</span>
          </div>
        </div>

        <button
          type="button"
          className="entregas-sair"
          onClick={sair}
          disabled={saindo}
          aria-label="Sair da conta"
        >
          <LogOut size={23} />
        </button>
      </header>

      <main className="entregas-conteudo">
        {aba === 'entregas' && (
          <>
            <section className="entregas-saudacao">
              <h2>Olá, {primeiroNome}!</h2>

              <p>
                Acompanhe suas entregas e organize
                seus atendimentos.
              </p>
            </section>

            <section className="entregas-secao">
              <div className="entregas-secao-heading">
                <Bike size={22} />
                <h3>Minhas entregas</h3>
              </div>

              <div className="entregas-vazio">
                <Package size={48} />

                <h3>Área de entregas</h3>

                <p>
                  A vinculação dos pedidos será
                  disponibilizada na próxima etapa.
                </p>
              </div>
            </section>
          </>
        )}

        {aba === 'perfil' && (
          <section className="entregas-secao">
            <div className="entregas-secao-heading">
              <UserRound size={22} />
              <h3>Meu perfil</h3>
            </div>

            <div className="entregas-perfil">
              <div className="entregas-avatar">
                <UserRound size={38} />
              </div>

              <h2>{usuario.nome}</h2>

              <span className="entregas-perfil-status">
                <ShieldCheck size={16} />
                Entregador
              </span>
            </div>

            <div className="entregas-perfil-dados">
              <div className="entregas-perfil-campo">
                <UserRound size={20} />

                <div>
                  <span>Nome completo</span>
                  <strong>{usuario.nome}</strong>
                </div>
              </div>

              <div className="entregas-perfil-campo">
                <Mail size={20} />

                <div>
                  <span>E-mail</span>
                  <strong>
                    {usuario.email || 'Não informado'}
                  </strong>
                </div>
              </div>

              <div className="entregas-perfil-campo">
                <ShieldCheck size={20} />

                <div>
                  <span>Situação da conta</span>

                  <strong className="entregas-conta-ativa">
                    {usuario.ativo ? 'Ativa' : 'Inativa'}
                  </strong>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="entregas-botao-sair"
              onClick={sair}
              disabled={saindo}
            >
              <LogOut size={20} />

              {saindo ? 'Saindo...' : 'Sair da conta'}
            </button>
          </section>
        )}
      </main>

      <nav
        className="entregas-navegacao"
        aria-label="Menu do entregador"
      >
        <button
          type="button"
          className={aba === 'entregas' ? 'selecionado' : ''}
          onClick={() => setAba('entregas')}
          aria-pressed={aba === 'entregas'}
        >
          <Bike size={24} />
          <span>Entregas</span>
        </button>

        <button
          type="button"
          className={aba === 'perfil' ? 'selecionado' : ''}
          onClick={() => setAba('perfil')}
          aria-pressed={aba === 'perfil'}
        >
          <UserRound size={24} />
          <span>Perfil</span>
        </button>
      </nav>
    </div>
  )
}

export default Entregas