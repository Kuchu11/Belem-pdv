import ImprimirComprovante from '../components/ImprimirComprovante'
import { consultarComprovanteCaixa } from '../services/consultaComprovantes'
import { useEffect, useRef, useState } from 'react'
import {
  Wallet,
  PlusCircle,
  MinusCircle,
  LockKeyhole,
  RefreshCw,
  CheckCircle2,
  Bike,
  History,
  AlertCircle
} from 'lucide-react'
import {
  converterValor,
  observarCaixa,
  observarMovimentos,
  abrirCaixa,
  registrarMovimentoCaixa,
  fecharCaixa,
  consultarRecebimentosCaixa,
  consultarFechamentos
} from '../services/caixa'
import { dataHoje } from '../services/financeiro'
import formatCurrency from '../utils/formatCurrency'
import './Caixa.css'

const nomesTipos = {
  suprimento: 'Suprimento',
  sangria: 'Sangria',
  venda_pedido: 'Venda PDV',
  venda_comanda: 'Venda mesa',
  repasse_entregador: 'Repasse de entregador',
  estorno_pedido: 'Estorno em dinheiro'
}

const tiposSaida = ['sangria', 'estorno_pedido']

function formatarData(valor) {
  const data = valor?.toDate?.()

  return data
    ? data.toLocaleString('pt-BR', {
        timeZone: 'America/Fortaleza'
      })
    : 'Aguardando confirmação'
}

function Mensagem({ erro, sucesso }) {
  return (
    <>
      {erro && (
        <div className="caixa-erro" role="alert">
          <AlertCircle size={19} />
          {erro}
        </div>
      )}

      {sucesso && (
        <div className="caixa-sucesso" role="status">
          <CheckCircle2 size={19} />
          {sucesso}
        </div>
      )}
    </>
  )
}

function Indicador({ titulo, valor }) {
  return (
    <article className="caixa-indicador">
      <span>{titulo}</span>
      <strong>{formatCurrency(valor)}</strong>
    </article>
  )
}

function AberturaCaixa({ bloqueado }) {
  const processandoRef = useRef(false)
  const [valor, setValor] = useState('0,00')
  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')

  async function abrir(event) {
    event.preventDefault()

    if (processandoRef.current || bloqueado) return

    processandoRef.current = true
    setOcupado(true)
    setErro('')

    try {
      await abrirCaixa(valor)
    } catch (error) {
      setErro(error.code
        ? 'Não foi possível abrir o caixa.'
        : error.message)
    } finally {
      processandoRef.current = false
      setOcupado(false)
    }
  }

  return (
    <section className="caixa-painel">
      <h2><LockKeyhole size={23} /> Caixa fechado</h2>

      <p className="caixa-nota">
        Informe o dinheiro disponível na gaveta
        antes de iniciar o expediente.
      </p>

      <form className="caixa-form" aria-busy={ocupado} onSubmit={abrir}>
        <label>
          Saldo inicial

          <input
            value={valor}
            inputMode="decimal"
            onChange={(event) => setValor(event.target.value)}
            disabled={ocupado || bloqueado}
            required
          />
        </label>

        <Mensagem erro={erro} />

        <button
          className="caixa-botao"
          disabled={ocupado || bloqueado}
        >
          {ocupado ? 'Abrindo...' : 'Abrir caixa'}
        </button>
      </form>
    </section>
  )
}

