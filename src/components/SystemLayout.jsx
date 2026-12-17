import { Outlet } from 'react-router-dom'
import Header from './Header'
import { useCentral } from '../hooks/useCentral'

function SystemLayout({ usuario, onLogout }) {
  const central = useCentral()
  return (
    <div className="system-layout">
      <Header
        central={<small className={central.online ? 'printer-ok' : ''}>{central.mensagem}</small>}
        usuario={usuario}
        onLogout={onLogout}
      />

      <div className="system-content">
        <Outlet context={{ usuario }} />
      </div>
    </div>
  )
}

export default SystemLayout
