import {
  criarIdPedido,
  montarPagamento,
  registrarPedido
} from '../services/pedidos'
import { useEffect, useRef, useState } from 'react'
import {
  X,
  Utensils,
  ShoppingBag,
  Bike,
  Wallet,
  ArrowLeft,
  MapPin,
  Search,
  CheckCircle2,
  Plus,
  UserRound,
  Users,
  Save
} from 'lucide-react'
import {
  observarTaxasEntrega,
  identificarRegioes
} from '../services/taxasEntrega'
import {
  buscarCliente,
  normalizarTelefone,
  observarEnderecos,
  cadastrarCliente,
  cadastrarEndereco
} from '../services/clientes'
import { consultarCep } from '../services/cep'
import { normalizarLocalizacao } from '../services/localizacao'
import formatCurrency from '../utils/formatCurrency'
import PagamentoPedido from './PagamentoPedido'
import './FinalizacaoPedido.css'

const tiposPedido = [
  { id: 'local', nome: 'No local', icon: Utensils },
  { id: 'retirada', nome: 'Retirada', icon: ShoppingBag },
  { id: 'entrega', nome: 'Entrega', icon: Bike }
]

const tiposCliente = [
  {
    id: 'avulso',
    nome: 'Cliente avulso',
    descricao: 'Venda sem cadastro',
    icon: UserRound
  },
  {
    id: 'identificado',
    nome: 'Identificar cliente',
    descricao: 'Buscar ou cadastrar pelo telefone',
    icon: Users
  }
]

const enderecoInicial = {
  cep: '',
  rua: '',
  numero: '',
  bairro: '',
  complemento: '',
  referencia: '',
  localizacao: ''
}

const clienteInicial = {
  nome: '',
  telefone: '',
  ...enderecoInicial
}

