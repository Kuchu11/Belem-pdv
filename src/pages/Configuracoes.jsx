import { useSyncExternalStore, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Settings,
  Printer,
  Bluetooth,
  BluetoothOff,
  Search,
  RefreshCw,
  Wallet,
  ChevronRight,
  Trash2,
  Palette,
  Sun,
  Moon,
  CheckCircle2
} from 'lucide-react'
import {
  bluetoothDisponivel,
  obterImpressoraSalva,
  listarImpressoras,
  conectarImpressora,
  desconectarImpressora,
  esquecerImpressora,
  observarImpressora, estadoLocal,
  imprimirTeste
} from '../services/impressora'
import { useCentral } from '../hooks/useCentral'
import { configurarCentral } from '../services/filaImpressao'
import useTema from '../hooks/useTema'
import './Configuracoes.css'

function Configuracoes() {
  const processandoRef = useRef(false)
  const { tema, definirTema } = useTema()

  const [salva, setSalva] = useState(obterImpressoraSalva)
  const [dispositivos, setDispositivos] = useState([])
  const [selecionado, setSelecionado] = useState('')
  const local = useSyncExternalStore(observarImpressora, estadoLocal)
  const conectado = local === 'Conectada'
  const central = useCentral()
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')

  const disponivel = bluetoothDisponivel()

  async function executar(operacao) {
    if (!disponivel || processandoRef.current) return

    processandoRef.current = true

    setOcupado(true)
    setErro('')
    setMensagem('')

    try {
      await operacao()
    } catch (error) {
      setErro(
        error.message ||
        'Não foi possível realizar a operação.'
      )
    } finally {
      processandoRef.current = false
      setOcupado(false)
    }
  }

  function buscar() {
    executar(async () => {
      setDispositivos([])
      setSelecionado('')

      const dados = await listarImpressoras()

      setDispositivos(dados)

      const preferida = dados.find(
        (item) => item.mac === salva?.mac
      )

      if (preferida) {
        setSelecionado(preferida.mac)
      }

      setMensagem(
        dados.length > 0
          ? 'Selecione sua impressora.'
          : 'Nenhum dispositivo pareado encontrado.'
      )
    })
  }

  function conectar() {
    executar(async () => {
      const impressora = dispositivos.find(
        (item) => item.mac === selecionado
      ) || (
        selecionado === salva?.mac ? salva : null
      )

      if (!impressora) {
        throw new Error('Selecione uma impressora.')
      }

      const dados = await conectarImpressora(impressora)

      setSalva(dados)
      setMensagem('Conexão Bluetooth estabelecida.')
    })
  }

  function reconectar() {
    executar(async () => {
      if (!salva) return

      const dados = await conectarImpressora(salva)

      setSalva(dados)
      setMensagem('Conexão Bluetooth estabelecida.')
    })
  }

  function desconectar() {
    executar(async () => {
      await desconectarImpressora()

      setMensagem('Impressora desconectada.')
    })
  }

  function esquecer() {
    if (!window.confirm(
      'Deseja remover a impressora salva neste aparelho?'
    )) return

    executar(async () => {
      await esquecerImpressora()

      setSalva(null)
      setSelecionado('')
      setMensagem('Configuração da impressora removida.')
    })
  }

  function testar() {
    executar(async () => {
      await imprimirTeste()

      setMensagem(
        'Dados enviados. Confira a impressão no papel.'
      )
    })
  }

  return (
    <main className="configuracoes-page">
      <header className="configuracoes-heading">
        <h1>
          <Settings size={28} />
          Configurações
        </h1>

        <p>Preferências e equipamentos do PDV.</p>
      </header>

      <section className="configuracoes-painel">
        <h2>
          <Palette size={24} />
          Aparência
        </h2>

        <p className="configuracoes-nota">
          Escolha o tema de sua preferência para utilizar
          o PDV Belém.
        </p>

        <div
          className="configuracoes-temas"
          role="group"
          aria-label="Tema do aplicativo"
        >
          {[
            {
              id: 'light',
              nome: 'Modo claro',
              descricao: 'Interface clara e iluminada',
              icon: Sun
            },
            {
              id: 'dark',
              nome: 'Modo escuro',
              descricao: 'Interface escura e confortável',
              icon: Moon
            }
          ].map(({ id, nome, descricao, icon: Icon }) => (
            <button
              key={id}
              type="button"
              className={`configuracoes-tema ${
                tema === id ? 'selecionado' : ''
              }`}
              onClick={() => definirTema(id)}
              aria-pressed={tema === id}
            >
              <div
                className={`configuracoes-tema-preview ${id}`}
                aria-hidden="true"
              >
                <div className="tema-preview-header">
                  <span className="tema-preview-logo" />
                  <span className="tema-preview-titulo" />
                </div>

                <div className="tema-preview-conteudo">
                  <div className="tema-preview-card">
                    <span />
                    <span />
                  </div>

                  <div className="tema-preview-card">
                    <span />
                    <span />
                  </div>
                </div>

                <div className="tema-preview-botao" />
              </div>

              <div className="configuracoes-tema-info">
                <Icon size={22} />

                <div>
                  <strong>{nome}</strong>
                  <span>{descricao}</span>
                </div>

                {tema === id && (
                  <CheckCircle2
                    size={20}
                    className="configuracoes-tema-check"
                  />
                )}
              </div>
            </button>
          ))}
        </div>

        <p className="configuracoes-nota">
          Sua preferência será salva automaticamente
          neste dispositivo.
        </p>
      </section>

      <section className="configuracoes-painel">
        <h2>
          <Printer size={24} />
          Impressora Bluetooth
        </h2>

        <p className="configuracoes-nota">
          Ligue a RP Printer e realize o pareamento
          nas configurações de Bluetooth do Android.
        </p>

        <div className="configuracoes-impressora">
          <Bluetooth size={30} />

          <div>
            <span>Impressora salva</span>

            <strong>
              {salva?.nome || 'Nenhuma selecionada'}
            </strong>

            {salva && <span>{salva.mac}</span>}

            <span className={
              conectado
                ? 'configuracoes-conectada'
                : 'configuracoes-desconectada'
            }>
              {local}
            </span>
          </div>
        </div>

        {!disponivel && (
          <p className="configuracoes-aviso">
            A impressão Bluetooth funciona no aplicativo
            Android. No navegador, esta função permanece
            indisponível.
          </p>
        )}

        <button
          type="button"
          className="configuracoes-botao"
          onClick={buscar}
          disabled={ocupado || !disponivel}
        >
          <Search size={19} />

          {ocupado
            ? 'Processando...'
            : 'Buscar dispositivos pareados'}
        </button>

        {dispositivos.length > 0 && (
          <>
            <label className="configuracoes-campo">
              Dispositivos encontrados

              <select
                value={selecionado}
                onChange={(event) =>
                  setSelecionado(event.target.value)
                }
                disabled={ocupado}
              >
                <option value="">Selecione a impressora</option>

                {dispositivos.map((item) => (
                  <option key={item.mac} value={item.mac}>
                    {item.nome} ({item.mac})
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              className="configuracoes-botao primario"
              onClick={conectar}
              disabled={ocupado || !selecionado}
            >
              <Bluetooth size={20} />
              Conectar impressora
            </button>
          </>
        )}

        {salva && (
          <>
            <button
              type="button"
              className="configuracoes-botao"
              onClick={reconectar}
              disabled={ocupado || !disponivel}
            >
              <RefreshCw size={19} />
              Reconectar impressora salva
            </button>

            <button
              type="button"
              className="configuracoes-botao primario"
              onClick={testar}
              disabled={ocupado || !disponivel}
            >
              <Printer size={20} />
              Imprimir teste
            </button>

            <button
              type="button"
              className="configuracoes-botao"
              onClick={desconectar}
              disabled={ocupado || !disponivel}
            >
              <BluetoothOff size={19} />
              Desconectar
            </button>

            <button
              type="button"
              className="configuracoes-botao perigo"
              onClick={esquecer}
              disabled={ocupado || !disponivel}
            >
              <Trash2 size={19} />
              Esquecer impressora
            </button>
          </>
        )}

        {erro && (
          <p className="configuracoes-erro" role="alert">
            {erro}
          </p>
        )}

        {mensagem && (
          <p className="configuracoes-sucesso" role="status">
            {mensagem}
          </p>
        )}
      </section>

      <section className="configuracoes-painel">
        <h2><Printer size={24} /> Central de impressão</h2>
        <strong>{central.mensagem}</strong>
        <p className="configuracoes-nota">
          {central.aqui ? 'Este aparelho é a central. ' : ''}
          {central.dispositivo && 'Aparelho ' + central.dispositivo.slice(0, 8) + '. '}
          Mantenha o aplicativo Android aberto com a impressora conectada.
          Desative a central antes de sair ou trocar de aparelho.
          Após 90 segundos sem sinal, outro Android pode assumir.
        </p>
        {disponivel && (
          <button type="button" className="configuracoes-botao primario"
            disabled={ocupado || (!central.aqui && (!conectado || central.online))}
            onClick={() => executar(async () => {
              try {
                await configurarCentral(central.aqui ? 'desativar' : 'ativar')
              } catch {
                throw new Error('Confira as permissões e a conexão. Se outra central estava ativa, aguarde 90 segundos sem sinal.')
              }
            })}>
            {central.aqui ? 'Desativar central' : 'Usar este aparelho como central'}
          </button>
        )}
      </section>

      <Link
        className="configuracoes-atalho"
        to="/caixa"
      >
        <Wallet size={24} />

        <div>
          <strong>Controle de caixa</strong>
          <span>Abertura, fechamento e movimentações</span>
        </div>

        <ChevronRight size={20} />
      </Link>
    </main>
  )
}

export default Configuracoes
