const formatador = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL'
})

function formatCurrency(centavos) {
  return formatador.format(centavos / 100)
}

export default formatCurrency