function FinalizacaoPedido({
  carrinho,
  subtotal,
  onFechar,
  onConfirmado
}) {
  const dialogRef = useRef(null)
  const buscaRef = useRef(0)
  const salvandoRef = useRef(false)
const pedidoIdRef = useRef(null)

const [registrandoPedido, setRegistrandoPedido] = useState(false)
const [erroPedido, setErroPedido] = useState('')

  const [tipo, setTipo] = useState('local')
  const [tipoCliente, setTipoCliente] = useState('avulso')
  const [momentoPagamento, setMomentoPagamento] =
    useState('antecipado')

  const [taxas, setTaxas] = useState([])
  const [regiaoId, setRegiaoId] = useState('')
  const [carregandoTaxas, setCarregandoTaxas] = useState(true)
  const [erroTaxas, setErroTaxas] = useState('')

  const [cliente, setCliente] = useState(clienteInicial)
  const [clienteEncontrado, setClienteEncontrado] = useState(null)
  const [buscandoCliente, setBuscandoCliente] = useState(false)
  const [clienteNaoEncontrado, setClienteNaoEncontrado] =
    useState(false)
  const [erroCliente, setErroCliente] = useState('')

  const [enderecos, setEnderecos] = useState([])
  const [enderecoId, setEnderecoId] = useState('')
  const [carregandoEnderecos, setCarregandoEnderecos] =
    useState(false)
  const [erroEnderecos, setErroEnderecos] = useState('')

  const [salvarCliente, setSalvarCliente] = useState(false)
  const [salvarEndereco, setSalvarEndereco] = useState(false)
  const [apelidoEndereco, setApelidoEndereco] = useState('')
  const [salvando, setSalvando] = useState(false)
  const [valoresPagamento, setValoresPagamento] = useState({
    pix: '',
    dinheiro: '',
    credito: '',
    debito: '',
    dinheiroRecebido: ''
  })
  const [mensagem, setMensagem] = useState('')
  const [erroCadastro, setErroCadastro] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current

    dialog.showModal()

    return () => {
      dialog.close()
      buscaRef.current += 1
    }
  }, [])

  useEffect(() => {
    return observarTaxasEntrega(
      (dados) => {
        setTaxas(dados)
        setCarregandoTaxas(false)
        setErroTaxas('')
      },
      () => {
        setErroTaxas(
          'Não foi possível carregar as regiões de entrega.'
        )
        setCarregandoTaxas(false)
      }
    )
  }, [])

  const telefoneEncontrado = clienteEncontrado?.telefone

  useEffect(() => {
    if (!telefoneEncontrado) return

    let ativo = true

    const cancelar = observarEnderecos(
      telefoneEncontrado,
      (dados) => {
        if (!ativo) return

        setEnderecos(dados.filter(endereco => endereco.ativo !== false))
        setCarregandoEnderecos(false)
        setErroEnderecos('')
      },
      () => {
        if (!ativo) return

        setErroEnderecos(
          'Não foi possível carregar os endereços.'
        )
        setCarregandoEnderecos(false)
      }
    )

    return () => {
      ativo = false
      cancelar()
    }
  }, [telefoneEncontrado])

  const identificado = tipoCliente === 'identificado'

  const regioesAtivas = taxas.filter(
    (taxa) => taxa.ativo
  )

  const regioesIdentificadas = identificarRegioes(
    cliente.bairro,
    regioesAtivas
  )

  const regioesDisponiveis = regioesIdentificadas.length > 0
    ? regioesIdentificadas
    : regioesAtivas

  const regiaoSelecionada = regioesIdentificadas.length === 1
    ? regioesIdentificadas[0]
    : regioesDisponiveis.find(
        (taxa) => taxa.id === regiaoId
      )

  const taxaDisponivel =
    !carregandoTaxas &&
    !erroTaxas &&
    Boolean(regiaoSelecionada)

  const taxaEntrega =
    tipo === 'entrega' && taxaDisponivel
      ? regiaoSelecionada.taxaCentavos
      : 0

  const total = subtotal + taxaEntrega

  const totalItens = carrinho.reduce(
    (total, item) => total + item.quantidade,
    0
  )

  const podeSalvarEndereco =
    identificado &&
    Boolean(clienteEncontrado) &&
    tipo === 'entrega' &&
    !enderecoId &&
    !carregandoEnderecos &&
    !erroEnderecos

  function limparIdentificacao() {
    buscaRef.current += 1

    setClienteEncontrado(null)
    setClienteNaoEncontrado(false)
    setBuscandoCliente(false)
    setEnderecos([])
    setEnderecoId('')
    setRegiaoId('')
    setCarregandoEnderecos(false)
    setErroCliente('')
    setErroEnderecos('')
    setSalvarCliente(false)
    setSalvarEndereco(false)
    setApelidoEndereco('')
    setMensagem('')
    setErroCadastro('')
  }

  function selecionarTipoCliente(novoTipo) {
    if (
      novoTipo === tipoCliente ||
      salvandoRef.current
    ) return

    limparIdentificacao()
    setCliente(clienteInicial)
    setTipoCliente(novoTipo)
  }

  function alterarCliente(campo, valor) {
    if (salvandoRef.current) return

    setErroCadastro('')
    setMensagem('')

    if (campo === 'telefone' && identificado) {
      limparIdentificacao()

      setCliente({
        ...clienteInicial,
        telefone: valor
      })

      return
    }

    if (Object.hasOwn(enderecoInicial, campo)) {
      setEnderecoId('')

      if (['bairro', 'cep', 'rua'].includes(campo)) {
        setRegiaoId('')
        setErroPedido('')
      }
    }

    setCliente((anterior) => ({
      ...anterior,
      [campo]: valor,
      ...(['rua', 'numero', 'bairro', 'cep', 'complemento'].includes(campo)
        ? { localizacao: '' }
        : {})
    }))
  }

  async function pesquisarCliente() {
    if (
      buscandoCliente ||
      !identificado ||
      salvandoRef.current
    ) return

    limparIdentificacao()

    const buscaAtual = ++buscaRef.current

    setCliente((anterior) => ({
      ...clienteInicial,
      telefone: anterior.telefone
    }))

    setBuscandoCliente(true)

    try {
      const telefone = normalizarTelefone(cliente.telefone)

      const dados = await buscarCliente(telefone)

      if (buscaAtual !== buscaRef.current) return

      if (dados?.ativo === false) {
        setErroCliente('Cliente inativo. Solicite a reativação ao administrador.')
        return
      }

      if (!dados) {
        setClienteNaoEncontrado(true)

        setCliente((anterior) => ({
          ...anterior,
          telefone
        }))

        return
      }

      setCarregandoEnderecos(true)
      setClienteEncontrado(dados)

      setCliente({
        ...clienteInicial,
        nome: dados.nome,
        telefone: dados.telefone
      })
    } catch (error) {
      if (buscaAtual !== buscaRef.current) return

      setErroCliente(
        error.code
          ? 'Não foi possível pesquisar o cliente.'
          : error.message
      )
    } finally {
      if (buscaAtual === buscaRef.current) {
        setBuscandoCliente(false)
      }
    }
  }

  async function salvarNovoCliente() {
    if (
      !identificado ||
      !clienteNaoEncontrado ||
      !salvarCliente ||
      salvandoRef.current
    ) return

    setErroCadastro('')
    setMensagem('')

    if (!cliente.nome.trim()) {
      setErroCadastro('Informe o nome do cliente.')
      return
    }

    salvandoRef.current = true
    setSalvando(true)

    try {
      const telefone = normalizarTelefone(cliente.telefone)

      const novoCliente = await cadastrarCliente(
        telefone,
        cliente.nome
      )

      setClienteEncontrado(novoCliente)
      setClienteNaoEncontrado(false)
      setCarregandoEnderecos(true)
      setSalvarCliente(false)

      setCliente((anterior) => ({
        ...anterior,
        nome: novoCliente.nome,
        telefone: novoCliente.telefone
      }))

      setMensagem('Cliente cadastrado com sucesso.')
    } catch (error) {
      setErroCadastro(
        error.code
          ? 'Não foi possível cadastrar o cliente.'
          : error.message
      )
    } finally {
      salvandoRef.current = false
      setSalvando(false)
    }
  }

  async function salvarNovoEndereco() {
    if (
      !podeSalvarEndereco ||
      !salvarEndereco ||
      salvandoRef.current
    ) return

    setErroCadastro('')
    setMensagem('')

    if (!apelidoEndereco.trim()) {
      setErroCadastro(
        'Informe uma identificação para o endereço.'
      )
      return
    }

    if (
      !cliente.rua.trim() ||
      !cliente.numero.trim() ||
      !cliente.bairro.trim()
    ) {
      setErroCadastro(
        'Preencha a rua, o número e o bairro.'
      )
      return
    }

    if (!taxaDisponivel) {
      setErroCadastro(
        'Selecione uma região de entrega disponível.'
      )
      return
    }

    salvandoRef.current = true
    setSalvando(true)

    try {
      const referencia = await cadastrarEndereco(
        clienteEncontrado.telefone,
        {
          apelido: apelidoEndereco,
          cep: cliente.cep,
          rua: cliente.rua,
          numero: cliente.numero,
          bairro: cliente.bairro,
          complemento: cliente.complemento,
          referencia: cliente.referencia,
          localizacao: cliente.localizacao,
          regiaoId: regiaoSelecionada.id
        }
      )

      setEnderecoId(referencia.id)
      setSalvarEndereco(false)
      setApelidoEndereco('')
      setMensagem('Endereço cadastrado com sucesso.')
    } catch (error) {
      setErroCadastro(
        error.code
          ? 'Não foi possível salvar o endereço.'
          : error.message
      )
    } finally {
      salvandoRef.current = false
      setSalvando(false)
    }
  }

  function selecionarEndereco(endereco) {
    if (salvandoRef.current) return

    setEnderecoId(endereco.id)
    setRegiaoId(endereco.regiaoId || '')
    setSalvarEndereco(false)
    setApelidoEndereco('')
    setErroCadastro('')
    setMensagem('')

    setCliente((anterior) => ({
      ...anterior,
      cep: endereco.cep || '',
      rua: endereco.rua || '',
      numero: endereco.numero || '',
      bairro: endereco.bairro || '',
      complemento: endereco.complemento || '',
      referencia: endereco.referencia || '',
      localizacao: endereco.localizacao || ''
    }))
  }

  function informarOutroEndereco() {
    if (salvandoRef.current) return

    setEnderecoId('')
    setRegiaoId('')
    setSalvarEndereco(false)
    setApelidoEndereco('')
    setErroCadastro('')
    setMensagem('')

    setCliente((anterior) => ({
      ...anterior,
      ...enderecoInicial
    }))
  }

  function selecionarTipo(novoTipo) {
    if (salvandoRef.current) return

    setTipo(novoTipo)
    setSalvarEndereco(false)
    setApelidoEndereco('')
    setErroCadastro('')

  }

  async function buscarCep() {
    if (
      salvandoRef.current ||
      buscandoCliente ||
      tipo !== 'entrega'
    ) return

    setErroCadastro('')
    setMensagem('')

    salvandoRef.current = true
    setSalvando(true)

    try {
      const endereco = await consultarCep(cliente.cep)

      setCliente((anterior) => ({
        ...anterior,
        cep: endereco.cep,
        rua: endereco.rua || '',
        bairro: endereco.bairro || '',
        localizacao: ''
      }))

      setEnderecoId('')
      setRegiaoId('')

      const localidade = [
        endereco.cidade,
        endereco.estado
      ].filter(Boolean).join(' - ')

      setMensagem(
        !endereco.rua || !endereco.bairro
          ? `CEP localizado em ${localidade}. Complete o endereco e confira a regiao de entrega.`
          : `Endereco localizado em ${localidade}. Confira os dados e a regiao de entrega.`
      )
    } catch (error) {
      setErroCadastro(error.message)
    } finally {
      salvandoRef.current = false
      setSalvando(false)
    }
  }

  async function confirmarPedido() {
  if (
    salvandoRef.current ||
    registrandoPedido ||
    buscandoCliente ||
    carrinho.length === 0
  ) return

  setErroPedido('')

  if (tipo === 'entrega' && enderecoId && !enderecos.some(item => item.id === enderecoId)) {
    setErroPedido('Endereço indisponível. Selecione outro endereço.')
    return
  }

  if (tipo === 'entrega' && !taxaDisponivel) {
    setErroPedido('Selecione uma região de entrega válida.')
    return
  }

  if (identificado && !cliente.nome.trim()) {
    setErroPedido('Informe o nome do cliente.')
    return
  }

  if (
    identificado &&
    !clienteEncontrado &&
    !clienteNaoEncontrado
  ) {
    setErroPedido('Pesquise o telefone do cliente primeiro.')
    return
  }

  if (tipo === 'entrega') {
    if (
      !cliente.nome.trim() ||
      !cliente.rua.trim() ||
      !cliente.numero.trim() ||
      !cliente.bairro.trim()
    ) {
      setErroPedido('Preencha os dados completos da entrega.')
      return
    }
  }

  let telefone = ''

  try {
    if (identificado || tipo === 'entrega') {
      telefone = normalizarTelefone(cliente.telefone)
    }

    if (tipo === 'entrega') {
      normalizarLocalizacao(cliente.localizacao)
    }

    montarPagamento(
      valoresPagamento,
      total,
      momentoPagamento
    )
  } catch (error) {
    setErroPedido(error.message)
    return
  }

  if (
    tipo === 'entrega' &&
    regioesIdentificadas.length === 0
  ) {
    const conferirRegiao = window.confirm(
      `O bairro ${cliente.bairro} não está associado automaticamente à região ${regiaoSelecionada.nome}. Confirma que esta região e sua taxa estão corretas?`
    )

    if (!conferirRegiao) return
  }

  const confirmar = window.confirm(
    momentoPagamento === 'antecipado'
      ? `Confirma o recebimento de ${formatCurrency(total)} e o registro do pedido?`
      : `Confirma o pedido de ${formatCurrency(total)} com pagamento no recebimento?`
  )

  if (!confirmar) return

  salvandoRef.current = true
  setSalvando(true)
  setRegistrandoPedido(true)

  try {
    if (!pedidoIdRef.current) {
      pedidoIdRef.current = criarIdPedido()
    }

    const pedidoId = await registrarPedido(
      pedidoIdRef.current,
      {
        tipo,
        carrinho,
        cliente: {
          ...cliente,
          nome:
            tipo === 'local' && !identificado
              ? 'Consumidor final'
              : cliente.nome,
          telefone
        },
        enderecoId: tipo === 'entrega' && identificado && enderecoId ? enderecoId : null,
        clienteId:
          identificado && clienteEncontrado
            ? clienteEncontrado.telefone
            : null,
        regiaoId:
          tipo === 'entrega'
            ? regiaoSelecionada.id
            : null,
        subtotalCentavos: subtotal,
        taxaEntregaCentavos: taxaEntrega,
        totalCentavos: total,
        momentoPagamento,
        valoresPagamento
      }
    )

    onConfirmado(pedidoId)
  } catch (error) {
    console.error(error)

    setErroPedido(
      error.code
        ? 'Não foi possível confirmar o pedido. Confira a conexão antes de tentar novamente.'
        : error.message
    )
  } finally {
    salvandoRef.current = false
    setSalvando(false)
    setRegistrandoPedido(false)
  }
}

