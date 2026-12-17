import { useEffect, useState } from 'react'
import { onAuthStateChanged } from 'firebase/auth'
import { doc, onSnapshot } from 'firebase/firestore'
import { auth, db } from '../services/firebase'
import { useGerenciarCentral } from './useCentral'
import { bloquearIdentidade } from '../services/confirmacao'

const perfis = ['administrador', 'atendente', 'entregador']

function useSession() {
  const [session, setSession] = useState({
    status: 'loading'
  })

  useEffect(() => {
    let unsubscribeProfile

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      bloquearIdentidade()
      unsubscribeProfile?.()

      if (!user) {
        setSession({ status: 'signedout' })
        return
      }

      setSession({ status: 'loading' })

      unsubscribeProfile = onSnapshot(
        doc(db, 'usuarios', user.uid),
        { includeMetadataChanges: true },
        (snapshot) => {
          if (snapshot.metadata.fromCache) return

          if (!snapshot.exists()) {
            setSession({
              status: 'blocked',
              message: 'Usuário sem perfil cadastrado.'
            })
            return
          }

          const perfil = snapshot.data()
          if (!perfil.ativo || perfil.perfil !== 'administrador') bloquearIdentidade()

          if (perfil.ativo !== true || !perfis.includes(perfil.perfil)) {
            setSession({
              status: 'blocked',
              message: 'Seu acesso ao sistema está desativado ou inválido.'
            })
            return
          }

          setSession({
            status: 'ready',
            usuario: {
              ...perfil,
              uid: user.uid
            }
          })
        },
        () => {
          setSession({
            status: 'blocked',
            message: 'Não foi possível verificar suas permissões.'
          })
        }
      )
    })

    return () => {
      unsubscribeAuth()
      unsubscribeProfile?.()
    }
  }, [])

  useGerenciarCentral(session.usuario)
  return session
}

export default useSession