function CaixaAberto({ caixa, bloqueado, onFechado }) {
  const processandoRef = useRef(false)

  const [movimentos, setMovimentos] = useState([])
  const [movimentosOk, setMovimentosOk] = useState(false)
  const [erroMovimentos, setErroMovimentos] = useState('')

  const [ocupado, setOcupado] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')

  const [tipoManual, setTipoManual] = useState('suprimento')
  const [valorManual, setValorManual] = useState('')
  const [descricaoManual, setDescricaoManual] = useState('')

  const [dataInicial, setDataInicial] = useState(dataHoje)
  const [dataFinal, setDataFinal] = useState(dataHoje)
  const [pendentes, setPendentes] = useState([])
  const [consultado, setConsultado] = useState(false)

  const [valorContado, setValorContado] = useState('')
  const [motivo, setMotivo] = useState('')
  const [conferido, setConferido] = useState(false)

  useEffect(() => observarMovimentos(
    caixa.sessaoId,
    (dados, sincronizado) => {
      setMovimentos(dados)
      setMovimentosOk(sincronizado)
      setErroMovimentos('')
    },
    () => {
      setMovimentos([])
      setMovimentosOk(false)
      setErroMovimentos('Não foi possível consultar os movimentos.')
    }
  ), [caixa.sessaoId])

  const desabilitado = ocupado || bloqueado || !movimentosOk

  const totais = Object.fromEntries(
    Object.keys(nomesTipos).map((tipo) => [tipo, 0])
  )

  for (const movimento of movimentos) {
    totais[movimento.tipo] += movimento.valorCentavos
  }

  const vendas =
    totais.venda_pedido + totais.venda_comanda

  const saldoMovimentos =
    caixa.saldoInicialCentavos +
    vendas +
    totais.repasse_entregador +
    totais.suprimento -
    totais.sangria -
    totais.estorno_pedido

  const saldoConferido =
    movimentosOk &&
    saldoMovimentos === caixa.saldoEsperadoCentavos

  const inicioSessao =
    caixa.abertoEm?.toMillis?.() ?? Infinity

  const vendasEmLote = pendentes.filter((item) =>
    ['venda_pedido', 'venda_comanda'].includes(item.tipo) &&
    !item.estornado &&
    item.dataMs >= inicioSessao
  )

  let diferenca 

  try {
    diferenca =
      converterValor(valorContado) -
      caixa.saldoEsperadoCentavos
  } catch {
    diferenca = null
  }

  async function executar(operacao) {
    if (processandoRef.current || desabilitado) return

    processandoRef.current = true
    setOcupado(true)
    setErro('')
    setSucesso('')

    try {
      await operacao()
    } catch (error) {
      console.error(error)

      setErro(error.code
        ? 'Não foi possível realizar a operação. Confira a conexão e atualize os dados.'
        : error.message)
    } finally {
      processandoRef.current = false
      setOcupado(false)
    }
  }

  function registrarManual(event) {
    event.preventDefault()

    executar(async () => {
      const valor = converterValor(valorManual)

      if (valor <= 0) {
        throw new Error('Informe um valor maior que zero.')
      }

      if (!window.confirm(
        `Confirma ${nomesTipos[tipoManual]} de ${formatCurrency(valor)}?`
      )) return

      setConferido(false)

      await registrarMovimentoCaixa(caixa.sessaoId, {
        tipo: tipoManual,
        valor: valorManual,
        descricao: descricaoManual
      })

      setValorManual('')
      setDescricaoManual('')
      setSucesso('Movimentação registrada.')
    })
  }

  function buscarRecebimentos(event) {
    event.preventDefault()

    executar(async () => {
      setConsultado(false)
      setPendentes([])
      setConferido(false)

      const dados = await consultarRecebimentosCaixa(
        dataInicial,
        dataFinal
      )

      setPendentes(dados)
      setConsultado(true)
    })
  }

  function alterarData(setData, valor) {
    setData(valor)
    setConsultado(false)
    setPendentes([])
    setConferido(false)
  }

  async function registrarItem(item) {
    const registrado = await registrarMovimentoCaixa(
      caixa.sessaoId,
      item
    )

    setPendentes((anteriores) =>
      anteriores.filter((anterior) => anterior.id !== item.id)
    )

    return registrado
  }

  function confirmarItem(item) {
    executar(async () => {
      const mensagem = item.tipo === 'estorno_pedido'
        ? 'Confirma que este valor foi devolvido com dinheiro retirado desta gaveta?'
        : 'Confirma que este dinheiro entrou fisicamente nesta gaveta?'

      if (!window.confirm(
        `${mensagem} Valor: ${formatCurrency(item.valorCentavos)}.`
      )) return

      setConferido(false)

      const registrado = await registrarItem(item)

      setSucesso(registrado
        ? 'Movimentação confirmada.'
        : 'Esta movimentação já havia sido registrada.')
    })
  }

  function confirmarLote() {
    executar(async () => {
      const total = vendasEmLote.reduce(
        (soma, item) => soma + item.valorCentavos,
        0
      )

      if (!window.confirm(
        `Confirma que as ${vendasEmLote.length} vendas, no total de ${formatCurrency(total)}, foram recebidas nesta gaveta?`
      )) return

      setConferido(false)

      let quantidade = 0

      for (const item of vendasEmLote) {
        if (await registrarItem(item)) {
          quantidade += 1
        }
      }

      setSucesso(`${quantidade} venda(s) confirmada(s).`)
    })
  }

  function fechar(event) {
    event.preventDefault()

    executar(async () => {
      if (!conferido || !saldoConferido) {
        throw new Error('Confira todas as movimentações antes de fechar.')
      }

      const contado = converterValor(valorContado)

      if (!window.confirm(
        `Confirma o fechamento com ${formatCurrency(contado)} em dinheiro?`
      )) return

      await fecharCaixa(
        caixa.sessaoId,
        caixa.versao,
        valorContado,
        motivo
      )

      onFechado()
    })
  }

  return (
    <>
      <section className="caixa-saldo">
        <span>Saldo esperado na gaveta</span>

        <strong>
          {formatCurrency(caixa.saldoEsperadoCentavos)}
        </strong>

        <p>Aberto em {formatarData(caixa.abertoEm)}</p>
      </section>

      {movimentosOk && (
        <div className="caixa-indicadores">
          <Indicador
            titulo="Saldo inicial"
            valor={caixa.saldoInicialCentavos}
          />

          <Indicador titulo="Vendas em dinheiro" valor={vendas} />

          <Indicador
            titulo="Repasses"
            valor={totais.repasse_entregador}
          />

          <Indicador
            titulo="Suprimentos"
            valor={totais.suprimento}
          />

          <Indicador titulo="Sangrias" valor={totais.sangria} />

          <Indicador
            titulo="Estornos em dinheiro"
            valor={totais.estorno_pedido}
          />
        </div>
      )}

      <Mensagem erro={erro || erroMovimentos} sucesso={sucesso} />

      <section className="caixa-painel">
        <h2><PlusCircle size={22} /> Entradas e saídas</h2>

        <form className="caixa-form" aria-busy={ocupado} onSubmit={registrarManual}>
          <div className="caixa-campos">
            <label>
              Tipo de movimentação

              <select
                value={tipoManual}
                onChange={(event) => setTipoManual(event.target.value)}
                disabled={desabilitado}
              >
                <option value="suprimento">Suprimento</option>
                <option value="sangria">Sangria</option>
              </select>
            </label>

            <label>
              Valor

              <input
                value={valorManual}
                placeholder="0,00"
                inputMode="decimal"
                onChange={(event) => setValorManual(event.target.value)}
                disabled={desabilitado}
                required
              />
            </label>
          </div>

          <label>
            Motivo

            <input
              value={descricaoManual}
              placeholder="Ex.: Retirada de dinheiro para depósito"
              onChange={(event) => setDescricaoManual(event.target.value)}
              minLength={5}
              maxLength={200}
              disabled={desabilitado}
              required
            />
          </label>

          <button
            className="caixa-botao"
            disabled={desabilitado}
          >
            {tipoManual === 'suprimento'
              ? <PlusCircle size={19} />
              : <MinusCircle size={19} />}

            Registrar movimentação
          </button>
        </form>
      </section>

      <section className="caixa-painel">
        <h2><Bike size={23} /> Vendas, repasses e estornos</h2>

        <p className="caixa-nota">
          Consulte os pagamentos em dinheiro ainda não
          registrados no caixa. Confirme somente valores
          que entraram ou saíram fisicamente da gaveta.
        </p>

        <form className="caixa-form" aria-busy={ocupado} onSubmit={buscarRecebimentos}>
          <div className="caixa-campos">
            <label>
              Data inicial

              <input
                type="date"
                value={dataInicial}
                max={dataHoje()}
                onChange={(event) =>
                  alterarData(setDataInicial, event.target.value)
                }
                disabled={desabilitado}
                required
              />
            </label>

            <label>
              Data final

              <input
                type="date"
                value={dataFinal}
                min={dataInicial}
                max={dataHoje()}
                onChange={(event) =>
                  alterarData(setDataFinal, event.target.value)
                }
                disabled={desabilitado}
                required
              />
            </label>
          </div>

          <button
            className="caixa-botao secundario"
            disabled={desabilitado}
          >
            <RefreshCw size={19} />
            Consultar pendências
          </button>
        </form>

        {vendasEmLote.length > 0 && (
          <button
            type="button"
            className="caixa-botao verde"
            onClick={confirmarLote}
            disabled={desabilitado}
          >
            Confirmar {vendasEmLote.length} vendas desta sessão
          </button>
        )}

        {consultado && pendentes.length === 0 && (
          <p className="caixa-nota">
            Nenhuma movimentação pendente no período consultado.
          </p>
        )}

        {pendentes.map((item) => (
          <article className="caixa-registro" key={item.id}>
            <div>
              <strong>{item.descricao}</strong>

              <span>
                {nomesTipos[item.tipo]} — {
                  new Date(item.dataMs).toLocaleString('pt-BR', {
                    timeZone: 'America/Fortaleza'
                  })
                }
              </span>

              {item.estornado && item.tipo !== 'estorno_pedido' && (
                <p className="caixa-aviso">
                  Pedido estornado. Registre somente se o
                  dinheiro realmente entrou na gaveta.
                </p>
              )}
            </div>

            <strong>{formatCurrency(item.valorCentavos)}</strong>

            <button
              type="button"
              className="caixa-botao secundario"
              onClick={() => confirmarItem(item)}
              disabled={desabilitado}
            >
              {item.tipo === 'repasse_entregador'
                ? 'Confirmar repasse'
                : item.tipo === 'estorno_pedido'
                  ? 'Confirmar saída'
                  : 'Confirmar entrada'}
            </button>
          </article>
        ))}
      </section>

      <section className="caixa-painel">
        <h2><History size={22} /> Movimentações do caixa</h2>

        {!movimentosOk ? (
          <p className="caixa-nota">
            Aguardando sincronização...
          </p>
        ) : movimentos.length === 0 ? (
          <p className="caixa-nota">
            Nenhuma movimentação registrada.
          </p>
        ) : (
          movimentos.map((item) => (
            <article className="caixa-registro" key={item.id}>
              <div>
                <strong>{nomesTipos[item.tipo]}</strong>
                <span>{item.descricao}</span>
                <span>{formatarData(item.criadoEm)}</span>
                <span>Responsável: {item.criadoPor}</span>
              </div>

              <strong className={
                tiposSaida.includes(item.tipo)
                  ? 'caixa-negativo'
                  : 'caixa-positivo'
              }>
                {tiposSaida.includes(item.tipo) ? '− ' : '+ '}
                {formatCurrency(item.valorCentavos)}
              </strong>
            </article>
          ))
        )}
      </section>

      <section className="caixa-painel">
        <h2><LockKeyhole size={22} /> Fechamento do caixa</h2>

        <p className="caixa-nota">
          Confira as vendas, os repasses, as devoluções
          e as movimentações do expediente. Conte o
          dinheiro que realmente está na gaveta.
        </p>

        {pendentes.length > 0 && (
          <p className="caixa-aviso">
            Existem {pendentes.length} operações não confirmadas
            na última consulta.
          </p>
        )}

        {!saldoConferido && (
          <p className="caixa-aviso">
            Aguardando conferência dos movimentos com o saldo.
          </p>
        )}

        <form className="caixa-form" aria-busy={ocupado} onSubmit={fechar}>
          <label>
            Dinheiro contado

            <input
              value={valorContado}
              placeholder="0,00"
              inputMode="decimal"
              onChange={(event) => {
                setValorContado(event.target.value)
                setConferido(false)
              }}
              required
              disabled={desabilitado}
            />
          </label>

          {diferenca !== null && (
            <div className="caixa-diferenca">
              <span>
                {diferenca === 0
                  ? 'Caixa sem diferença'
                  : diferenca > 0
                    ? 'Sobra de caixa'
                    : 'Falta de caixa'}
              </span>

              <strong className={
                diferenca < 0
                  ? 'caixa-negativo'
                  : 'caixa-positivo'
              }>
                {formatCurrency(diferenca)}
              </strong>
            </div>
          )}

          {diferenca !== null && diferenca !== 0 && (
            <label>
              Justificativa da diferença

              <textarea
                rows={3}
                value={motivo}
                onChange={(event) => setMotivo(event.target.value)}
                minLength={5}
                maxLength={200}
                required
                disabled={desabilitado}
              />
            </label>
          )}

          <label className="caixa-checkbox">
            <input
              type="checkbox"
              checked={conferido}
              onChange={(event) => setConferido(event.target.checked)}
              disabled={desabilitado}
            />

            Conferi as movimentações, as pendências e o
            dinheiro disponível nesta gaveta.
          </label>

          <button
            className="caixa-botao"
            disabled={
              desabilitado ||
              !saldoConferido ||
              !conferido ||
              diferenca === null ||
              (diferenca !== 0 && motivo.trim().length < 5)
            }
          >
            <LockKeyhole size={19} />
            {ocupado ? 'Processando...' : 'Fechar caixa'}
          </button>
        </form>
      </section>
    </>
  )
}

