import { useEffect, useRef, useState } from 'react'
import {
  Search,
  Users,
  FolderOpen,
  ArrowLeft,
  ChevronDown,
  RefreshCw,
  MessageCircle,
  UserRound,
  MapPin,
  Plus,
  Pencil,
  Save,
  X
} from 'lucide-react'
import {
  consultarClientes,
  contarClientes,
  normalizarTelefone,
  alterarStatusCadastro,
  buscarCliente,
  cadastrarCliente,
  editarCliente,
  cadastrarEndereco,
  editarEndereco,
  observarEnderecos
} from '../services/clientes'
import {
  observarTaxasEntrega,
  identificarRegioes
} from '../services/taxasEntrega'
import { consultarCep } from '../services/cep'
import { obterLocalizacao } from '../services/localizacao'
import HistoricoCliente from '../components/HistoricoCliente'
import './Clientes.css'

const camposEndereco = [
  { id: 'apelido', nome: 'Identificação', exemplo: 'Casa ou Trabalho', limite: 40, obrigatorio: true },
  { id: 'cep', nome: 'CEP (opcional)', exemplo: '00000-000', limite: 9 },
  { id: 'rua', nome: 'Rua', limite: 150, obrigatorio: true },
  { id: 'numero', nome: 'Número', exemplo: '123 ou S/N', limite: 20, obrigatorio: true },
  { id: 'bairro', nome: 'Bairro', limite: 100, obrigatorio: true },
  { id: 'complemento', nome: 'Complemento', limite: 120 },
  { id: 'referencia', nome: 'Ponto de referência', limite: 150 },
  { id: 'localizacao', nome: 'Localização compartilhada (opcional)', exemplo: 'Cole o link do Google Maps', limite: 2048 }
]

const enderecoVazio = {
  apelido: '',
  cep: '',
  rua: '',
  numero: '',
  bairro: '',
  complemento: '',
  referencia: '',
  localizacao: '',
  regiaoId: ''
}

function CadastroCliente({ administrador, telefone, encontrado, onVoltar }) {
  const [cliente, setCliente] = useState(encontrado)
  const [nome, setNome] = useState(encontrado?.nome || '')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')

  async function alternarStatus() {
    setSalvando(true)
    setErro('')
    try {
      const ativo = await alterarStatusCadastro(telefone, cliente)
      setCliente({ ...cliente, ativo })
    } catch (erro) {
      setErro(erro.code ? 'Não foi possível alterar o cliente.' : erro.message)
    } finally {
      setSalvando(false)
    }
  }

  async function salvar(event) {
    event.preventDefault()

    if (salvando) return

    setSalvando(true)
    setErro('')
    setMensagem('')

    try {
      if (cliente) {
        const nomeAtual = await editarCliente(telefone, nome)

        setCliente((anterior) => ({
          ...anterior,
          nome: nomeAtual
        }))

        setNome(nomeAtual)
      } else {
        const novo = await cadastrarCliente(telefone, nome)

        setCliente(novo)
        setNome(novo.nome)
      }

      setMensagem('Cliente salvo com sucesso.')
    } catch (error) {
      setErro(
        error.code
          ? 'Não foi possível salvar o cliente.'
          : error.message
      )
    } finally {
      setSalvando(false)
    }
  }

  return (
    <>
      <section className="clientes-painel">
        <div className="clientes-painel-heading">
          <UserRound size={23} />

          <div>
            <h2>
              {cliente ? 'Cliente cadastrado' : 'Novo cliente'}
            </h2>

            <p>Telefone: {telefone}</p>
          </div>

          <div className="clientes-registro-acoes">
            {cliente?.ativo === false && <strong>Cliente inativo</strong>}
            {cliente && administrador && (
              <button type="button" className="clientes-secundario"
                disabled={salvando || nome.trim() !== cliente.nome} onClick={alternarStatus}>
                {cliente.ativo === false ? 'Reativar cliente' : 'Desativar cliente'}
              </button>
            )}
            {cliente && (
              <button
                type="button"
                className="clientes-whatsapp"
                onClick={() => abrirWhatsApp(telefone)}
                disabled={salvando}
              >
                <MessageCircle size={18} />
                WhatsApp
              </button>
            )}

            <button
              className="clientes-secundario"
              data-voltar="cliente" onClick={onVoltar}
              disabled={salvando}
            >
              Voltar aos clientes
            </button>
          </div>
        </div>

        <form
          className="clientes-form"
          onSubmit={salvar}
        >
          <label className="clientes-campo">
            Nome do cliente

            <input
              value={nome}
              onChange={(event) => setNome(event.target.value)}
              maxLength={120}
              required
              disabled={salvando || cliente?.ativo === false}
            />
          </label>

          {erro && (
            <p className="clientes-erro" role="alert">
              {erro}
            </p>
          )}

          {mensagem && (
            <p className="clientes-sucesso" role="status">
              {mensagem}
            </p>
          )}

          <button
            className="clientes-primario"
            disabled={
              salvando || cliente?.ativo === false ||
              (cliente && nome.trim() === cliente.nome)
            }
          >
            <Save size={18} />

            {salvando ? 'Salvando...' : 'Salvar cliente'}
          </button>
        </form>
      </section>

      {cliente && (
        <>
          {cliente.ativo !== false && (
            <EnderecosCliente administrador={administrador} telefone={telefone} />
          )}
          <HistoricoCliente
            key={telefone}
            telefone={telefone}
          />
        </>
      )}
    </>
  )
}

