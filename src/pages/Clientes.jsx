import { useEffect, useState } from 'react'
import {
  Search,
  UserRound,
  MapPin,
  Plus,
  Pencil,
  Save,
  X
} from 'lucide-react'
import {
  normalizarTelefone,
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
import HistoricoCliente from '../components/HistoricoCliente'
import './Clientes.css'

const camposEndereco = [
  { id: 'apelido', nome: 'Identificação', exemplo: 'Casa ou Trabalho', limite: 40, obrigatorio: true },
  { id: 'cep', nome: 'CEP (opcional)', exemplo: '00000-000', limite: 9 },
  { id: 'rua', nome: 'Rua', limite: 150, obrigatorio: true },
  { id: 'numero', nome: 'Número', exemplo: '123 ou S/N', limite: 20, obrigatorio: true },
  { id: 'bairro', nome: 'Bairro', limite: 100, obrigatorio: true },
  { id: 'complemento', nome: 'Complemento', limite: 120 },
  { id: 'referencia', nome: 'Ponto de referência', limite: 150 }
]

const enderecoVazio = {
  apelido: '',
  cep: '',
  rua: '',
  numero: '',
  bairro: '',
  complemento: '',
  referencia: '',
  regiaoId: ''
}

function CadastroCliente({ telefone, encontrado, onVoltar }) {
  const [cliente, setCliente] = useState(encontrado)
  const [nome, setNome] = useState(encontrado?.nome || '')
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')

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

          <button
            className="clientes-secundario"
            onClick={onVoltar}
            disabled={salvando}
          >
            Nova busca
          </button>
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
              disabled={salvando}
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
              salvando ||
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
          <EnderecosCliente telefone={telefone} />
          <HistoricoCliente
            key={telefone}
            telefone={telefone}
          />
        </>
      )}
    </>
  )
}

function EnderecosCliente({ telefone }) {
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
        ? { regiaoId: '' }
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
        regiaoId: ''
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
              onClick={() => setAberto(false)}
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
                  <h3>{endereco.apelido}</h3>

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
                  disabled={ocupado}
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

function Clientes() {
  const [telefone, setTelefone] = useState('')
  const [resultado, setResultado] = useState(null)
  const [buscando, setBuscando] = useState(false)
  const [erro, setErro] = useState('')

  async function pesquisar(event) {
    event.preventDefault()

    if (buscando) return

    setErro('')
    setResultado(null)
    setBuscando(true)

    try {
      const numero = normalizarTelefone(telefone)
      const cliente = await buscarCliente(numero)

      setResultado({
        telefone: numero,
        cliente
      })
    } catch (error) {
      setErro(
        error.code
          ? 'Não foi possível consultar o cliente.'
          : error.message
      )
    } finally {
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

      {!resultado ? (
        <section className="clientes-painel">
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

            <button
              className="clientes-primario"
              disabled={buscando}
            >
              <Search size={20} />

              {buscando ? 'Buscando...' : 'Buscar cliente'}
            </button>

            {erro && (
              <p className="clientes-erro" role="alert">
                {erro}
              </p>
            )}
          </form>

          <p className="clientes-vazio">
            Pesquise pelo telefone para consultar ou cadastrar um cliente.
          </p>
        </section>
      ) : (
        <CadastroCliente
          key={resultado.telefone}
          telefone={resultado.telefone}
          encontrado={resultado.cliente}
          onVoltar={() => {
            setResultado(null)
            setTelefone('')
          }}
        />
      )}
    </main>
  )
}

export default Clientes