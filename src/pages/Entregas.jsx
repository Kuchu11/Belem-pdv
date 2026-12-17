import { useState } from 'react'
import {
  Bike,
  LogOut,
  UserRound,
  ShieldCheck,
  Mail,
  History
} from 'lucide-react'
import MinhasEntregas from '../components/MinhasEntregas'
import EntregasDisponiveis from '../components/EntregasDisponiveis'
import HistoricoEntregas from '../components/HistoricoEntregas'
import LogoBelem from '../components/LogoBelem'
import './Entregas.css'

function Entregas({ usuario, onLogout }) {
  const [aba, setAba] = useState('entregas')
  const [saindo, setSaindo] = useState(false)

  async function sair() {
    if (saindo) return

    if (!window.confirm('Deseja sair da sua conta?')) return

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
          <LogoBelem className="entregas-logo" />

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

            <EntregasDisponiveis key={'ofertas-' + usuario.uid} />

            <MinhasEntregas
              key={usuario.uid}
              entregadorId={usuario.uid}
            />
          </>
        )}

        {aba === 'historico' && (
          <>
            <section className="entregas-saudacao">
              <h2>Histórico</h2>
              <p>Consulte suas entregas realizadas.</p>
            </section>

            <HistoricoEntregas
              key={usuario.uid}
              entregadorId={usuario.uid}
            />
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
          className={aba === 'historico' ? 'selecionado' : ''}
          onClick={() => setAba('historico')}
          aria-pressed={aba === 'historico'}
        >
          <History size={24} />
          <span>Histórico</span>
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
