function normalizarLocalizacao(valor) {
  const texto = String(valor ?? '').trim()

  if (!texto) return ''

  if (texto.length > 2048) {
    throw new Error('O link da localização é muito longo.')
  }

  const linkCurto =
    /^https:\/\/maps\.app\.goo\.gl\/[a-zA-Z0-9_-]+(\?[a-zA-Z0-9_=&%-]*)?$/

  const linkGoogle =
    /^https:\/\/(www\.)?google\.com(\.br)?\/maps(\/[^ \s]*)?$/

  if (
    !linkCurto.test(texto) &&
    !linkGoogle.test(texto)
  ) {
    throw new Error(
      'Informe um link de localização válido do Google Maps.'
    )
  }

  return texto
}

function obterLocalizacao(valor) {
  try {
    return normalizarLocalizacao(valor)
  } catch {
    return ''
  }
}

export {
  normalizarLocalizacao,
  obterLocalizacao
}