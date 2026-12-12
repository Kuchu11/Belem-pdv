import { Outlet } from 'react-router-dom'
import Header from './Header'

function SystemLayout({ usuario, onLogout }) {
  return (
    <div className="system-layout">
      <Header />

      <div className="system-content">
        <Outlet />
      </div>

      <div className="session-actions">
        <span>{usuario.nome}</span>

        <button className="login-button" onClick={onLogout}>
          Sair da conta
        </button>
      </div>
    </div>
  )
}

export default SystemLayout