function HistoricoCaixa() {
  const [registros, setRegistros] = useState([])
  const [carregando, setCarregando] = useState(false)
  const [consultado, setConsultado] = useState(false)
  const [erro, setErro] = useState('')

  async function consultar() {
    if (carregando) return

    setCarregando(true)
    setErro('')

    try {
      setRegistros(await consultarFechamentos())
      setConsultado(true)
    } catch (error) {
      console.error(error)
      setErro('Não foi possível consultar os fechamentos.')
    } finally {
      setCarregando(false)
    }
  }

  return (
    <section className="caixa-painel">
      <h2><History size={22} /> Histórico de fechamentos</h2>

      <button
        type="button"
        className="caixa-botao secundario"
        onClick={consultar}
        disabled={carregando}
      >
        <RefreshCw size={18} />
        {carregando ? 'Consultando...' : 'Consultar fechamentos'}
      </button>

      <Mensagem erro={erro} />

      {consultado && registros.length === 0 && (
        <p className="caixa-nota">Nenhum caixa fechado.</p>
      )}

      {registros.map((registro) => (
        <article className="caixa-fechamento" key={registro.id}>
          <h3>{formatarData(registro.fechadoEm)}</h3>

          <div>
            <span>Saldo inicial</span>
            <strong>{formatCurrency(registro.saldoInicialCentavos)}</strong>
          </div>

          <div>
            <span>Saldo esperado</span>
            <strong>{formatCurrency(registro.saldoEsperadoCentavos)}</strong>
          </div>

          <div>
            <span>Dinheiro contado</span>
            <strong>{formatCurrency(registro.saldoContadoCentavos)}</strong>
          </div>

          <div>
            <span>Diferença</span>
            <strong>{formatCurrency(registro.diferencaCentavos)}</strong>
          </div>

          {registro.motivoDiferenca && (
            <p>Justificativa: {registro.motivoDiferenca}</p>
          )}

          <p className="caixa-nota">
            Aberto por: {registro.abertoPor}
          </p>

          <p className="caixa-nota">
  Fechado por: {registro.fechadoPor}
</p>

<ImprimirComprovante
  titulo="Fechamento de caixa"
  rotulo="Imprimir fechamento"
  gerar={() =>
    consultarComprovanteCaixa(registro.id)
  }
/>
        </article>
      ))}

      <p className="caixa-nota">
        Exibindo até os 30 fechamentos mais recentes.
      </p>
    </section>
  )
}

