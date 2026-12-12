async function consultarCep(valor) {
  const texto = String(valor || '').trim()

  if (!/^\d{5}-?\d{3}$/.test(texto)) {
    throw new Error('Informe um CEP válido com 8 dígitos.')
  }

  const cep = texto.replace(/\D/g, '')
  const controller = new AbortController()

  const timeout = setTimeout(
    () => controller.abort(),
    8000
  )

  try {
    const resposta = await fetch(
      `https://viacep.com.br/ws/${cep}/json/`,
      {
        signal: controller.signal
      }
    )

    if (!resposta.ok) {
      throw new Error(
        'Não foi possível consultar o CEP.'
      )
    }

    const dados = await resposta.json()

    if (dados.erro === true || dados.erro === 'true') {
      throw new Error(
        'CEP não encontrado. Confira o número informado.'
      )
    }

    return {
      cep: dados.cep || texto,
      rua: dados.logradouro || '',
      bairro: dados.bairro || '',
      cidade: dados.localidade || '',
      estado: dados.uf || ''
    }
  } catch (error) {
    if (
      error.name === 'AbortError' ||
      error instanceof TypeError
    ) {
      throw new Error(
        'Consulta indisponível. Preencha o endereço manualmente.',
        { cause: error }
      )
    }

    throw error
  } finally {
    clearTimeout(timeout)
  }
}

export { consultarCep }