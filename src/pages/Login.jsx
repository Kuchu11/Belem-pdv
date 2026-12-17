import { useState } from 'react'
import { Mail, LockKeyhole, Eye, EyeOff, LogIn } from 'lucide-react'
import { signInWithEmailAndPassword } from 'firebase/auth'
import { auth } from '../services/firebase'
import LogoBelem from '../components/LogoBelem'
import './Login.css'

function Login() {
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')

  async function entrar(event) {
    event.preventDefault()
    setErro('')
    setCarregando(true)

    try {
      await signInWithEmailAndPassword(auth, email.trim(), senha)
    } catch (error) {
      if (error.code === 'auth/network-request-failed') {
        setErro('Verifique sua conexão com a internet.')
      } else if (error.code === 'auth/too-many-requests') {
        setErro('Muitas tentativas. Tente novamente mais tarde.')
      } else if (error.code === 'auth/user-disabled') {
        setErro('Esta conta está desativada.')
      } else {
        setErro('Não foi possível entrar. Verifique seu e-mail e senha.')
      }
    } finally {
      setCarregando(false)
    }
  }

  return (
    <main className="login-page">
      <section className="login-container">
        <div className="login-brand">
          <LogoBelem className="login-logo" />

          <h1>PDV Belém</h1>
          <p>Churrascaria e Pizzaria Belém</p>
        </div>

        <div className="login-card">
          <h2>Acesse sua conta</h2>
          <p>Informe seus dados para continuar.</p>

          <form className="login-form" onSubmit={entrar}>
            <div className="login-field">
              <label htmlFor="email">E-mail</label>

              <div className="login-input">
                <Mail size={19} />

                <input
                  id="email"
                  type="email"
                  placeholder="Digite seu e-mail"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="login-field">
              <label htmlFor="senha">Senha</label>

              <div className="login-input">
                <LockKeyhole size={19} />

                <input
                  id="senha"
                  type={mostrarSenha ? 'text' : 'password'}
                  placeholder="Digite sua senha"
                  autoComplete="current-password"
                  value={senha}
                  onChange={(event) => setSenha(event.target.value)}
                  required
                />

                <button
                  type="button"
                  className="login-password-toggle"
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  onClick={() => setMostrarSenha(!mostrarSenha)}
                >
                  {mostrarSenha ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
            </div>

            {erro && (
              <div className="login-error" role="alert">
                {erro}
              </div>
            )}

            <button
              className="login-button"
              type="submit"
              disabled={carregando}
            >
              <LogIn size={20} />
              {carregando ? 'Entrando...' : 'Entrar'}
            </button>
          </form>
        </div>

        <footer className="login-footer">
          <LockKeyhole size={14} />
          Acesso exclusivo para funcionários
        </footer>
      </section>
    </main>
  )
}

export default Login
