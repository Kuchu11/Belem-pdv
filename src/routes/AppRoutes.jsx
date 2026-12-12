import { Routes, Route, Navigate } from 'react-router-dom'
import {
  ClipboardList,
  Users,
  Settings,
  Bike,
  LayoutDashboard,
  LockKeyhole
} from 'lucide-react'

import Pdv from '../pages/Pdv'
import PagePlaceholder from '../components/PagePlaceholder'
import SystemLayout from '../components/SystemLayout'

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/pdv" replace />} />

      <Route element={<SystemLayout />}>
        <Route path="/pdv" element={<Pdv />} />

        <Route
          path="/pedidos"
          element={
            <PagePlaceholder
              title="Pedidos"
              description="Gerenciamento de pedidos"
              icon={ClipboardList}
            />
          }
        />

        <Route
          path="/clientes"
          element={
            <PagePlaceholder
              title="Clientes"
              description="Cadastro e gerenciamento de clientes"
              icon={Users}
            />
          }
        />

        <Route
          path="/configuracoes"
          element={
            <PagePlaceholder
              title="Configurações"
              description="Configurações do sistema e impressora"
              icon={Settings}
            />
          }
        />
      </Route>

      <Route
        path="/entregas"
        element={
          <PagePlaceholder
            title="Minhas entregas"
            description="Gerenciamento de entregas"
            icon={Bike}
          />
        }
      />

      <Route
        path="/administracao"
        element={
          <PagePlaceholder
            title="Administração"
            description="Painel administrativo"
            icon={LayoutDashboard}
          />
        }
      />

      <Route
        path="/login"
        element={
          <PagePlaceholder
            title="Entrar"
            description="Acesso ao sistema"
            icon={LockKeyhole}
          />
        }
      />

      <Route path="*" element={<Navigate to="/pdv" replace />} />
    </Routes>
  )
}

export default AppRoutes