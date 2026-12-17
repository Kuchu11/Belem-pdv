import { useEffect, useRef, useState } from 'react'
import { X, Minus, Plus, ShoppingCart } from 'lucide-react'
import { carregarOpcoesProduto } from '../services/catalogo'
import formatCurrency from '../utils/formatCurrency'

function ModalProduto({ produto, onFechar, onAdicionar }) {
  const dialogRef = useRef(null)

  const [grupos, setGrupos] = useState([])
  const [selecoes, setSelecoes] = useState({})
  const [quantidade, setQuantidade] = useState(1)
  const [observacao, setObservacao] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')

  useEffect(() => {
    const dialog = dialogRef.current

    dialog.showModal()

    return () => dialog.close()
  }, [])

  useEffect(() => {
    let ativo = true

    carregarOpcoesProduto(produto.id)
      .then((dados) => {
        if (!ativo) return

        setGrupos(dados)
        setCarregando(false)
      })
      .catch(() => {
        if (!ativo) return

        setErro('Não foi possível carregar as opções.')
        setCarregando(false)
      })

    return () => {
      ativo = false
    }
  }, [produto.id])

  function selecionarOpcao(grupo, opcaoId) {
    setSelecoes((anteriores) => {
      const selecionadas = anteriores[grupo.id] || []

      if (selecionadas.includes(opcaoId)) {
        return {
          ...anteriores,
          [grupo.id]: selecionadas.filter(
            (id) => id !== opcaoId
          )
        }
      }

      if (grupo.maximo === 1) {
        return {
          ...anteriores,
          [grupo.id]: [opcaoId]
        }
      }

      if (selecionadas.length >= grupo.maximo) {
        return anteriores
      }

      return {
        ...anteriores,
        [grupo.id]: [...selecionadas, opcaoId]
      }
    })
  }

  const opcoesSelecionadas = grupos.flatMap((grupo) =>
    grupo.opcoes
      .filter((opcao) =>
        (selecoes[grupo.id] || []).includes(opcao.id)
      )
      .map((opcao) => ({
        grupoId: grupo.id,
        grupoNome: grupo.nome,
        opcaoId: opcao.id,
        nome: opcao.nome,
        precoAdicionalCentavos:
          opcao.precoAdicionalCentavos
      }))
  )

  const adicionais = opcoesSelecionadas.reduce(
    (total, opcao) =>
      total + opcao.precoAdicionalCentavos,
    0
  )

  const precoUnitario =
    produto.precoCentavos + adicionais

  const total = precoUnitario * quantidade

  const configuracaoInvalida = grupos.some(
    (grupo) => grupo.opcoes.length < grupo.minimo
  )

  const selecaoValida = grupos.every((grupo) => {
    const totalSelecionado =
      (selecoes[grupo.id] || []).length

    return (
      totalSelecionado >= grupo.minimo &&
      totalSelecionado <= grupo.maximo
    )
  })

  function adicionar() {
    if (
      carregando ||
      erro ||
      configuracaoInvalida ||
      !selecaoValida
    ) return

    onAdicionar({
      produtoId: produto.id,
      nome: produto.nome,
      precoBaseCentavos: produto.precoCentavos,
      precoUnitarioCentavos: precoUnitario,
      quantidade,
      opcoes: opcoesSelecionadas,
      observacao: observacao.trim()
    })
  }

  return (
    <dialog
      data-alterado={quantidade !== 1 || Object.keys(selecoes).length > 0 || !!observacao}
      ref={dialogRef}
      className="pdv-modal"
      aria-labelledby="pdv-modal-titulo"
      onCancel={(event) => {
        event.preventDefault()
        onFechar()
      }}
    >
      <div className="pdv-modal-header">
        <div>
          <h2 id="pdv-modal-titulo">{produto.nome}</h2>

          <p>
            Preço base: {formatCurrency(produto.precoCentavos)}
          </p>
        </div>

        <button
          className="pdv-icon-button"
          onClick={onFechar}
          aria-label="Fechar"
        >
          <X size={22} />
        </button>
      </div>

      <div className="pdv-modal-body">
        {carregando && (
          <p>Carregando opções...</p>
        )}

        {erro && (
          <div className="pdv-erro" role="alert">
            {erro}
          </div>
        )}

        {configuracaoInvalida && (
          <div className="pdv-erro" role="alert">
            Este produto possui opções obrigatórias
            indisponíveis. Verifique o cadastro.
          </div>
        )}

        {!carregando && !erro && grupos.map((grupo) => (
          <section
            key={grupo.id}
            className="pdv-modal-grupo"
          >
            <div className="pdv-grupo-header">
              <h3>{grupo.nome}</h3>

              <span className={grupo.minimo > 0
                ? 'obrigatorio'
                : ''
              }>
                {grupo.minimo > 0
                  ? 'Obrigatório'
                  : 'Opcional'}
              </span>
            </div>

            <p>
              Escolha de {grupo.minimo} a {grupo.maximo}
              {' '}opção(ões)
            </p>

            <div className="pdv-opcoes">
              {grupo.opcoes.map((opcao) => {
                const selecionadas =
                  selecoes[grupo.id] || []

                const selecionada =
                  selecionadas.includes(opcao.id)

                return (
                  <button
                    key={opcao.id}
                    className={`pdv-opcao ${
                      selecionada ? 'selecionada' : ''
                    }`}
                    onClick={() =>
                      selecionarOpcao(grupo, opcao.id)
                    }
                    disabled={
                      grupo.maximo > 1 &&
                      !selecionada &&
                      selecionadas.length >= grupo.maximo
                    }
                    aria-pressed={selecionada}
                  >
                    <span>{opcao.nome}</span>

                    <strong>
                      {opcao.precoAdicionalCentavos === 0
                        ? 'Incluso'
                        : `+ ${formatCurrency(
                            opcao.precoAdicionalCentavos
                          )}`}
                    </strong>
                  </button>
                )
              })}
            </div>
          </section>
        ))}

        <label className="pdv-observacao">
          Observações

          <textarea
            rows={3}
            maxLength={300}
            placeholder="Ex.: Sem cebola..."
            value={observacao}
            onChange={(event) =>
              setObservacao(event.target.value)
            }
          />
        </label>

        <div className="pdv-modal-quantidade">
          <strong>Quantidade</strong>

          <div className="pdv-contador">
            <button
              className="pdv-icon-button"
              onClick={() =>
                setQuantidade((valor) =>
                  Math.max(1, valor - 1)
                )
              }
              disabled={quantidade === 1}
              aria-label="Diminuir quantidade"
            >
              <Minus size={18} />
            </button>

            <strong>{quantidade}</strong>

            <button
              className="pdv-icon-button"
              onClick={() =>
                setQuantidade((valor) => valor + 1)
              }
              aria-label="Aumentar quantidade"
            >
              <Plus size={18} />
            </button>
          </div>
        </div>
      </div>

      <div className="pdv-modal-footer">
        <div className="pdv-total">
          <span>Total</span>
          <strong>{formatCurrency(total)}</strong>
        </div>

        <button
          className="pdv-primary"
          onClick={adicionar}
          disabled={
            carregando ||
            Boolean(erro) ||
            configuracaoInvalida ||
            !selecaoValida
          }
        >
          <ShoppingCart size={20} />
          Adicionar ao pedido
        </button>
      </div>
    </dialog>
  )
}

export default ModalProduto