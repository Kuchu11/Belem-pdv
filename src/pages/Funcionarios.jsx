import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { exigirConfirmacao } from '../services/confirmacao'
import {
  ArrowLeft,
  Users,
  UserRound,
  Plus,
  Search,
  Pencil,
  ToggleLeft,
  ToggleRight,
  KeyRound,
  Save,
  X,
  Eye,
  EyeOff,
  Trash2
} from 'lucide-react'
import {
  observarFuncionarios,
  cadastrarFuncionario,
  editarFuncionario,
  alterarStatusFuncionario,
  redefinirSenhaFuncionario,
  excluirFuncionario
} from '../services/funcionarios'
import './Categorias.css'
import './Produtos.css'
import './Funcionarios.css'

const nomesPerfis = {
  administrador: 'Administrador',
  atendente: 'Atendente',
  entregador: 'Entregador'
}

const formularioInicial = {
  nome: '',
  email: '',
  perfil: 'atendente',
  senha: '',
  confirmarSenha: ''
}

function normalizar(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
}

function mensagemErro(error) {
  const mensagens = {
    'auth/email-already-in-use':
      'Este e-mail já possui uma conta cadastrada.',
    'auth/invalid-email':
      'Informe um e-mail válido.',
    'auth/weak-password':
      'Escolha uma senha mais segura.',
    'auth/too-many-requests':
      'Muitas tentativas. Tente novamente mais tarde.',
    'auth/network-request-failed':
      'Confira sua conexão com a internet.',
    'permission-denied':
      'Você não possui permissão para realizar esta operação.'
  }

  return mensagens[error.code] ||
    (error.code
      ? 'Não foi possível concluir a operação.'
      : error.message)
}

