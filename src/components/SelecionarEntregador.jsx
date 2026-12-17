import { useRef, useState } from 'react'
import {
  Bike,
  UserRound,
  CheckCircle2,
  RefreshCw,
  X
} from 'lucide-react'
import {
  consultarEntregadores,
  vincularEntregador
} from '../services/entregadores'
import './SelecionarEntregador.css'

function SelecionarEntregador({
  pedido,
  bloqueado = false
}) {
  const processandoRef = useRef(false)

  const [aberto, setAberto] = useState(false)
  const [entregadores, setEntregadores] = useState([])
  const [selecionado, setSelecionado] = useState('')
  const [responsavelAnterior, setResponsavelAnterior] =
    useState('')

  const [carregando, setCarregando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const ocupado = carregando || salvando
  const podeVincular = pedido.status === 'pronto'

  async function carregarEntregadores() {
    if (processandoRef.current || bloqueado) return

    processandoRef.current = true

    setCarregando(true)
    setErro('')
    setEntregadores([])
    setSelecionado('')

    try {
      const dados = await consultarEntregadores()

      setEntregadores(dados)

      if (
        dados.some(
          (entregador) =>
            entregador.id === pedido.entregadorId
        )
      ) {
        setSelecionado(pedido.entregadorId)
      }
    } catch (error) {
      console.error(error)

      setErro(
        'Não foi possível consultar os entregadores.'
      )
    } finally {
      processandoRef.current = false
      setCarregando(false)
    }
  }

  function abrirFormulario() {
    if (bloqueado || ocupado || !podeVincular) return

    setResponsavelAnterior(pedido.entregadorId || '')
    setAberto(true)
    carregarEntregadores()
  }

  function fecharFormulario() {
    if (processandoRef.current) return

    setAberto(false)
    setErro('')
  }

  async function confirmarVinculacao() {
    if (
      processandoRef.current ||
      bloqueado ||
      !podeVincular ||
      !selecionado ||
      selecionado === pedido.entregadorId
    ) return

    processandoRef.current = true

    setSalvando(true)
    setErro('')

    try {
      await vincularEntregador(
        pedido.id,
        selecionado,
        responsavelAnterior
      )

      setAberto(false)
    } catch (error) {
      setErro(
        error.code
          ? 'Não foi possível vincular o entregador. Confira se a conta continua ativa.'
          : error.message
      )
    } finally {
      processandoRef.current = false
      setSalvando(false)
    }
  }

  if (pedido.tipo !== 'entrega') return null

  if (!podeVincular && !pedido.entregadorId) {
    return null
  }

  return (
    <section className="selecionar-entregador" aria-busy={salvando}>
      <h3>
        <Bike size={20} />
        Responsável pela entrega
      </h3>

      {pedido.entregadorId ? (
        <div className="entregador-vinculado">
          <CheckCircle2 size={20} />

          <div>
            <strong>{pedido.entregadorNome}</strong>
            <span>Entregador vinculado</span>
          </div>
        </div>
      ) : (
        <p className="entregador-sem-responsavel">
          Nenhum entregador selecionado.
        </p>
      )}

      {podeVincular && !aberto && (
        <button
          type="button"
          className="entregador-selecionar-botao"
          onClick={abrirFormulario}
          disabled={bloqueado}
        >
          <UserRound size={18} />

          {pedido.entregadorId
            ? 'Trocar entregador'
            : 'Selecionar entregador'}
        </button>
      )}

      {aberto && podeVincular && (
        <fieldset
          className="entregador-formulario"
          disabled={ocupado || bloqueado}
        >
          <label>
            Entregadores disponíveis

            <select
              value={selecionado}
              onChange={(event) =>
                setSelecionado(event.target.value)
              }
            >
              <option value="">
                {carregando
                  ? 'Carregando...'
                  : 'Selecione um entregador'}
              </option>

              {entregadores.map((entregador) => (
                <option
                  key={entregador.id}
                  value={entregador.id}
                >
                  {entregador.nome}
                </option>
              ))}
            </select>
          </label>

          {!carregando &&
            !erro &&
            entregadores.length === 0 && (
              <p className="entregador-sem-responsavel">
                Nenhum entregador ativo encontrado.
              </p>
            )}

          <button
            type="button"
            className="entregador-selecionar-botao"
            onClick={carregarEntregadores}
          >
            <RefreshCw size={16} />
            Atualizar lista
          </button>

          {erro && (
            <p className="acoes-pedido-erro" role="alert">
              {erro}
            </p>
          )}

          <button
            type="button"
            className="entregador-confirmar-botao"
            onClick={confirmarVinculacao}
            disabled={
              ocupado ||
              !selecionado ||
              selecionado === pedido.entregadorId
            }
          >
            <CheckCircle2 size={18} />

            {salvando
              ? 'Vinculando...'
              : 'Confirmar entregador'}
          </button>

          <button
            type="button"
            className="entregador-selecionar-botao"
            data-voltar="" onClick={fecharFormulario}
          >
            <X size={18} />
            Voltar
          </button>
        </fieldset>
      )}
    </section>
  )
}

export default SelecionarEntregador