function EnderecosCliente({ administrador, telefone }) {
  const [enderecos, setEnderecos] = useState([])
  const [regioes, setRegioes] = useState([])
  const [form, setForm] = useState(enderecoVazio)
  const [editando, setEditando] = useState(null)
  const [aberto, setAberto] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [erroLeitura, setErroLeitura] = useState('')
  const [erroRegioes, setErroRegioes] = useState('')
  const [carregandoRegioes, setCarregandoRegioes] = useState(true)
  const [buscandoCep, setBuscandoCep] = useState(false)
  const [mensagemCep, setMensagemCep] = useState('')

  const ocupado = salvando || buscandoCep

  const regioesIdentificadas = identificarRegioes(
    form.bairro,
    regioes
  )

  const regioesDisponiveis = regioesIdentificadas.length > 0
    ? regioesIdentificadas
    : regioes.filter((regiao) => regiao.ativo)

  const regiaoAtual = regioesIdentificadas.length === 1
    ? regioesIdentificadas[0].id
    : regioesDisponiveis.some(
        (regiao) => regiao.id === form.regiaoId
      )
      ? form.regiaoId
      : ''

  useEffect(() => observarEnderecos(
    telefone,
    (dados) => {
      setEnderecos(dados)
      setCarregando(false)
      setErroLeitura('')
    },
    () => {
      setErroLeitura(
        'Não foi possível carregar os endereços.'
      )

      setCarregando(false)
    }
  ), [telefone])

  useEffect(() => observarTaxasEntrega(
    (dados) => {
      setRegioes(dados)
      setErroRegioes('')
      setCarregandoRegioes(false)
    },
    () => {
      setErroRegioes(
        'Não foi possível carregar as regiões.'
      )

      setCarregandoRegioes(false)
    }
  ), [])

  function abrirFormulario(endereco = null) {
    if (ocupado) return

    setEditando(endereco?.id || null)

    setForm(
      endereco
        ? { ...enderecoVazio, ...endereco }
        : { ...enderecoVazio }
    )

    setErro('')
    setMensagemCep('')
    setAberto(true)
  }

  function alterarCampo(campo, valor) {
    setErro('')
    setMensagemCep('')

    setForm((anterior) => ({
      ...anterior,
      [campo]: valor,
      ...(['bairro', 'cep', 'rua'].includes(campo)
        ? { regiaoId: '', localizacao: '' }
        : {})
    }))
  }

  async function buscarCep() {
    if (ocupado) return

    setErro('')
    setMensagemCep('')
    setBuscandoCep(true)

    try {
      const endereco = await consultarCep(form.cep)

      setForm((anterior) => ({
        ...anterior,
        cep: endereco.cep,
        rua: endereco.rua || '',
        bairro: endereco.bairro || '',
        regiaoId: '',
        localizacao: ''
      }))

      const localidade = [
        endereco.cidade,
        endereco.estado
      ].filter(Boolean).join(' - ')

      setMensagemCep(
        `CEP localizado em ${localidade}. Confira os dados e selecione a região de entrega.`
      )
    } catch (error) {
      setErro(error.message)
    } finally {
      setBuscandoCep(false)
    }
  }

  async function salvar(event) {
    event.preventDefault()

    if (ocupado) return

    setSalvando(true)
    setErro('')

    try {
      if (editando) {
        await editarEndereco(telefone, editando, {
          ...form,
          regiaoId: regiaoAtual
        })
      } else {
        await cadastrarEndereco(telefone, {
          ...form,
          regiaoId: regiaoAtual
        })
      }

      setAberto(false)
      setMensagemCep('')
    } catch (error) {
      setErro(
        error.code
          ? 'Não foi possível salvar o endereço.'
          : error.message
      )
    } finally {
      setSalvando(false)
    }
  }

  return (
    <section className="clientes-painel">
      <div className="clientes-painel-heading">
        <MapPin size={23} />

        <div>
          <h2>Endereços</h2>

          <p>
            {enderecos.length} endereço(s) cadastrado(s)
          </p>
        </div>

        <button
          className="clientes-primario"
          onClick={() => abrirFormulario()}
          disabled={
            ocupado ||
            carregando ||
            Boolean(erroLeitura)
          }
        >
          <Plus size={18} />
          Novo endereço
        </button>
      </div>

      {erroLeitura && (
        <p className="clientes-erro" role="alert">
          {erroLeitura}
        </p>
      )}

      {aberto && (
        <form
          className="clientes-form clientes-endereco-form"
          onSubmit={salvar}
        >
          <h3>
            {editando ? 'Editar endereço' : 'Novo endereço'}
          </h3>

          <div className="clientes-campos-grid">
            {camposEndereco.map((campo) =>
              campo.id === 'cep' ? (
                <div
                  className="clientes-cep"
                  key={campo.id}
                >
                  <label className="clientes-campo">
                    CEP (opcional)

                    <input
                      value={form.cep}
                      placeholder="00000-000"
                      maxLength={9}
                      inputMode="numeric"
                      disabled={ocupado}
                      onChange={(event) =>
                        alterarCampo('cep', event.target.value)
                      }
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          buscarCep()
                        }
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    className="clientes-secundario"
                    onClick={buscarCep}
                    disabled={
                      ocupado ||
                      !/^\d{5}-?\d{3}$/.test(form.cep.trim())
                    }
                  >
                    <Search size={18} />

                    {buscandoCep ? 'Buscando...' : 'Buscar CEP'}
                  </button>
                </div>
              ) : (
                <label
                  className="clientes-campo"
                  key={campo.id}
                >
                  {campo.nome}

                  <input
                    value={form[campo.id]}
                    placeholder={campo.exemplo}
                    maxLength={campo.limite}
                    required={campo.obrigatorio}
                    disabled={ocupado}
                    onChange={(event) =>
                      alterarCampo(campo.id, event.target.value)
                    }
                  />
                </label>
              )
            )}

            <label className="clientes-campo">
              Região de entrega

              <select
                value={regiaoAtual}
                disabled={
                  ocupado ||
                  carregandoRegioes ||
                  Boolean(erroRegioes)
                }
                onChange={(event) =>
                  alterarCampo('regiaoId', event.target.value)
                }
              >
                <option value="">
                  Definir posteriormente
                </option>

                

                {regioesDisponiveis.map((regiao) => (
                  <option
                    key={regiao.id}
                    value={regiao.id}
                    disabled={!regiao.ativo}
                  >
                    {regiao.nome}
                    {!regiao.ativo ? ' (inativa)' : ''}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {form.bairro.trim() &&
            !carregandoRegioes &&
            !erroRegioes && (
              <p className="clientes-vazio">
                {regioesIdentificadas.length === 1
                  ? 'Região identificada automaticamente.'
                  : regioesIdentificadas.length > 1
                    ? 'Confira qual região corresponde ao endereço.'
                    : 'Bairro sem associação automática. Confira a região manualmente.'}
              </p>
          )}

          {mensagemCep && (
            <p className="clientes-sucesso" role="status">
              {mensagemCep}
            </p>
          )}

          {erroRegioes && (
            <p className="clientes-erro">
              {erroRegioes} Você pode cadastrar o endereço sem definir a região.
            </p>
          )}

          {erro && (
            <p className="clientes-erro" role="alert">
              {erro}
            </p>
          )}

          <div className="clientes-acoes">
            <button
              type="button"
              className="clientes-secundario"
              data-voltar="" onClick={() => setAberto(false)}
              disabled={ocupado}
            >
              <X size={18} />
              Cancelar
            </button>

            <button
              className="clientes-primario"
              disabled={ocupado}
            >
              <Save size={18} />

              {salvando
                ? 'Salvando...'
                : 'Salvar endereço'}
            </button>
          </div>
        </form>
      )}

      {carregando ? (
        <p className="clientes-vazio">
          Carregando endereços...
        </p>
      ) : !erroLeitura && (
        enderecos.length === 0 ? (
          <p className="clientes-vazio">
            Nenhum endereço cadastrado.
          </p>
        ) : (
          <div className="clientes-enderecos">
            {enderecos.map((endereco) => (
              <article
                className="clientes-endereco"
                key={endereco.id}
              >
                <MapPin size={22} />

                <div>
                  <h3>{endereco.apelido}{endereco.ativo === false && ' (inativo)'}</h3>
                  {administrador && (
                    <button type="button" className="clientes-secundario"
                      disabled={ocupado || aberto}
                      onClick={async () => {
                        setSalvando(true)
                        try {
                          await alterarStatusCadastro(telefone, endereco)
                        } catch (erro) {
                          window.alert(erro.code ? 'Não foi possível alterar o endereço.' : erro.message)
                        } finally {
                          setSalvando(false)
                        }
                      }}>
                      {endereco.ativo === false ? 'Reativar endereço' : 'Desativar endereço'}
                    </button>
                  )}

                  <p>
                    {endereco.rua}, {endereco.numero}
                    {' — '}
                    {endereco.bairro}
                  </p>

                  {endereco.complemento && (
                    <p>{endereco.complemento}</p>
                  )}

                  {endereco.cep && (
                    <p>CEP: {endereco.cep}</p>
                  )}

                  {endereco.referencia && (
                    <p>
                      Referência: {endereco.referencia}
                    </p>
                  )}

                  {obterLocalizacao(endereco.localizacao) && (
                    <p>
                      <a
                        href={obterLocalizacao(endereco.localizacao)}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: 'var(--color-success)' }}
                      >
                        Abrir localização compartilhada
                      </a>
                    </p>
                  )}

                  <p>
                    Região: {
                      regioes.find(
                        (regiao) =>
                          regiao.id === endereco.regiaoId
                      )?.nome || 'Não definida'
                    }
                  </p>
                </div>

                <button
                  className="clientes-secundario"
                  disabled={ocupado || endereco.ativo === false}
                  onClick={() => abrirFormulario(endereco)}
                  aria-label={`Editar ${endereco.apelido}`}
                >
                  <Pencil size={18} />
                </button>
              </article>
            ))}
          </div>
        )
      )}
    </section>
  )
}

