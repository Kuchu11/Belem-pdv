import { Flame } from 'lucide-react'
import './App.css'

function App() {
  return (
    <main className="app">
      <div className="brand">
        <div className="brand-icon">
          <Flame size={36} />
        </div>

        <h1>PDV Belém</h1>
        <p>Churrascaria e Pizzaria Belém</p>
        <span>Sistema interno de gerenciamento</span>
      </div>
    </main>
  )
}

export default App