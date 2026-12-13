import { Routes, Route, Navigate, Link } from 'react-router-dom'
import {
  LayoutDashboard,
  LockKeyhole
} from 'lucide-react'
import { signOut } from 'firebase/auth'
import Pdv from '../pages/Pdv'
import Login from '../pages/Login'
import Mesas from '../pages/Mesas'
import Categorias from '../pages/Categorias'
import Produtos from '../pages/Produtos'
import Variacoes from '../pages/Variacoes'
import TaxasEntrega from '../pages/TaxasEntrega'
import Clientes from '../pages/Clientes'
import Pedidos from '../pages/Pedidos'
import Entregas from '../pages/Entregas'
import Financeiro from '../pages/Financeiro'
import Caixa from '../pages/Caixa'
import Configuracoes from '../pages/Configuracoes'
import Funcionarios from '../pages/Funcionarios'
import PagePlaceholder from '../components/PagePlaceholder'
import SystemLayout from '../components/SystemLayout'
import useSession from '../hooks/useSession'
import { auth } from '../services/firebase'

const destinos = {
  administrador: '/administracao',
  atendente: '/pdv',
  entregador: '/entregas'
}

async function sair() {
  try {
    await signOut(auth)
  } catch {
    window.alert('Não foi possível sair. Tente novamente.')
  }
}

function AreaInicial({
  title,
  description,
  icon,
  administrador
}) {
  return (
    <div className="session-area">
      <PagePlaceholder
        title={title}
        description={description}
        icon={icon}
      />

      <div className="session-actions">
        {administrador && (
          <>
            <Link className="login-button" to="/pdv">
              Acessar PDV
            </Link>

            <Link
              className="login-button"
              to="/administracao/categorias"
            >
              Gerenciar categorias
            </Link>

            <Link
              className="login-button"
              to="/administracao/produtos"
            >
              Gerenciar produtos
            </Link>

            <Link
              className="login-button"
              to="/administracao/taxas-entrega"
            >
              Gerenciar taxas de entrega
            </Link>

            <Link
              className="login-button"
              to="/administracao/funcionarios"
            >
              Gerenciar funcionários
            </Link>

            <Link
              className="login-button"
              to="/administracao/financeiro"
            >
              Controle financeiro
            </Link>

            <Link className="login-button" to="/caixa">
              Controle de caixa
            </Link>

            <Link
              className="login-button"
              to="/configuracoes"
            >
              Configurar impressora
            </Link>
          </>
        )}

        <button className="login-button" onClick={sair}>
          Sair da conta
        </button>
      </div>
    </div>
  )
}

function AppRoutes() {
  const session = useSession()

  if (session.status === 'loading') {
    return (
      <AreaInicial
        title="Carregando"
        description="Verificando acesso ao sistema..."
        icon={LockKeyhole}
      />
    )
  }

  if (session.status === 'blocked') {
    return (
      <AreaInicial
        title="Acesso bloqueado"
        description={session.message}
        icon={LockKeyhole}
      />
    )
  }

  if (session.status === 'signedout') {
    return (
      <Routes>
        <Route path="/login" element={<Login />} />

        <Route
          path="*"
          element={<Navigate to="/login" replace />}
        />
      </Routes>
    )
  }

  const { usuario } = session

  const administrador =
    usuario.perfil === 'administrador'

  const atendimento =
    administrador || usuario.perfil === 'atendente'

  const entregador =
    usuario.perfil === 'entregador'

  const destino = destinos[usuario.perfil]

  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate to={destino} replace />}
      />

      <Route
        path="/login"
        element={<Navigate to={destino} replace />}
      />

      <Route
        element={
          atendimento
            ? (
              <SystemLayout
                usuario={usuario}
                onLogout={sair}
              />
            )
            : <Navigate to={destino} replace />
        }
      >
        <Route path="/pdv" element={<Pdv />} />

        <Route path="/mesas" element={<Mesas />} />

        <Route path="/pedidos" element={<Pedidos />} />

        <Route path="/clientes" element={<Clientes />} />

        <Route
          path="/caixa"
          element={<Caixa administrador={administrador} />}
        />

        <Route
          path="/configuracoes"
          element={<Configuracoes />}
        />
      </Route>

      <Route
        path="/administracao"
        element={
          administrador
            ? (
              <AreaInicial
                title="Administração"
                description={`Bem-vindo, ${usuario.nome}`}
                icon={LayoutDashboard}
                administrador
              />
            )
            : <Navigate to={destino} replace />
        }
      />

      <Route
        path="/administracao/categorias"
        element={
          administrador
            ? <Categorias />
            : <Navigate to={destino} replace />
        }
      />

      <Route
        path="/administracao/produtos"
        element={
          administrador
            ? <Produtos />
            : <Navigate to={destino} replace />
        }
      />

      <Route
        path="/administracao/produtos/:produtoId/opcoes"
        element={
          administrador
            ? <Variacoes />
            : <Navigate to={destino} replace />
        }
      />

      <Route
        path="/administracao/taxas-entrega"
        element={
          administrador
            ? <TaxasEntrega />
            : <Navigate to={destino} replace />
        }
      />

      <Route
        path="/administracao/funcionarios"
        element={
          administrador
            ? <Funcionarios usuario={usuario} />
            : <Navigate to={destino} replace />
        }
      />

      <Route
        path="/administracao/financeiro"
        element={
          administrador
            ? <Financeiro />
            : <Navigate to={destino} replace />
        }
      />

      <Route
        path="/entregas"
        element={
          entregador
            ? (
              <Entregas
                usuario={usuario}
                onLogout={sair}
              />
            )
            : <Navigate to={destino} replace />
        }
      />

      <Route
        path="*"
        element={<Navigate to={destino} replace />}
      />
    </Routes>
  )
}

export default AppRoutes