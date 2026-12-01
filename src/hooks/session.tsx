import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useAccount, useSignMessage } from 'wagmi'
import { api, clearSession, loadSession, saveSession, type Session } from '@/lib/api'
import { friendlyError, isUserRejection } from '@/lib/format'

interface SessionCtx {
  session: Session | null
  signingIn: boolean
  error: string | null
  signIn: () => Promise<boolean>
  signOut: () => Promise<void>
}

const Ctx = createContext<SessionCtx | null>(null)

/** Wallet-signature session used for merchant-only actions (listing and creating invoices). */
export function SessionProvider({ children }: { children: ReactNode }) {
  const { address } = useAccount()
  const { signMessageAsync } = useSignMessage()
  const [fresh, setFresh] = useState<Session | null>(null)
  const [signingIn, setSigningIn] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const session = useMemo(() => {
    if (!address) return null
    if (fresh && fresh.address.toLowerCase() === address.toLowerCase()) return fresh
    return loadSession(address)
  }, [address, fresh])

  const signIn = useCallback(async () => {
    if (!address) return false
    setSigningIn(true)
    setError(null)
    try {
      const { message } = await api<{ message: string }>('/auth/nonce', { method: 'POST', json: { address } })
      const signature = await signMessageAsync({ message })
      const s = await api<Session>('/auth/session', { method: 'POST', json: { address, signature } })
      saveSession(s)
      setFresh(s)
      return true
    } catch (e) {
      if (!isUserRejection(e)) setError(e instanceof Error && e.message ? e.message : friendlyError(e))
      return false
    } finally {
      setSigningIn(false)
    }
  }, [address, signMessageAsync])

  const signOut = useCallback(async () => {
    await api('/auth/logout', { method: 'POST', auth: true }).catch(() => undefined)
    clearSession()
    setFresh(null)
  }, [])

  const value = useMemo(() => ({ session, signingIn, error, signIn, signOut }), [session, signingIn, error, signIn, signOut])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useSession(): SessionCtx {
  const v = useContext(Ctx)
  if (!v) throw new Error('useSession must be used inside SessionProvider')
  return v
}
