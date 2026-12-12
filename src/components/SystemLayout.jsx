import { Outlet } from 'react-router-dom'
import Header from './Header'

function SystemLayout() {
  return (
    <div className="system-layout">
      <Header />

      <div className="system-content">
        <Outlet />
      </div>
    </div>
  )
}

export default SystemLayout