import { generateText, Output } from 'ai'
import { z } from 'zod'
import { SAFETY_RULES, HttpError, errorResponse, readJson, requireUserAndQuota, aiEnabled, textModel } from '@/server/ai'
import { demoTranslateAll } from '@/server/demo-ai'

// Translates free-text fields of a health record between English and Spanish.
// The caller sends { from, to, texts: { key: text } } and gets { translations: { key: text } }.
// The person who wrote the text reviews the translation before it is published.

const MAX_FIELDS = 80
const MAX_FIELD_LENGTH = 2000

export async function POST(request: Request) {
  try {
    await requireUserAndQuota(request)
    const body = await readJson<{ from?: unknown; to?: unknown; texts?: unknown }>(request, 200_000)
    const from = body.from === 'es' ? 'es' : 'en'
    const to = body.to === 'es' ? 'es' : 'en'
    if (from === to) throw new HttpError(400, 'SAME_LANGUAGE')

    const texts = body.texts
    if (!texts || typeof texts !== 'object' || Array.isArray(texts)) throw new HttpError(400, 'TEXTS_REQUIRED')
    const entries = Object.entries(texts as Record<string, unknown>).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string' && entry[1].trim() !== '',
    )
    if (entries.length === 0) return Response.json({ translations: {} })
    if (entries.length > MAX_FIELDS || entries.some(([key, text]) => key.length > 80 || text.length > MAX_FIELD_LENGTH)) {
      throw new HttpError(413, 'TOO_LARGE')
    }
    if (!aiEnabled()) return Response.json(demoTranslateAll(Object.fromEntries(entries), to))

    const keys = entries.map(([key]) => key)
    const schema = z.object({
      translations: z.object(Object.fromEntries(keys.map((key) => [key, z.string()]))),
    })

    const { output } = await generateText({
      model: textModel(),
      output: Output.object({ schema, name: 'translations' }),
      instructions: `${SAFETY_RULES}
You are a medical translator. Translate each value from ${from === 'es' ? 'Spanish' : 'English'} to ${to === 'es' ? 'Spanish (Mexico)' : 'English (United States)'}.
Keep medication names, numbers, units, doses and dates exactly as written. Keep the same meaning and level of
certainty; do not add, remove or explain anything. Return every key you were given.`,
      prompt: JSON.stringify(Object.fromEntries(entries)),
      temperature: 0,
      maxOutputTokens: 8000,
    })
    return Response.json(output)
  } catch (error) {
    return errorResponse(error)
  }
}