function Caixa({ administrador = false }) {
  const [caixa, setCaixa] = useState(null)
  const [sincronizado, setSincronizado] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')
  const [tentativa, setTentativa] = useState(0)

  useEffect(() => observarCaixa(
    (dados, atualizado) => {
      if (atualizado) {
        setCaixa(dados)
      }

      setSincronizado(atualizado)
      setErro('')
    },
    () => {
      setErro('Não foi possível consultar o caixa.')
      setSincronizado(false)
    }
  ), [tentativa])

  const aberto = caixa?.status === 'aberto'

  return (
    <main className="caixa-page">
      <header className="caixa-heading">
        <div>
          <h1><Wallet size={28} /> Controle de caixa</h1>
          <p>Movimentações do dinheiro físico do restaurante.</p>
        </div>

        <span className={
          sincronizado && aberto
            ? 'caixa-positivo'
            : 'caixa-nota'
        }>
          {!sincronizado
            ? 'Aguardando sincronização'
            : aberto
              ? 'Caixa aberto'
              : 'Caixa fechado'}
        </span>
      </header>

      <Mensagem erro={erro} sucesso={sucesso} />

      {erro && (
        <button
          type="button"
          className="caixa-botao secundario"
          onClick={() => setTentativa((anterior) => anterior + 1)}
        >
          Tentar novamente
        </button>
      )}

      {aberto ? (
        <CaixaAberto
          key={caixa.sessaoId}
          caixa={caixa}
          bloqueado={!sincronizado}
          onFechado={() => setSucesso('Caixa fechado com sucesso.')}
        />
      ) : sincronizado ? (
        <AberturaCaixa bloqueado={!sincronizado} />
      ) : (
        <p className="caixa-nota">Consultando situação do caixa...</p>
      )}

      {administrador && <HistoricoCaixa />}
    </main>
  )
}

export default Caixa