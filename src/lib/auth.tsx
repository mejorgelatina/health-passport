'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { backend } from './backend'

export type AppUser = { id: string; email?: string; name?: string }

type AuthContext = {
  user: AppUser | null
  /** True while the first session read is in flight. */
  checking: boolean
  /** True when the user is listed in clinic_staff (they can read only their own row). */
  isStaff: boolean
  refresh: () => Promise<void>
  signOut: () => Promise<void>
}

const Context = createContext<AuthContext | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null)
  const [checking, setChecking] = useState(true)
  const [isStaff, setIsStaff] = useState(false)

  const refresh = useCallback(async () => {
    const { data } = await backend().auth.getSession()
    const sessionUser = data.session?.user
    const next = sessionUser ? { id: sessionUser.id, email: sessionUser.email ?? undefined, name: sessionUser.name ?? undefined } : null
    setUser(next)
    if (next) {
      const { data: staff } = await backend().from('clinic_staff').select('user_id').eq('user_id', next.id).maybeSingle()
      setIsStaff(Boolean(staff))
    } else {
      setIsStaff(false)
    }
  }, [])

  useEffect(() => {
    refresh().finally(() => setChecking(false))
  }, [refresh])

  const signOut = useCallback(async () => {
    await backend().auth.signOut()
    setUser(null)
    setIsStaff(false)
  }, [])

  const value = useMemo(() => ({ user, checking, isStaff, refresh, signOut }), [user, checking, isStaff, refresh, signOut])
  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useAuth(): AuthContext {
  const value = useContext(Context)
  if (!value) throw new Error('useAuth must be used inside <AuthProvider>')
  return value
}
