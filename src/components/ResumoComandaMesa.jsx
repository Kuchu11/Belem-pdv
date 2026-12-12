import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { X, Wallet, RotateCcw } from 'lucide-react'
import { observarComanda } from '../services/comandas'
import {
  solicitarFechamento,
  reabrirAtendimento
} from '../services/fechamentoComanda'
import formatCurrency from '../utils/formatCurrency'
import ImprimirComprovante from './ImprimirComprovante'
import {
  consultarComprovanteComanda
} from '../services/consultaComprovantes'

function ResumoComandaMesa({
  mesa,
  bloqueado,
  processando,
  onCancelar
}) {
  const alterandoRef = useRef(false)

  const [comanda, setComanda] = useState(null)
  const [carregando, setCarregando] = useState(true)
  const [alterando, setAlterando] = useState(false)
  const [erro, setErro] = useState('')
  const [erroAcao, setErroAcao] = useState('')

  useEffect(() => {
    return observarComanda(
      mesa.comandaId,
      (dados) => {
        setComanda(dados)
        setCarregando(false)
        setErro('')
      },
      () => {
        setErro('Não foi possível carregar a comanda.')
        setCarregando(false)
      }
    )
  }, [mesa.comandaId])

  const comandaValida =
    comanda?.mesaId === mesa.id &&
    ['aberta', 'aguardando_pagamento'].includes(
      comanda?.status
    )

  const aguardandoPagamento =
    comanda?.status === 'aguardando_pagamento'

  const comandaVazia =
    comandaValida &&
    comanda.totalCentavos === 0 &&
    (comanda.totalItens || 0) === 0

  const acaoBloqueada = bloqueado || alterando

  async function alterarSituacao() {
    if (
      acaoBloqueada ||
      alterandoRef.current ||
      !comandaValida
    ) return

    const confirmar = window.confirm(
      aguardandoPagamento
        ? `Deseja reabrir o atendimento da Mesa ${mesa.numero}?`
        : `Solicitar fechamento da Mesa ${mesa.numero}, no valor de ${formatCurrency(comanda.totalCentavos)}?`
    )

    if (!confirmar) return

    alterandoRef.current = true
    setAlterando(true)
    setErroAcao('')

    try {
      if (aguardandoPagamento) {
        await reabrirAtendimento(comanda.id)
      } else {
        await solicitarFechamento(comanda.id)
      }
    } catch (error) {
      setErroAcao(
        error.code
          ? 'Não foi possível alterar a situação.'
          : error.message
      )
    } finally {
      alterandoRef.current = false
      setAlterando(false)
    }
  }

  if (carregando) {
    return <p>Carregando consumo...</p>
  }

  if (erro || !comandaValida) {
    return (
      <p className="mesa-consumo-erro">
        {erro || 'Comanda indisponível.'}
      </p>
    )
  }

  return (
    <>
      <div className="mesa-consumo">
        <span>
          {aguardandoPagamento
            ? 'Valor a receber'
            : 'Consumo registrado'}
        </span>

        <strong>
          {formatCurrency(comanda.totalCentavos)}
        </strong>

        <span>
          {comanda.totalItens || 0} item(ns)
        </span>
      </div>

      {erroAcao && (
        <p className="mesa-consumo-erro" role="alert">
          {erroAcao}
        </p>
      )}

      {!acaoBloqueada && (
        <Link
          className={`mesa-acao ${
            aguardandoPagamento
              ? 'mesa-fechamento'
              : 'mesa-acessar'
          }`}
          to={`/pdv?comanda=${mesa.comandaId}`}
        >
          {aguardandoPagamento
            ? 'Conferir conta'
            : 'Acessar comanda'}
        </Link>
      )}

      {(comanda.totalItens || 0) > 0 && (
        <div className="mesa-impressao">
          <ImprimirComprovante
            titulo={`Consumo da Mesa ${mesa.numero}`}
            rotulo={
              aguardandoPagamento
                ? 'Imprimir conta'
                : 'Imprimir consumo'
            }
            gerar={() =>
              consultarComprovanteComanda(mesa.comandaId)
            }
            bloqueado={acaoBloqueada || processando}
          />
        </div>
      )}

      {comandaVazia && !aguardandoPagamento ? (
        <button
          className="mesa-acao mesa-cancelar"
          onClick={() => onCancelar(mesa)}
          disabled={acaoBloqueada}
        >
          <X size={16} />

          {processando
            ? 'Cancelando...'
            : 'Cancelar comanda'}
        </button>
      ) : (
        <button
          className={`mesa-acao ${
            aguardandoPagamento
              ? 'mesa-reabrir'
              : 'mesa-fechamento'
          }`}
          onClick={alterarSituacao}
          disabled={acaoBloqueada}
        >
          {aguardandoPagamento
            ? <RotateCcw size={16} />
            : <Wallet size={16} />}

          {alterando
            ? 'Aguarde...'
            : aguardandoPagamento
              ? 'Reabrir atendimento'
              : 'Fechar conta'}
        </button>
      )}
    </>
  )
}

export default ResumoComandaMesa