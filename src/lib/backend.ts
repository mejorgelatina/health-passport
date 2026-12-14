'use client'

import { createClient } from '@aws-amplifygen3/backend-client-js'

// One client per page, created on first use, from browser code only.
// The URL and the publishable key are inlined at build time (next.config.ts):
// both are safe in the browser; row level security decides what each user reads.
let client: ReturnType<typeof createClient<any>> | undefined

export function backend() {
  if (!client) {
    client = createClient(process.env.AMPLIFY_BACKEND_URL!, process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!)
  }
  return client
}

/** The signed-in user's JWT, for calls to this app's own /api routes. */
export async function accessToken(): Promise<string | null> {
  const { data } = await backend().auth.getSession()
  return data.session?.access_token ?? null
}

type ErrorLike = { code?: string; message?: string; status?: number } | null | undefined

/** A sentence for the user instead of a raw error. */
export function errorMessage(error: ErrorLike, lang: 'en' | 'es'): string {
  if (!error) return ''
  const es = lang === 'es'
  switch (error.code) {
    case 'INVALID_EMAIL_OR_PASSWORD':
      return es ? 'Correo o contraseña incorrectos.' : 'Wrong email or password.'
    case 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL':
    case 'USER_ALREADY_EXISTS':
      return es ? 'Ya existe una cuenta con ese correo. Inicia sesión.' : 'An account with that email already exists. Sign in instead.'
    case 'PASSWORD_TOO_SHORT':
      return es ? 'La contraseña debe tener al menos 10 caracteres.' : 'The password needs at least 10 characters.'
    case '42501':
      return es ? 'No tienes permiso para esta acción.' : "You don't have permission to do that."
  }
  if (error.status === 0) {
    return es ? 'No se pudo contactar al servidor. Revisa tu conexión.' : "Can't reach the server. Check your connection."
  }
  return es ? 'Algo salió mal. Inténtalo de nuevo.' : 'Something went wrong. Please try again.'
}
