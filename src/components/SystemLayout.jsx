import { Outlet } from 'react-router-dom'
import Header from './Header'

function SystemLayout({ usuario, onLogout }) {
  return (
    <div className="system-layout">
      <Header usuario={usuario} onLogout={onLogout} />

      <div className="system-content">
        <Outlet />
      </div>
    </div>
  )
}

export default SystemLayout