import { onSnapshot } from 'firebase/firestore'
import { referenciaImpressao, solicitar } from '../services/filaImpressao'
import { useCentral } from '../hooks/useCentral'
import { auth } from '../services/firebase'
import { exigirConfirmacao } from '../services/confirmacao'
import { useEffect, useRef, useState } from 'react'
import {
  Printer,
  X,
  AlertCircle,
  CheckCircle2
} from 'lucide-react'
import {
  imprimirComprovante
} from '../services/comprovantes'
import {
  bluetoothDisponivel
} from '../services/impressora'
import './ModalComprovante.css'

const estados = {
  pendente: 'Na fila. Aguarde o processamento.',
  processando: 'A central está processando. Não repita o envio.',
  enviado: 'Dados enviados. Confira o papel.',
  erro: 'Falha antes do envio ou pedido alterado. Reabra a prévia.',
  incerto: 'Resultado incerto. Confira o papel antes de reimprimir.'
}

function ModalComprovante({
  titulo = 'Comprovante',
  texto,
  fonte,
  onFechar
}) {
  const imprimindoRef = useRef(false)

  const [imprimindo, setImprimindo] = useState(false)
  const [erro, setErro] = useState('')
  const [mensagem, setMensagem] = useState('')

  const disponivel = bluetoothDisponivel()

  const central = useCentral()
  const [fila, setFila] = useState(null)
  const pedido = fila?.pedido
  const aguardando = ['pendente', 'processando'].includes(pedido?.estado)
  const outroSolicitante = pedido && pedido.uid !== auth.currentUser?.uid

  useEffect(() => {
    let ativo = true
    let cancelar
    function falha() {
      if (ativo) setFila({ erro: true })
    }
    referenciaImpressao(fonte, texto).then(ref => {
      if (!ativo) return
      cancelar = onSnapshot(ref, { includeMetadataChanges: true }, snap => {
        if (!snap.metadata.hasPendingWrites) {
          setFila({ ref, pedido: snap.data(), cache: snap.metadata.fromCache })
        }
      }, falha)
    }).catch(falha)
    return () => {
      ativo = false
      cancelar?.()
    }
  }, [fonte, texto])

  async function imprimir(remota) {
    if (imprimindoRef.current) return
    if ((pedido || mensagem || erro || fila?.erro || fila?.cache) &&
        !window.confirm('Confira o papel e a fila para evitar duplicidade. Deseja imprimir?')) return

    imprimindoRef.current = true

    setImprimindo(true)
    setErro('')
    setMensagem('')

    try {
      if (fonte.tipo === 'caixa') {
        await exigirConfirmacao('Autorize a impressão do fechamento de caixa.', 'fechamentos')
      }
      if (remota) {
        await solicitar(fila.ref, fonte, pedido)
        setMensagem('Solicitação registrada na central.')
        return
      }
      await imprimirComprovante(texto)

      setMensagem(
        'Dados enviados. Confira a impressao no papel.'
      )
    } catch (error) {
      setErro(
        remota ? 'Não foi possível confirmar a solicitação. Confira o estado e as permissões antes de repetir.' :
        error.message ||
        'Nao foi possivel enviar o comprovante.'
      )
    } finally {
      imprimindoRef.current = false
      setImprimindo(false)
    }
  }

  function fechar() {
    if (!imprimindoRef.current) {
      onFechar()
    }
  }

  return (
    <div className="comprovante-overlay">
      <section
        className="comprovante-modal"
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
      >
        <header className="comprovante-header">
          <div>
            <Printer size={23} />
            <h2>{titulo}</h2>
          </div>

          <button
            type="button"
            className="comprovante-fechar-icone"
            onClick={fechar}
            disabled={imprimindo}
            aria-label="Fechar comprovante"
          >
            <X size={24} />
          </button>
        </header>

        <div className="comprovante-preview">
          <pre className="comprovante-papel">
            {texto}
          </pre>
        </div>

        <p className="comprovante-aviso" role="status">
          {central.mensagem}. {pedido && estados[pedido.estado]}
          {fila?.cache && ' Sem confirmação do servidor.'}
          {outroSolicitante && ' A segunda via remota deve ser solicitada pelo funcionário de origem.'}
          {fila?.erro && ' Fila sem acesso. Se outra pessoa já solicitou esta via, peça a ela para conferir o resultado.'}
          {fonte.tipo === 'caixa' && ' O fechamento exige central com perfil administrador.'}
        </p>

        {erro && (
          <div
            className="comprovante-erro"
            role="alert"
          >
            <AlertCircle size={19} />
            <span>{erro}</span>
          </div>
        )}

        {mensagem && (
          <div
            className="comprovante-sucesso"
            role="status"
          >
            <CheckCircle2 size={19} />
            <span>{mensagem}</span>
          </div>
        )}

        <footer className="comprovante-acoes">
          <button type="button" className="comprovante-imprimir"
            onClick={() => imprimir(true)}
            disabled={imprimindo || !central.online || !fila?.ref || fila.cache || aguardando || outroSolicitante}>
            <Printer size={21} />
            {pedido ? 'REIMPRIMIR NA CENTRAL' : 'IMPRIMIR NA CENTRAL'}
          </button>
          {disponivel && <button
            type="button"
            className="comprovante-fechar"
            onClick={() => imprimir(false)}
            disabled={imprimindo || aguardando}
          >
            <Printer size={21} />

            {imprimindo
              ? 'Enviando...'
              : 'BLUETOOTH LOCAL'}
          </button>}

          <button
            type="button"
            className="comprovante-fechar"
            onClick={fechar}
            disabled={imprimindo}
          >
            <X size={21} />
            FECHAR
          </button>
        </footer>
      </section>
    </div>
  )
}

export default ModalComprovante
