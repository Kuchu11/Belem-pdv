import { useEffect, useRef, useState } from 'react'
import { PackageCheck, MapPin } from 'lucide-react'
import { aceitarEntrega, observarDisponiveis } from '../services/entregasDisponiveis'
import './EntregasDisponiveis.css'

const horario = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  timeZone: 'America/Fortaleza'
})

function EntregasDisponiveis() {
  const [entregas, setEntregas] = useState(null)
  const [falha, setFalha] = useState(false)
  const [tentativa, setTentativa] = useState(0)
  const [aceitando, setAceitando] = useState('')
  const [mensagem, setMensagem] = useState('')
  const ocupado = useRef(false)

  useEffect(() => observarDisponiveis(setEntregas, () => {
    setEntregas(null)
    setFalha(true)
  }), [tentativa])

  async function aceitar(id) {
    if (ocupado.current) return
    ocupado.current = true
    setAceitando(id)
    setMensagem('')
    try {
      await aceitarEntrega(id)
      setMensagem('Entrega aceita. Confira os dados em Minhas entregas.')
    } catch (erro) {
      setMensagem(erro.code === 'permission-denied' || erro.code === 'aborted'
        ? 'Entrega indisponível ou acesso alterado. Confira a lista atualizada.'
        : 'Não foi possível confirmar o aceite. Confira a conexão e Minhas entregas.')
    } finally {
      ocupado.current = false
      setAceitando('')
    }
  }

  return (
    <section className="entregas-secao ofertas-entregas" aria-busy={Boolean(aceitando)} aria-labelledby="ofertas-titulo">
      <div className="entregas-secao-heading">
        <PackageCheck size={22} aria-hidden="true" />
        <h3 id="ofertas-titulo">Entregas disponíveis</h3>
      </div>
      {mensagem && <p role="status">{mensagem}</p>}
      {falha ? (
        <div role="alert">
          <p>Não foi possível consultar as entregas disponíveis.</p>
          <button type="button" onClick={() => {
            setFalha(false)
            setTentativa(valor => valor + 1)
          }}>Tentar novamente</button>
        </div>
      ) : !entregas ? (
        <p>Aguardando sincronização das entregas disponíveis…</p>
      ) : !entregas.length ? (
        <p>Nenhuma entrega disponível no momento.</p>
      ) : (
        <div className="ofertas-lista">
          {entregas.map(({ id, bairro, regiao, prontaEm }) => (
            <article key={id}>
              <strong>Pedido #{id.slice(-6).toUpperCase()}</strong>
              <p>Pronto em {horario.format(prontaEm.toDate())}</p>
              <div>
                <MapPin size={18} aria-hidden="true" />
                <span>{[bairro, regiao].filter(Boolean).join(' · ') || 'Região não informada'}</span>
              </div>
              <button type="button" disabled={Boolean(aceitando)}
                onClick={() => aceitar(id)}>
                {aceitando === id ? 'Aceitando…' : 'Aceitar entrega'}
              </button>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default EntregasDisponiveis
