import {
  Flame,
  LayoutGrid,
  ClipboardList,
  Users,
  Settings,
  UserRound,
  Printer
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import './Header.css'

const navigation = [
  { path: '/pdv', label: 'PDV', icon: LayoutGrid },
  { path: '/pedidos', label: 'Pedidos', icon: ClipboardList },
  { path: '/clientes', label: 'Clientes', icon: Users },
  {
    path: '/configuracoes',
    label: 'Configurações',
    mobileLabel: 'Ajustes',
    icon: Settings
  }
]

function Header() {
  return (
    <header className="system-header">
      <div className="header-brand">
        <div className="header-logo">
          <Flame size={24} />
        </div>

        <div className="header-brand-text">
          <strong>PDV Belém</strong>
          <span>Churrascaria e Pizzaria Belém</span>
        </div>
      </div>

      <nav className="header-navigation" aria-label="Menu principal">
        {navigation.map(({ path, label, mobileLabel, icon: Icon }) => (
          <NavLink key={path} to={path} className="header-link">
            <Icon size={18} />
            <span className="desktop-label">{label}</span>
            <span className="mobile-label">{mobileLabel || label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="header-status">
        <div className="header-user">
          <UserRound size={16} />
          <span>Atendente</span>
        </div>

        <div className="header-printer">
          <Printer size={16} />
          <span className="desktop-label">Impressora não configurada</span>
          <span className="mobile-label">BT —</span>
        </div>
      </div>
    </header>
  )
}

export default Header