function Funcionarios({ usuario }) {
  const processandoRef = useRef(false)

  const [funcionarios, setFuncionarios] = useState([])
  const [pesquisa, setPesquisa] = useState('')
  const [filtroPerfil, setFiltroPerfil] = useState('')
  const [filtroStatus, setFiltroStatus] = useState('')

  const [form, setForm] = useState(formularioInicial)
  const [editando, setEditando] = useState(null)
  const [formAberto, setFormAberto] = useState(false)
  const [mostrarSenha, setMostrarSenha] = useState(false)

  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [erroLeitura, setErroLeitura] = useState('')
  const [tentativa, setTentativa] = useState(0)
  const [mensagem, setMensagem] = useState('')

  useEffect(() => {
    let ativo = true
    let parar
    function falha() {
      if (!ativo) return
      setFuncionarios([])
      setCarregando(false)
      setErroLeitura('Confirme a identidade para consultar os funcionários.')
    }
    async function consultar() {
      await exigirConfirmacao('Autorize o acesso à lista de funcionários.')
      if (!ativo) return
      parar = observarFuncionarios(dados => {
        setFuncionarios(dados)
        setCarregando(false)
        setErroLeitura('')
      }, falha)
    }
    const inicio = setTimeout(() => consultar().catch(falha), 0)
    return () => {
      ativo = false
      clearTimeout(inicio)
      parar?.()
    }
  }, [tentativa])

  const ativos = funcionarios.filter(
    (funcionario) => funcionario.ativo === true
  ).length

  const inativos = funcionarios.length - ativos

  const funcionariosFiltrados = funcionarios.filter(
    (funcionario) => {
      const texto = normalizar(pesquisa)

      const correspondePesquisa =
        normalizar(funcionario.nome).includes(texto) ||
        normalizar(funcionario.email).includes(texto)

      const correspondePerfil =
        !filtroPerfil ||
        funcionario.perfil === filtroPerfil

      const correspondeStatus =
        !filtroStatus ||
        (
          filtroStatus === 'ativo'
            ? funcionario.ativo === true
            : funcionario.ativo !== true
        )

      return (
        correspondePesquisa &&
        correspondePerfil &&
        correspondeStatus
      )
    }
  )

  function alterarCampo(campo, valor) {
    setForm((anterior) => ({
      ...anterior,
      [campo]: valor
    }))

    setErro('')
  }

  function novoFuncionario() {
    if (processandoRef.current) return

    setForm({ ...formularioInicial })
    setEditando(null)
    setMostrarSenha(false)
    setErro('')
    setMensagem('')
    setFormAberto(true)
  }

  function abrirEdicao(funcionario) {
    if (processandoRef.current) return

    setForm({
      nome: funcionario.nome,
      email: funcionario.email,
      perfil: funcionario.perfil,
      senha: '',
      confirmarSenha: ''
    })

    setEditando(funcionario.id)
    setMostrarSenha(false)
    setErro('')
    setMensagem('')
    setFormAberto(true)

    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    })
  }

  function limparFormulario() {
    setForm({ ...formularioInicial })
    setEditando(null)
    setMostrarSenha(false)
    setFormAberto(false)
  }

  function fecharFormulario() {
    if (processandoRef.current) return

    limparFormulario()
    setErro('')
  }

  async function executar(operacao) {
    if (processandoRef.current) return

    processandoRef.current = true

    setSalvando(true)
    setErro('')
    setMensagem('')

    try {
      await operacao()
    } catch (error) {
      setErro(mensagemErro(error))
    } finally {
      processandoRef.current = false
      setSalvando(false)
    }
  }

  async function salvarFuncionario(event) {
    event.preventDefault()

    if (processandoRef.current) return

    if (!editando) {
      if (form.senha.length < 8) {
        setErro(
          'A senha deve possuir pelo menos 8 caracteres.'
        )
        return
      }

      if (form.senha !== form.confirmarSenha) {
        setErro('As senhas informadas não correspondem.')
        return
      }
    }

    if (
      form.perfil === 'administrador' &&
      editando !== usuario.uid
    ) {
      const confirmar = window.confirm(
        'Este funcionário terá acesso administrativo completo. Deseja continuar?'
      )

      if (!confirmar) return
    }

    await executar(async () => {
      if (editando) {
        await editarFuncionario(editando, form)

        setMensagem(
          'Funcionário atualizado com sucesso.'
        )
      } else {
        await cadastrarFuncionario(form)

        setMensagem(
          'Funcionário cadastrado com sucesso.'
        )
      }

      limparFormulario()
    })
  }

  async function alterarStatus(funcionario) {
    const novoStatus = !funcionario.ativo

    const confirmar = window.confirm(
      novoStatus
        ? `Deseja reativar ${funcionario.nome}?`
        : `Deseja desativar ${funcionario.nome}? Confira antes se não há entregas ou atendimentos pendentes vinculados a esta conta.`
    )

    if (!confirmar) return

    await executar(async () => {
      await alterarStatusFuncionario(
        funcionario.id,
        novoStatus
      )

      setMensagem(
        novoStatus
          ? 'Funcionário reativado com sucesso.'
          : 'Acesso do funcionário desativado.'
      )
    })
  }

  async function excluir(funcionario) {
    if (funcionario.id === usuario.uid) return

    if (funcionario.ativo !== false) {
      setErro('Desative o funcionário antes de excluir.')
      return
    }

    const confirmar = window.confirm(
      `Deseja excluir definitivamente o cadastro de ${funcionario.nome} do PDV?

O acesso será removido e os históricos serão preservados.

A conta de autenticação continuará registrada no Firebase.

Esta ação não poderá ser desfeita pelo PDV.`
    )

    if (!confirmar) return

    await executar(async () => {
      await excluirFuncionario(funcionario.id)

      if (editando === funcionario.id) {
        limparFormulario()
      }

      setMensagem(
        'Cadastro do funcionário excluído com sucesso.'
      )
    })
  }

  async function redefinirSenha(funcionario) {
    const confirmar = window.confirm(
      `Solicitar redefinição de senha para ${funcionario.email}?`
    )

    if (!confirmar) return

    await executar(async () => {
      await redefinirSenhaFuncionario(
        funcionario.id
      )

      setMensagem(
        'Solicitação enviada. Oriente o funcionário a conferir o e-mail e a caixa de spam.'
      )
    })
  }

  return (
    <main className="categorias-page produtos-page funcionarios-page">
      <header className="categorias-header">
        <div className="categorias-heading">
          <Link
            to="/administracao"
            className="categorias-voltar"
            aria-label="Voltar"
          >
            <ArrowLeft size={22} />
          </Link>

          <div>
            <h1>Funcionários</h1>

            <p>
              Gerencie os funcionários e seus acessos
            </p>
          </div>
        </div>

        <button
          className="categorias-primary"
          onClick={novoFuncionario}
          disabled={
            salvando ||
            carregando ||
            Boolean(erroLeitura)
          }
        >
          <Plus size={20} />
          Novo funcionário
        </button>
      </header>

      <section className="categorias-resumo">
        <div className="categorias-stat">
          <span>Total de funcionários</span>
          <strong>{funcionarios.length}</strong>
        </div>

        <div className="categorias-stat">
          <span>Ativos</span>

          <strong className="categorias-verde">
            {ativos}
          </strong>
        </div>

        <div className="categorias-stat">
          <span>Inativos</span>

          <strong className="categorias-inativo">
            {inativos}
          </strong>
        </div>
      </section>

      <div className="funcionarios-filtros">
        <div className="categorias-search">
          <Search size={20} />

          <input
            type="search"
            placeholder="Pesquisar por nome ou e-mail..."
            aria-label="Pesquisar funcionário"
            value={pesquisa}
            onChange={(event) =>
              setPesquisa(event.target.value)
            }
          />
        </div>

        <select
          aria-label="Filtrar perfil"
          value={filtroPerfil}
          onChange={(event) =>
            setFiltroPerfil(event.target.value)
          }
        >
          <option value="">Todos os perfis</option>

          {Object.entries(nomesPerfis).map(
            ([id, nome]) => (
              <option key={id} value={id}>
                {nome}
              </option>
            )
          )}
        </select>

        <select
          aria-label="Filtrar situação"
          value={filtroStatus}
          onChange={(event) =>
            setFiltroStatus(event.target.value)
          }
        >
          <option value="">Todas as situações</option>
          <option value="ativo">Ativos</option>
          <option value="inativo">Inativos</option>
        </select>
      </div>

      {(erro || erroLeitura) && (
        <div className="categorias-erro" role="alert">
          {[erro, erroLeitura].filter(Boolean).join(' ')}
        </div>
      )}

      {mensagem && (
        <div
          className="funcionarios-mensagem"
          role="status"
        >
          {mensagem}
        </div>
      )}

      {formAberto && (
        <section className="categorias-form-container">
          <div className="categorias-form-header">
            <h2>
              {editando
                ? 'Editar funcionário'
                : 'Novo funcionário'}
            </h2>

            <button
              className="categorias-icon-button"
              onClick={fecharFormulario}
              disabled={salvando}
              aria-label="Fechar formulário"
            >
              <X size={20} />
            </button>
          </div>

          <form
            className="categorias-form"
            onSubmit={salvarFuncionario}
          >
            <div className="produtos-campo">
              <label htmlFor="funcionario-nome">
                Nome completo
              </label>

              <input
                id="funcionario-nome"
                placeholder="Nome do funcionário"
                value={form.nome}
                maxLength={120}
                onChange={(event) =>
                  alterarCampo('nome', event.target.value)
                }
                disabled={salvando}
                required
              />
            </div>

            <div className="produtos-campo">
              <label htmlFor="funcionario-email">
                E-mail de acesso
              </label>

              <input
                id="funcionario-email"
                type="email"
                placeholder="funcionario@email.com"
                value={form.email}
                maxLength={254}
                autoComplete="off"
                onChange={(event) =>
                  alterarCampo('email', event.target.value)
                }
                readOnly={Boolean(editando)}
                disabled={salvando}
                required
              />

              {editando && (
                <small className="funcionarios-aviso">
                  O e-mail de acesso não pode ser
                  alterado nesta tela.
                </small>
              )}
            </div>

            <div className="produtos-campo">
              <label htmlFor="funcionario-perfil">
                Perfil de acesso
              </label>

              <select
                id="funcionario-perfil"
                value={form.perfil}
                onChange={(event) =>
                  alterarCampo('perfil', event.target.value)
                }
                disabled={
                  salvando || editando === usuario.uid
                }
              >
                {Object.entries(nomesPerfis).map(
                  ([id, nome]) => (
                    <option key={id} value={id}>
                      {nome}
                    </option>
                  )
                )}
              </select>

              <small className="funcionarios-aviso">
                {form.perfil === 'administrador'
                  ? 'Acesso administrativo e operacional completo.'
                  : form.perfil === 'atendente'
                    ? 'Acesso ao PDV, mesas, pedidos, clientes e caixa.'
                    : 'Acesso exclusivo às entregas atribuídas.'}
              </small>
            </div>

            {!editando && (
              <>
                <div className="produtos-campo">
                  <label htmlFor="funcionario-senha">
                    Senha inicial
                  </label>

                  <div className="funcionarios-senha">
                    <input
                      id="funcionario-senha"
                      type={
                        mostrarSenha ? 'text' : 'password'
                      }
                      placeholder="Mínimo de 8 caracteres"
                      value={form.senha}
                      minLength={8}
                      maxLength={128}
                      autoComplete="new-password"
                      onChange={(event) =>
                        alterarCampo(
                          'senha',
                          event.target.value
                        )
                      }
                      disabled={salvando}
                      required
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setMostrarSenha(!mostrarSenha)
                      }
                      aria-label={
                        mostrarSenha
                          ? 'Ocultar senha'
                          : 'Mostrar senha'
                      }
                    >
                      {mostrarSenha
                        ? <EyeOff size={20} />
                        : <Eye size={20} />}
                    </button>
                  </div>
                </div>

                <div className="produtos-campo">
                  <label htmlFor="funcionario-confirmacao">
                    Confirmar senha
                  </label>

                  <input
                    id="funcionario-confirmacao"
                    type={
                      mostrarSenha ? 'text' : 'password'
                    }
                    placeholder="Repita a senha"
                    value={form.confirmarSenha}
                    maxLength={128}
                    autoComplete="new-password"
                    onChange={(event) =>
                      alterarCampo(
                        'confirmarSenha',
                        event.target.value
                      )
                    }
                    disabled={salvando}
                    required
                  />
                </div>
              </>
            )}

            {erro && (
              <div
                className="categorias-erro"
                role="alert"
              >
                {erro}
              </div>
            )}

            <div className="categorias-form-actions">
              <button
                type="button"
                className="categorias-secondary"
                onClick={fecharFormulario}
                disabled={salvando}
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="categorias-primary"
                disabled={salvando}
              >
                <Save size={18} />

                {salvando
                  ? 'Salvando...'
                  : 'Salvar funcionário'}
              </button>
            </div>
          </form>
        </section>
      )}

      <section className="categorias-lista funcionarios-lista">
        {carregando ? (
          <div className="categorias-empty">
            <Users size={36} />
            <h3>Carregando funcionários...</h3>
          </div>
        ) : erroLeitura ? (
          <div className="categorias-empty">
            <Users size={36} />
            <h3>Funcionários indisponíveis</h3>
            <button type="button" className="categorias-primary" onClick={() => {
              setCarregando(true)
              setTentativa(valor => valor + 1)
            }}>Confirmar identidade</button>
          </div>
        ) : funcionariosFiltrados.length === 0 ? (
          <div className="categorias-empty">
            <Users size={36} />
            <h3>Nenhum funcionário encontrado</h3>
            <p>Confira os filtros ou cadastre um funcionário.</p>
          </div>
        ) : (
          funcionariosFiltrados.map((funcionario) => {
            const propriaConta =
              funcionario.id === usuario.uid

            return (
              <article
                className="categorias-item produtos-item funcionarios-item"
                key={funcionario.id}
              >
                <div className="categorias-item-icon">
                  <UserRound size={22} />
                </div>

                <div className="categorias-item-info funcionarios-info">
                  <h3>
                    {funcionario.nome}
                    {propriaConta && (
                      <small className="funcionarios-voce">
                        Você
                      </small>
                    )}
                  </h3>

                  <span>{funcionario.email}</span>

                  <span>
                    {nomesPerfis[funcionario.perfil] ||
                      funcionario.perfil}
                  </span>

                  {funcionario.perfil === 'entregador' && (
                    <span>
                      {Number.isInteger(funcionario.entregasPendentes)
                        ? 'Entregas pendentes: ' + funcionario.entregasPendentes
                        : 'Controle de entregas não inicializado'}
                    </span>
                  )}

                  <span className={
                    funcionario.ativo
                      ? 'categorias-verde'
                      : 'categorias-inativo'
                  }>
                    {funcionario.ativo
                      ? 'Acesso ativo'
                      : 'Acesso desativado'}
                  </span>
                </div>

                <div className="produtos-item-actions">
                  <button
                    className="categorias-icon-button"
                    onClick={() =>
                      redefinirSenha(funcionario)
                    }
                    disabled={salvando}
                    title="Redefinir senha"
                    aria-label="Redefinir senha"
                  >
                    <KeyRound size={19} />
                  </button>

                  <button
                    className="categorias-icon-button"
                    onClick={() =>
                      abrirEdicao(funcionario)
                    }
                    disabled={salvando}
                    title="Editar funcionário"
                    aria-label="Editar funcionário"
                  >
                    <Pencil size={19} />
                  </button>

                  <button
                    type="button"
                    className="categorias-icon-button"
                    onClick={() => excluir(funcionario)}
                    disabled={
                      salvando ||
                      propriaConta ||
                      funcionario.ativo !== false
                    }
                    style={{
                      color: 'var(--color-error, #dc2626)'
                    }}
                    title={
                      propriaConta
                        ? 'Você não pode excluir sua conta'
                        : funcionario.ativo
                          ? 'Desative antes de excluir'
                          : 'Excluir funcionário'
                    }
                    aria-label="Excluir funcionário"
                  >
                    <Trash2 size={19} />
                  </button>

                  <button
                    className={`categorias-toggle ${
                      funcionario.ativo ? 'ativo' : ''
                    }`}
                    onClick={() =>
                      alterarStatus(funcionario)
                    }
                    disabled={
                      salvando || propriaConta
                    }
                    aria-label="Alterar situação do funcionário"
                    aria-pressed={funcionario.ativo}
                    title={
                      propriaConta
                        ? 'Sua própria conta'
                        : 'Alterar situação'
                    }
                  >
                    {funcionario.ativo
                      ? <ToggleRight size={32} />
                      : <ToggleLeft size={32} />}
                  </button>
                </div>
              </article>
            )
          })
        )}
      </section>
    </main>
  )
}

export default Funcionarios