function fecharFinalizacao() {
  if (salvandoRef.current || registrandoPedido) return

  onFechar()
}

  return (
    <dialog
      data-alterado={tipo !== 'local' || identificado || !!enderecoId}
      aria-busy={salvando || registrandoPedido}
      ref={dialogRef}
      className="pdv-modal finalizacao-modal"
      aria-labelledby="finalizacao-titulo"
      onCancel={(event) => {
        event.preventDefault()
        fecharFinalizacao()
      }}
    >
      <header className="pdv-modal-header">
        <div>
          <h2 id="finalizacao-titulo">
            Finalizar pedido
          </h2>

          <p>{totalItens} item(ns) no pedido</p>
        </div>

        <button
          className="pdv-icon-button"
          onClick={fecharFinalizacao}
          disabled={salvando}
          aria-label="Fechar finalização"
        >
          <X size={22} />
        </button>
      </header>

      <div className="pdv-modal-body finalizacao-body">
        <fieldset
          className="finalizacao-campos"
          disabled={salvando}
        >
          <section className="finalizacao-section">
            <h3>Tipo de pedido</h3>

            <div className="finalizacao-tipos">
              {tiposPedido.map(({ id, nome, icon: Icon }) => (
                <button
                  key={id}
                  className={`finalizacao-tipo ${
                    tipo === id ? 'selecionado' : ''
                  }`}
                  onClick={() => selecionarTipo(id)}
                  aria-pressed={tipo === id}
                >
                  <Icon size={26} />
                  <span>{nome}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="finalizacao-section">
            <h3>Identificação do cliente</h3>

            <div className="finalizacao-tipos-cliente">
              {tiposCliente.map(({
                id,
                nome,
                descricao,
                icon: Icon
              }) => (
                <button
                  key={id}
                  className={`finalizacao-tipo-cliente ${
                    tipoCliente === id ? 'selecionado' : ''
                  }`}
                  onClick={() => selecionarTipoCliente(id)}
                  aria-pressed={tipoCliente === id}
                >
                  <Icon size={24} />

                  <div>
                    <strong>{nome}</strong>
                    <span>{descricao}</span>
                  </div>

                  {tipoCliente === id && (
                    <CheckCircle2 size={20} />
                  )}
                </button>
              ))}
            </div>

            {!identificado && (
              <div className="finalizacao-cliente-avulso">
                <CheckCircle2 size={20} />

                <div>
                  <strong>Consumidor final</strong>

                  <span>
                    {tipo === 'local'
                      ? 'Nenhum cadastro necessário.'
                      : 'Os dados serão utilizados apenas neste pedido.'}
                  </span>
                </div>
              </div>
            )}

            {identificado && (
              <>
                <div className="finalizacao-busca-cliente">
                  <label className="finalizacao-campo">
                    Telefone com DDD

                    <input
                      type="tel"
                      placeholder="(85) 99999-9999"
                      maxLength={20}
                      value={cliente.telefone}
                      onChange={(event) =>
                        alterarCliente(
                          'telefone',
                          event.target.value
                        )
                      }
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          pesquisarCliente()
                        }
                      }}
                    />
                  </label>

                  <button
                    className="finalizacao-buscar"
                    onClick={pesquisarCliente}
                    disabled={
                      buscandoCliente ||
                      !cliente.telefone.trim()
                    }
                  >
                    <Search size={20} />

                    {buscandoCliente
                      ? 'Buscando...'
                      : 'Buscar'}
                  </button>
                </div>

                {erroCliente && (
                  <div className="pdv-erro" role="alert">
                    {erroCliente}
                  </div>
                )}

                {clienteEncontrado && (
                  <div
                    className="finalizacao-cliente-encontrado"
                    role="status"
                  >
                    <CheckCircle2 size={20} />

                    <div>
                      <strong>Cliente encontrado</strong>
                      <span>Dados recuperados do cadastro.</span>
                    </div>
                  </div>
                )}

                {clienteNaoEncontrado && (
                  <div
                    className="finalizacao-cliente-novo"
                    role="status"
                  >
                    <strong>Novo cliente</strong>

                    <span>
                      Telefone ainda não cadastrado.
                      Preencha os dados manualmente.
                    </span>
                  </div>
                )}
              </>
            )}

            {(identificado || tipo !== 'local') && (
              <label className="finalizacao-campo">
                {tipo === 'retirada' && !identificado
                  ? 'Nome para retirada (opcional)'
                  : 'Nome do cliente'}

                <input
                  type="text"
                  placeholder="Nome do cliente"
                  maxLength={120}
                  value={cliente.nome}
                  readOnly={Boolean(clienteEncontrado)}
                  disabled={buscandoCliente}
                  onChange={(event) =>
                    alterarCliente(
                      'nome',
                      event.target.value
                    )
                  }
                />
              </label>
            )}

            {!identificado && tipo === 'entrega' && (
              <label className="finalizacao-campo">
                Telefone para contato

                <input
                  type="tel"
                  placeholder="(85) 99999-9999"
                  maxLength={20}
                  value={cliente.telefone}
                  onChange={(event) =>
                    alterarCliente(
                      'telefone',
                      event.target.value
                    )
                  }
                />
              </label>
            )}

            {identificado && clienteNaoEncontrado && (
              <div className="finalizacao-cadastro-opcional">
                <label className="finalizacao-checkbox">
                  <input
                    type="checkbox"
                    checked={salvarCliente}
                    onChange={(event) => {
                      setSalvarCliente(event.target.checked)
                      setErroCadastro('')
                    }}
                  />

                  <div>
                    <strong>
                      Salvar cliente para futuros pedidos
                    </strong>

                    <span>
                      O cadastro não é obrigatório.
                    </span>
                  </div>
                </label>

                {salvarCliente && (
                  <button
                    className="pdv-primary"
                    onClick={salvarNovoCliente}
                    disabled={
                      salvando ||
                      !cliente.nome.trim()
                    }
                  >
                    <Save size={18} />

                    {salvando
                      ? 'Salvando...'
                      : 'Salvar cliente'}
                  </button>
                )}
              </div>
            )}
          </section>

          {tipo === 'entrega' && (
            <>
              {identificado && clienteEncontrado && (
                <section className="finalizacao-section">
                  <h3>
                    <MapPin size={20} />
                    Endereços cadastrados
                  </h3>

                  {carregandoEnderecos ? (
                    <p className="finalizacao-aviso">
                      Carregando endereços...
                    </p>
                  ) : erroEnderecos ? (
                    <div className="pdv-erro" role="alert">
                      {erroEnderecos}
                    </div>
                  ) : enderecos.length === 0 ? (
                    <p className="finalizacao-aviso">
                      Nenhum endereço cadastrado.
                      Informe o endereço abaixo.
                    </p>
                  ) : (
                    <div className="finalizacao-enderecos-lista">
                      {enderecos.map((endereco) => {
                        const selecionado =
                          enderecoId === endereco.id

                        const regiao = regioesAtivas.find(
                          (taxa) =>
                            taxa.id === endereco.regiaoId
                        )

                        return (
                          <button
                            key={endereco.id}
                            className={`finalizacao-endereco-card ${
                              selecionado ? 'selecionado' : ''
                            }`}
                            onClick={() =>
                              selecionarEndereco(endereco)
                            }
                            aria-pressed={selecionado}
                          >
                            <MapPin size={22} />

                            <div>
                              <strong>{endereco.apelido}</strong>

                              <span>
                                {endereco.rua}, {endereco.numero}
                              </span>

                              <span>{endereco.bairro}</span>

                              <span className={
                                regiao
                                  ? 'finalizacao-taxa-confirmada'
                                  : 'finalizacao-taxa'
                              }>
                                {regiao
                                  ? `${regiao.nome} — ${
                                      formatCurrency(
                                        regiao.taxaCentavos
                                      )
                                    }`
                                  : 'Selecione uma região ativa'}
                              </span>
                            </div>

                            {selecionado && (
                              <CheckCircle2 size={22} />
                            )}
                          </button>
                        )
                      })}
                    </div>
                  )}

                  <button
                    className="finalizacao-outro-endereco"
                    onClick={informarOutroEndereco}
                  >
                    <Plus size={18} />
                    Informar outro endereço
                  </button>
                </section>
              )}

              <section className="finalizacao-section">
                <h3>Endereço de entrega</h3>

                <div className="finalizacao-busca-cep">
                  <label className="finalizacao-campo">
                    CEP (opcional)

                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="00000-000"
                      maxLength={9}
                      value={cliente.cep}
                      onChange={(event) =>
                        alterarCliente('cep', event.target.value)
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
                    className="finalizacao-buscar"
                    onClick={buscarCep}
                    disabled={
                      salvando ||
                      buscandoCliente ||
                      !/^\d{5}-?\d{3}$/.test(cliente.cep.trim())
                    }
                  >
                    <Search size={20} />
                    Buscar CEP
                  </button>
                </div>

                <div className="finalizacao-endereco">
                  <label className="finalizacao-campo">
                    Rua

                    <input
                      type="text"
                      placeholder="Nome da rua"
                      maxLength={150}
                      value={cliente.rua}
                      onChange={(event) =>
                        alterarCliente(
                          'rua',
                          event.target.value
                        )
                      }
                    />
                  </label>

                  <label className="finalizacao-campo">
                    Número

                    <input
                      type="text"
                      placeholder="Nº"
                      maxLength={20}
                      value={cliente.numero}
                      onChange={(event) =>
                        alterarCliente(
                          'numero',
                          event.target.value
                        )
                      }
                    />
                  </label>
                </div>

                <label className="finalizacao-campo">
                  Bairro

                  <input
                    type="text"
                    placeholder="Informe o bairro"
                    maxLength={100}
                    value={cliente.bairro}
                    onChange={(event) =>
                      alterarCliente(
                        'bairro',
                        event.target.value
                      )
                    }
                  />
                </label>

                <label className="finalizacao-campo">
                  Complemento

                  <input
                    type="text"
                    placeholder="Casa, apartamento..."
                    maxLength={120}
                    value={cliente.complemento}
                    onChange={(event) =>
                      alterarCliente(
                        'complemento',
                        event.target.value
                      )
                    }
                  />
                </label>

                <label className="finalizacao-campo">
                  Ponto de referência

                  <input
                    type="text"
                    placeholder="Ex.: Próximo à praça"
                    maxLength={150}
                    value={cliente.referencia}
                    onChange={(event) =>
                      alterarCliente(
                        'referencia',
                        event.target.value
                      )
                    }
                  />
                </label>

                <label className="finalizacao-campo">
                  Localização compartilhada (opcional)

                  <input
                    type="text"
                    inputMode="url"
                    placeholder="Cole o link do Google Maps"
                    maxLength={2048}
                    value={cliente.localizacao}
                    onChange={(event) =>
                      alterarCliente(
                        'localizacao',
                        event.target.value
                      )
                    }
                  />
                </label>

                <p className="finalizacao-aviso">
                  Informe a localização somente quando o cliente
                  compartilhar um link do Google Maps.
                </p>

                </section>

              <section className="finalizacao-section">
                <h3>
                  <MapPin size={20} />
                  Região de entrega
                </h3>

                <label className="finalizacao-campo">
                  Selecione a região

                  <select
                    value={regiaoSelecionada?.id || ''}
                    onChange={(event) => {
                      setRegiaoId(event.target.value)
                      setEnderecoId('')
                      setErroCadastro('')
                      setMensagem('')
                    }}
                    disabled={
                      carregandoTaxas ||
                      Boolean(erroTaxas) ||
                      regioesAtivas.length === 0
                    }
                  >
                    <option value="">
                      {carregandoTaxas
                        ? 'Carregando regiões...'
                        : 'Selecione uma região'}
                    </option>

                    {regioesDisponiveis.map((regiao) => (
                      <option
                        key={regiao.id}
                        value={regiao.id}
                      >
                        {regiao.nome} — {
                          regiao.taxaCentavos === 0
                            ? 'Grátis'
                            : formatCurrency(regiao.taxaCentavos)
                        }
                      </option>
                    ))}
                  </select>
                </label>

                {cliente.bairro.trim() &&
                  !carregandoTaxas &&
                  !erroTaxas && (
                    <p className="finalizacao-aviso">
                      {regioesIdentificadas.length === 1
                        ? 'Região identificada automaticamente pelo bairro.'
                        : regioesIdentificadas.length > 1
                          ? 'Existe mais de uma região correspondente. Confira a região correta.'
                          : 'Bairro não associado a uma região. Confira manualmente a região e a taxa antes de confirmar.'}
                    </p>
                )}

                {erroTaxas && (
                  <div className="pdv-erro" role="alert">
                    {erroTaxas}
                  </div>
                )}

                {!carregandoTaxas &&
                  !erroTaxas &&
                  regioesAtivas.length === 0 && (
                    <div className="pdv-erro" role="alert">
                      Nenhuma região disponível para entrega.
                    </div>
                  )}

                {!carregandoTaxas &&
                  !erroTaxas &&
                  regiaoId &&
                  !regiaoSelecionada && (
                    <div className="pdv-erro" role="alert">
                      A região selecionada não está disponível.
                      Selecione outra região.
                    </div>
                  )}

                {taxaDisponivel && (
                  <div className="finalizacao-regiao-resumo">
                    <div>
                      <MapPin size={20} />

                      <div>
                        <strong>
                          {regiaoSelecionada.nome}
                        </strong>

                        <span>Entrega disponível</span>
                      </div>
                    </div>

                    <strong>
                      {taxaEntrega === 0
                        ? 'Grátis'
                        : formatCurrency(taxaEntrega)}
                    </strong>
                  </div>
                )}
              </section>

              <section className="finalizacao-section">
                {podeSalvarEndereco && (
                  <div className="finalizacao-cadastro-opcional">
                    <label className="finalizacao-checkbox">
                      <input
                        type="checkbox"
                        checked={salvarEndereco}
                        onChange={(event) => {
                          setSalvarEndereco(event.target.checked)
                          setErroCadastro('')
                        }}
                      />

                      <div>
                        <strong>
                          Salvar este endereço
                        </strong>

                        <span>
                          Disponibilizar para futuros pedidos.
                        </span>
                      </div>
                    </label>

                    {salvarEndereco && (
                      <>
                        <label className="finalizacao-campo">
                          Identificação do endereço

                          <input
                            type="text"
                            placeholder="Ex.: Casa ou Trabalho"
                            maxLength={40}
                            value={apelidoEndereco}
                            onChange={(event) =>
                              setApelidoEndereco(event.target.value)
                            }
                          />
                        </label>

                        <button
                          className="pdv-primary"
                          onClick={salvarNovoEndereco}
                          disabled={salvando}
                        >
                          <Save size={18} />

                          {salvando
                            ? 'Salvando...'
                            : 'Salvar endereço'}
                        </button>
                      </>
                    )}
                  </div>
                )}
              </section>
            </>
          )}

          {erroCadastro && (
            <div className="pdv-erro" role="alert">
              {erroCadastro}
            </div>
          )}

          {mensagem && (
            <div className="finalizacao-cliente-encontrado" role="status">
              <CheckCircle2 size={20} />
              <strong>{mensagem}</strong>
            </div>
          )}

          <section className="finalizacao-section">
            <h3>
              <Wallet size={20} />
              Pagamento
            </h3>

            <div className="finalizacao-pagamento-opcoes">
                <button
                  className={`pdv-opcao ${
                    momentoPagamento === 'antecipado'
                      ? 'selecionada'
                      : ''
                  }`}
                  onClick={() =>
                    setMomentoPagamento('antecipado')
                  }
                  aria-pressed={
                    momentoPagamento === 'antecipado'
                  }
                >
                  Pagamento antecipado
                </button>

                <button
                  className={`pdv-opcao ${
                    momentoPagamento === 'recebimento'
                      ? 'selecionada'
                      : ''
                  }`}
                  onClick={() =>
                    setMomentoPagamento('recebimento')
                  }
                  aria-pressed={
                    momentoPagamento === 'recebimento'
                  }
                >
                  {tipo === 'entrega'
                    ? 'Pagamento na entrega'
                    : tipo === 'retirada'
                      ? 'Pagamento na retirada'
                      : 'Pagamento no recebimento'}
                </button>
              </div>
          </section>

          <section className="finalizacao-section">
            <h3>
              {momentoPagamento === 'antecipado'
                ? 'Formas de pagamento'
                : 'Previsão de pagamento (opcional)'}
            </h3>

            <PagamentoPedido
              total={total}
              momentoPagamento={momentoPagamento}
              disponivel={tipo !== 'entrega' || taxaDisponivel}
              valores={valoresPagamento}
              onChange={setValoresPagamento}
            />
          </section>

          <section className="finalizacao-section">
            <h3>Resumo do pedido</h3>

            <div className="finalizacao-identificacao-resumo">
              <UserRound size={18} />

              <span>Cliente:</span>

              <strong>
                {tipo === 'local' && !identificado
                  ? 'Consumidor final'
                  : cliente.nome.trim() || 'Consumidor final'}
              </strong>
            </div>

            <div className="finalizacao-resumo">
              {carrinho.map((item) => (
                <article
                  key={item.chave}
                  className="finalizacao-item"
                >
                  <div className="finalizacao-item-header">
                    <strong>
                      {item.quantidade}× {item.nome}
                    </strong>

                    <strong>
                      {formatCurrency(
                        item.precoUnitarioCentavos *
                        item.quantidade
                      )}
                    </strong>
                  </div>

                  {item.opcoes.map((opcao) => (
                    <p
                      key={`${opcao.grupoId}-${opcao.opcaoId}`}
                    >
                      {opcao.grupoNome}: {opcao.nome}
                    </p>
                  ))}

                  {item.observacao && (
                    <p className="pdv-item-observacao">
                      Obs.: {item.observacao}
                    </p>
                  )}
                </article>
              ))}
            </div>
          </section>

          
        </fieldset>
      </div>

      <footer className="pdv-modal-footer">
        <div className="pdv-subtotal">
          <span>Subtotal dos produtos</span>

          <strong>
            {formatCurrency(subtotal)}
          </strong>
        </div>

        {tipo === 'entrega' && (
          <div className="pdv-subtotal">
            <span>Taxa de entrega</span>

            <strong className={
              taxaDisponivel
                ? 'finalizacao-taxa-confirmada'
                : 'finalizacao-taxa'
            }>
              {!taxaDisponivel
                ? 'A definir'
                : taxaEntrega === 0
                  ? 'Grátis'
                  : formatCurrency(taxaEntrega)}
            </strong>
          </div>
        )}

        <div className="pdv-total">
          <span>
            {tipo === 'entrega' && !taxaDisponivel
              ? 'Total parcial'
              : 'Total'}
          </span>

          <strong>
            {formatCurrency(total)}
          </strong>
        </div>

        {erroPedido && (
  <div className="pdv-erro" role="alert">
    {erroPedido}
  </div>
)}

<button
  type="button"
  className="pdv-primary"
  onClick={confirmarPedido}
  disabled={
    salvando ||
    registrandoPedido ||
    buscandoCliente ||
    carrinho.length === 0 ||
    (tipo === 'entrega' && !taxaDisponivel)
  }
>
  <CheckCircle2 size={20} />

  {registrandoPedido
    ? 'Registrando pedido...'
    : 'Confirmar pedido'}
</button>

        <button
          className="pdv-limpar"
          onClick={fecharFinalizacao}
          disabled={salvando}
        >
          <ArrowLeft size={18} />
          Voltar ao carrinho
        </button>
      </footer>
    </dialog>
  )
}

export default FinalizacaoPedido