'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, type FormEvent } from 'react'
import { AppHeader, Field, Notice } from '@/components/ui'
import { useAuth } from '@/lib/auth'
import { backend, errorMessage } from '@/lib/backend'
import { useLang } from '@/lib/i18n'

export default function LoginPage() {
  const { tr, lang } = useLang()
  const { user, checking, refresh } = useAuth()
  const router = useRouter()
  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('mode') === 'signup') setMode('signup')
  }, [])

  useEffect(() => {
    if (!checking && user) router.replace(nextPath())
  }, [checking, user, router])

  async function submit(event: FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const auth = backend().auth
    const { error } =
      mode === 'signup'
        ? await auth.signUp.email({ email: email.trim(), password, name: name.trim() || email.trim() })
        : await auth.signIn.email({ email: email.trim(), password })
    if (error) {
      setError(errorMessage(error, lang))
      setBusy(false)
      return
    }
    await refresh()
    router.replace(nextPath())
  }

  return (
    <>
      <AppHeader area="public" />
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="card">
          <h1 className="text-2xl font-bold">{mode === 'signup' ? tr('Create your account', 'Cree su cuenta') : tr('Sign in', 'Iniciar sesión')}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {tr('This is a demo: please use made-up data, not real health information.', 'Esto es una demostración: use datos inventados, no información de salud real.')}
          </p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            {mode === 'signup' && (
              <Field label={tr('Name', 'Nombre')}>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" maxLength={120} />
              </Field>
            )}
            <Field label={tr('Email', 'Correo')}>
              <input className="input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            </Field>
            <Field label={tr('Password', 'Contraseña')} hint={mode === 'signup' ? tr('At least 10 characters.', 'Al menos 10 caracteres.') : undefined}>
              <input
                className="input"
                type="password"
                required
                minLength={mode === 'signup' ? 10 : undefined}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              />
            </Field>
            {error && <Notice tone="error">{error}</Notice>}
            <button className="btn w-full py-2.5" disabled={busy}>
              {busy ? tr('One moment…', 'Un momento…') : mode === 'signup' ? tr('Create account', 'Crear cuenta') : tr('Sign in', 'Entrar')}
            </button>
          </form>
          <button
            type="button"
            className="mt-4 w-full text-center text-sm font-medium text-brand-700 hover:underline"
            onClick={() => (setMode(mode === 'signup' ? 'signin' : 'signup'), setError(''))}
          >
            {mode === 'signup' ? tr('I already have an account', 'Ya tengo cuenta') : tr('Create a new account', 'Crear una cuenta nueva')}
          </button>
        </div>
      </main>
    </>
  )
}

/** Where to go after signing in: ?next=/path on this site only. */
function nextPath(): string {
  const next = new URLSearchParams(window.location.search).get('next') ?? ''
  return next.startsWith('/') && !next.startsWith('//') ? next : '/app'
}