function abrirWhatsApp(telefone) {
  try {
    const numero = normalizarTelefone(telefone)

    window.open(
      `https://wa.me/55${numero}`,
      '_blank',
      'noopener,noreferrer'
    )
  } catch {
    window.alert('O telefone deste cliente é inválido.')
  }
}

function ListaClientes({ onSelecionar, onNovo }) {
  const carregandoRef = useRef(false)

  const [clientes, setClientes] = useState([])
  const [pesquisa, setPesquisa] = useState('')
  const [termo, setTermo] = useState('')
  const [total, setTotal] = useState(null)
  const [cursor, setCursor] = useState(null)
  const [possuiMais, setPossuiMais] = useState(false)
  const [carregando, setCarregando] = useState(true)
  const [carregandoMais, setCarregandoMais] = useState(false)
  const [erro, setErro] = useState('')
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    let ativo = true

    consultarClientes(termo)
      .then((resultado) => {
        if (!ativo) return

        setClientes(resultado.clientes)
        setCursor(resultado.cursor)
        setPossuiMais(resultado.possuiMais)
        setErro('')
      })
      .catch(() => {
        if (!ativo) return

        setClientes([])
        setCursor(null)
        setPossuiMais(false)
        setErro('Não foi possível carregar os clientes.')
      })
      .finally(() => {
        if (ativo) {
          setCarregando(false)
        }
      })

    return () => {
      ativo = false
    }
  }, [termo, versao])

  useEffect(() => {
    let ativo = true

    contarClientes()
      .then((quantidade) => {
        if (ativo) {
          setTotal(quantidade)
        }
      })
      .catch(() => {
        if (ativo) {
          setTotal(null)
        }
      })

    return () => {
      ativo = false
    }
  }, [versao])

  function atualizar(novoTermo) {
    if (carregando || carregandoRef.current) return

    setCarregando(true)
    setErro('')
    setTermo(novoTermo)
    setVersao((anterior) => anterior + 1)
  }

  function pesquisar(event) {
    event.preventDefault()
    atualizar(pesquisa.trim())
  }

  function limparPesquisa() {
    setPesquisa('')
    atualizar('')
  }

  async function carregarMais() {
    if (
      carregando ||
      carregandoRef.current ||
      !possuiMais ||
      !cursor
    ) {
      return
    }

    carregandoRef.current = true

    setCarregandoMais(true)
    setErro('')

    try {
      const resultado = await consultarClientes(
        termo,
        cursor
      )

      setClientes((anteriores) => {
        const unicos = new Map(
          anteriores.map((cliente) => [
            cliente.id,
            cliente
          ])
        )

        for (const cliente of resultado.clientes) {
          unicos.set(cliente.id, cliente)
        }

        return [...unicos.values()]
      })

      setCursor(resultado.cursor)
      setPossuiMais(resultado.possuiMais)
    } catch {
      setErro('Não foi possível carregar mais clientes.')
    } finally {
      carregandoRef.current = false
      setCarregandoMais(false)
    }
  }

  function formatarTelefone(valor) {
    const numero = String(valor ?? '')
      .replace(/\D/g, '')

    if (numero.length === 11) {
      return `(${numero.slice(0, 2)}) ${numero.slice(2, 7)}-${numero.slice(7)}`
    }

    if (numero.length === 10) {
      return `(${numero.slice(0, 2)}) ${numero.slice(2, 6)}-${numero.slice(6)}`
    }

    return numero
  }

  const ocupado = carregando || carregandoMais

  return (
    <>
      <section className="clientes-painel clientes-resumo-geral">
        <div className="clientes-painel-heading">
          <Users size={26} />

          <div>
            <p>Total de clientes cadastrados</p>

            <strong className="clientes-total">
              {total === null ? '—' : total}
            </strong>
          </div>

          <button
            type="button"
            className="clientes-secundario"
            onClick={() => atualizar(termo)}
            disabled={ocupado}
            title="Atualizar clientes"
            aria-label="Atualizar clientes"
          >
            <RefreshCw size={18} />
          </button>
        </div>
      </section>

      <section className="clientes-painel">
        <div className="clientes-painel-heading">
          <Users size={23} />

          <div>
            <h2>Clientes cadastrados</h2>
            <p>Consulte os cadastros e históricos</p>
          </div>

          <button
            className="clientes-primario"
            onClick={onNovo}
            disabled={ocupado}
          >
            <Plus size={18} />
            Novo cliente
          </button>
        </div>

        <form
          className="clientes-pesquisa"
          onSubmit={pesquisar}
        >
          <label className="clientes-campo">
            <input
              type="search"
              aria-label="Pesquisar por nome ou telefone"
              value={pesquisa}
              onChange={(event) =>
                setPesquisa(event.target.value)
              }
              placeholder="Pesquisar por nome ou telefone..."
              maxLength={120}
              disabled={ocupado}
            />
          </label>

          <button
            className="clientes-primario"
            disabled={ocupado}
          >
            <Search size={18} />
            Buscar
          </button>

          {(pesquisa || termo) && (
            <button
              type="button"
              className="clientes-secundario"
              onClick={limparPesquisa}
              disabled={ocupado}
              aria-label="Limpar pesquisa"
              title="Limpar pesquisa"
            >
              <X size={18} />
            </button>
          )}
        </form>

        {erro && (
          <p className="clientes-erro" role="alert">
            {erro}
          </p>
        )}

        {carregando ? (
          <p className="clientes-vazio">
            {termo
              ? 'Pesquisando clientes...'
              : 'Carregando clientes...'}
          </p>
        ) : (
          <>
            {termo && (
              <p className="clientes-vazio">
                Resultados para: {termo}
              </p>
            )}

            {!erro && clientes.length === 0 && (
              <div className="clientes-lista-vazia">
                <Users size={36} />

                <h3>
                  {termo
                    ? 'Nenhum cliente encontrado'
                    : 'Nenhum cliente cadastrado'}
                </h3>

                <p>
                  {termo
                    ? 'Confira o nome ou telefone informado.'
                    : 'Cadastre o primeiro cliente do restaurante.'}
                </p>
              </div>
            )}

            <div className="clientes-listagem">
              {clientes.map((cliente) => (
                <article
                  className="clientes-registro"
                  key={cliente.id}
                >
                  <div className="clientes-registro-icon">
                    <UserRound size={23} />
                  </div>

                  <div className="clientes-registro-info">
                    <h3>{cliente.nome}{cliente.ativo === false && ' (inativo)'}</h3>

                    <p>
                      {formatarTelefone(
                        cliente.telefone || cliente.id
                      )}
                    </p>
                  </div>

                  <div className="clientes-registro-acoes">
                    <button
                      type="button"
                      className="clientes-whatsapp"
                      onClick={() =>
                        abrirWhatsApp(cliente.telefone || cliente.id)
                      }
                      disabled={ocupado}
                      title="Abrir conversa no WhatsApp"
                    >
                      <MessageCircle size={18} />
                      WhatsApp
                    </button>

                    <button
                      className="clientes-secundario"
                      onClick={() =>
                        onSelecionar(cliente)
                      }
                      disabled={ocupado}
                    >
                      <FolderOpen size={18} />
                      Ver cadastro
                    </button>
                  </div>
                </article>
              ))}
            </div>

            {clientes.length > 0 && (
              <div className="clientes-listagem-rodape">
                <p>
                  {clientes.length} cliente(s) exibido(s)

                  {!termo && total !== null
                    ? ` de ${total}`
                    : ''}
                </p>

                {possuiMais && (
                  <button
                    className="clientes-secundario"
                    onClick={carregarMais}
                    disabled={ocupado}
                  >
                    <ChevronDown size={18} />

                    {carregandoMais
                      ? 'Carregando...'
                      : 'Carregar mais'}
                  </button>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </>
  )
}

function Clientes({ administrador }) {
  const buscandoRef = useRef(false)

  const [telefone, setTelefone] = useState('')
  const [resultado, setResultado] = useState(null)
  const [novoAberto, setNovoAberto] = useState(false)
  const [buscando, setBuscando] = useState(false)
  const [erro, setErro] = useState('')

  function selecionarCliente(cliente) {
    setResultado({
      telefone: cliente.telefone || cliente.id,
      cliente
    })

    setErro('')
    setNovoAberto(false)

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }

  function abrirNovoCliente() {
    setTelefone('')
    setErro('')
    setNovoAberto(true)
  }

  function voltar() {
    if (buscandoRef.current) return

    setResultado(null)
    setNovoAberto(false)
    setTelefone('')
    setErro('')
  }

  async function pesquisar(event) {
    event.preventDefault()

    if (buscandoRef.current) return

    buscandoRef.current = true

    setErro('')
    setBuscando(true)

    try {
      const numero = normalizarTelefone(telefone)
      const cliente = await buscarCliente(numero)

      setResultado({
        telefone: numero,
        cliente
      })

      setNovoAberto(false)
    } catch (error) {
      setErro(
        error.code
          ? 'Não foi possível consultar o cliente.'
          : error.message
      )
    } finally {
      buscandoRef.current = false
      setBuscando(false)
    }
  }

  return (
    <main className="clientes-page">
      <header className="clientes-heading">
        <h1>Clientes</h1>

        <p>
          Cadastro, endereços e histórico de pedidos
        </p>
      </header>

      {resultado ? (
        <CadastroCliente
          administrador={administrador}
          key={resultado.telefone}
          telefone={resultado.telefone}
          encontrado={resultado.cliente}
          onVoltar={voltar}
        />
      ) : novoAberto ? (
        <section className="clientes-painel">
          <div className="clientes-painel-heading">
            <UserRound size={23} />

            <div>
              <h2>Novo cliente</h2>

              <p>
                Informe o telefone para verificar se o cliente já possui cadastro.
              </p>
            </div>

            <button
              className="clientes-secundario"
              data-voltar="cliente" onClick={voltar}
              disabled={buscando}
            >
              <ArrowLeft size={18} />
              Voltar
            </button>
          </div>

          <form
            className="clientes-form"
            onSubmit={pesquisar}
          >
            <label className="clientes-campo">
              Telefone com DDD

              <input
                type="tel"
                value={telefone}
                onChange={(event) =>
                  setTelefone(event.target.value)
                }
                placeholder="(85) 99999-9999"
                maxLength={24}
                required
                disabled={buscando}
              />
            </label>

            {erro && (
              <p className="clientes-erro" role="alert">
                {erro}
              </p>
            )}

            <button
              className="clientes-primario"
              disabled={buscando}
            >
              <Search size={18} />

              {buscando
                ? 'Consultando...'
                : 'Continuar'}
            </button>
          </form>
        </section>
      ) : (
        <ListaClientes
          onSelecionar={selecionarCliente}
          onNovo={abrirNovoCliente}
        />
      )}
    </main>
  )
}

export default Clientes