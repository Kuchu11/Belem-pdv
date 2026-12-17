import { observarImpressora, estadoLocal } from '../services/impressora'
import { useRef, useSyncExternalStore } from 'react'
import {
  Flame,
  LayoutGrid,
  Armchair,
  ClipboardList,
  Users,
  Settings,
  UserRound,
  Printer,
  ChevronDown,
  LayoutDashboard,
  LogOut,
  Sun,
  Moon
} from 'lucide-react'
import { NavLink, Link } from 'react-router-dom'
import useTema from '../hooks/useTema'
import './Header.css'

const navigation = [
  { path: '/pdv', label: 'PDV', icon: LayoutGrid },
  { path: '/mesas', label: 'Mesas', icon: Armchair },
  { path: '/pedidos', label: 'Pedidos', icon: ClipboardList },
  { path: '/clientes', label: 'Clientes', icon: Users },
  {
    path: '/configuracoes',
    label: 'Configurações',
    mobileLabel: 'Ajustes',
    icon: Settings
  }
]

const perfis = {
  administrador: 'Administrador',
  atendente: 'Atendente',
  entregador: 'Entregador'
}

function Header({ usuario, onLogout, central }) {
  const local = useSyncExternalStore(observarImpressora, estadoLocal)
  const menuRef = useRef(null)
  const primeiroNome = usuario.nome.split(' ')[0]

  const { tema, alternarTema } = useTema()

  function fecharMenu() {
    if (menuRef.current) {
      menuRef.current.open = false
    }
  }

  function sair() {
    fecharMenu()
    onLogout()
  }

  function alterarTema() {
    alternarTema()
    fecharMenu()
  }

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

      <nav
        className="header-navigation"
        aria-label="Menu principal"
      >
        {navigation.map(({
          path,
          label,
          mobileLabel,
          icon: Icon
        }) => (
          <NavLink
            key={path}
            to={path}
            className="header-link"
          >
            <Icon size={18} />
            <span className="desktop-label">{label}</span>

            <span className="mobile-label">
              {mobileLabel || label}
            </span>
          </NavLink>
        ))}
      </nav>

      <div className="header-status">
        <details
          className="header-user-menu"
          ref={menuRef}
        >
          <summary
            className="header-user"
            aria-label="Menu da conta"
          >
            <UserRound size={18} />

            <div className="header-user-info">
              <strong>{primeiroNome}</strong>
              <span>{perfis[usuario.perfil]}</span>
            </div>

            <ChevronDown size={14} />
          </summary>

          <div className="header-menu-panel">
            <div className="header-menu-profile">
              <strong>{usuario.nome}</strong>
              <span>{perfis[usuario.perfil]}</span>
            </div>

            {usuario.perfil === 'administrador' && (
              <Link
                to="/administracao"
                className="header-menu-item"
                onClick={fecharMenu}
              >
                <LayoutDashboard size={18} />
                Painel administrativo
              </Link>
            )}

            <button
              type="button"
              className="header-menu-item header-menu-tema"
              onClick={alterarTema}
            >
              {tema === 'dark'
                ? <Sun size={18} />
                : <Moon size={18} />}

              {tema === 'dark'
                ? 'Ativar modo claro'
                : 'Ativar modo escuro'}
            </button>

            <button
              type="button"
              className="header-menu-item header-menu-logout"
              onClick={sair}
            >
              <LogOut size={18} />
              Sair da conta
            </button>
          </div>
        </details>

        <Link to="/configuracoes" className="header-printer" title={local}>
          <Printer size={16} />
          <span aria-live="polite">
            <span className={local === 'Conectada' ? 'printer-ok' : ''}>{local}</span>
            {central}
          </span>
        </Link>
      </div>
    </header>
  )
}

export default Header
