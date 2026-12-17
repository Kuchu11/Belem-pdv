import { Link } from 'react-router-dom'
import {
  ArrowRight, Banknote, ChartColumn, ChevronRight, ContactRound,
  CookingPot, LayoutGrid, LogOut, MapPin, Monitor, Printer,
  ReceiptText, Tags, UserRoundCog
} from 'lucide-react'
import LogoBelem from '../components/LogoBelem'
import './Administracao.css'

const secoes = [
  {
    titulo: 'Operação',
    modulos: [
      ['/pdv', Monitor, 'Acessar PDV', 'Registrar uma venda'],
      ['/mesas', LayoutGrid, 'Mesas', 'Consultar mesas e comandas'],
      ['/pedidos', ReceiptText, 'Pedidos', 'Acompanhar e finalizar pedidos']
    ]
  },
  {
    titulo: 'Cadastros',
    modulos: [
      ['/clientes', ContactRound, 'Clientes', 'Contatos e histórico de pedidos'],
      ['/administracao/categorias', Tags, 'Categorias', 'Organização do cardápio'],
      ['/administracao/produtos', CookingPot, 'Produtos', 'Preços, opções e variações'],
      ['/administracao/taxas-entrega', MapPin, 'Taxas de entrega', 'Regiões e valores de entrega']
    ]
  },
  {
    titulo: 'Gestão financeira',
    modulos: [
      ['/caixa', Banknote, 'Caixa', 'Abertura, movimentos e fechamento'],
      ['/administracao/financeiro', ChartColumn, 'Financeiro', 'Consultar resultados financeiros']
    ]
  },
  {
    titulo: 'Configurações',
    modulos: [
      ['/administracao/funcionarios', UserRoundCog, 'Funcionários', 'Equipe e perfis de acesso'],
      ['/configuracoes', Printer, 'Impressora', 'Conexão Bluetooth e teste']
    ]
  }
]

function Administracao({ usuario, onLogout }) {
  return (
    <main className="administracao">
      <div className="administracao-topo">
        <strong><LogoBelem className="administracao-logo" /> PDV Belém</strong>
        <button type="button" onClick={onLogout}>
          <LogOut size={18} aria-hidden="true" /> Sair da conta
        </button>
      </div>
      <h1>Administração</h1>
      <p>Olá, {usuario.nome}. Escolha um módulo para começar.</p>

      {secoes.map(({ titulo, modulos }) => (
        <section key={titulo}>
          <h2>{titulo}</h2>
          <div className="administracao-grade">
            {modulos.map(([rota, Icone, nome, descricao]) => {
              const destaque = rota === '/pdv'
              const Seta = destaque ? ArrowRight : ChevronRight

              return (
                <Link key={rota} to={rota} className={destaque ? 'administracao-pdv' : ''}>
                  <Icone size={23} aria-hidden="true" />
                  <span>
                    <strong>{nome}</strong>
                    <small>{descricao}</small>
                  </span>
                  <Seta size={18} aria-hidden="true" />
                </Link>
              )
            })}
          </div>
        </section>
      ))}
    </main>
  )
}

export default Administracao
