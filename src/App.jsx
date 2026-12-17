import { HashRouter } from 'react-router-dom'
import { Sun, Moon } from 'lucide-react'
import AppRoutes from './routes/AppRoutes'
import ConfirmarIdentidade from './components/ConfirmarIdentidade'
import useTema from './hooks/useTema'
import './App.css'

function App() {
  const { tema, alternarTema } = useTema()

  return (
    <HashRouter>
      <AppRoutes />
      <ConfirmarIdentidade />

      <button
        type="button"
        className="tema-flutuante"
        onClick={alternarTema}
        aria-label={
          tema === 'dark'
            ? 'Ativar modo claro'
            : 'Ativar modo escuro'
        }
        title={
          tema === 'dark'
            ? 'Ativar modo claro'
            : 'Ativar modo escuro'
        }
      >
        {tema === 'dark'
          ? <Sun size={23} />
          : <Moon size={23} />}
      </button>
    </HashRouter>
  )
}

export default App
