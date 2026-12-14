'use client'

import { accessToken } from './backend'
import type { Lang } from './i18n'

/** Calls one of this app's /api/ai routes as the signed-in user. */
export async function aiCall<T>(path: string, body: unknown): Promise<T> {
  const token = await accessToken()
  if (!token) throw new ApiError('SIGN_IN_REQUIRED')
  let response: Response
  try {
    response = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
      body: JSON.stringify(body),
    })
  } catch {
    throw new ApiError('NETWORK')
  }
  const json = await response.json().catch(() => ({}))
  if (!response.ok) throw new ApiError(typeof json.error === 'string' ? json.error : 'AI_UNAVAILABLE')
  return json as T
}

export class ApiError extends Error {
  constructor(public code: string) {
    super(code)
  }
}

const MESSAGES: Record<string, [string, string]> = {
  SIGN_IN_REQUIRED: ['Your session ended. Sign in again.', 'Su sesión terminó. Vuelva a iniciar sesión.'],
  DAILY_AI_LIMIT: ['You reached today’s limit of assisted reads. Try again tomorrow or type the data in.', 'Llegó al límite de lecturas asistidas de hoy. Intente mañana o escriba los datos.'],
  IMAGE_REQUIRED: ['Choose a photo first.', 'Primero elija una foto.'],
  UNSUPPORTED_IMAGE: ['Use a JPEG, PNG or WEBP photo.', 'Use una foto JPEG, PNG o WEBP.'],
  TOO_LARGE: ['That is too much text at once.', 'Es demasiado texto a la vez.'],
  NETWORK: ['Could not reach the server. Check your connection.', 'No se pudo conectar con el servidor. Revise su conexión.'],
}

export function apiErrorMessage(error: unknown, lang: Lang): string {
  const code = error instanceof ApiError ? error.code : 'AI_UNAVAILABLE'
  const pair = MESSAGES[code] ?? ['The assistant is not available right now. You can type the data in.', 'El asistente no está disponible ahora. Puede escribir los datos.']
  return lang === 'es' ? pair[1] : pair[0]
}
