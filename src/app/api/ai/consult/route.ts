import { generateText, Output } from 'ai'
import { z } from 'zod'
import { SAFETY_RULES, HttpError, errorResponse, lang, readJson, requireUserAndQuota, aiEnabled, textModel } from '@/server/ai'
import { demoConsult } from '@/server/demo-ai'

// Turns what the patient wrote about how they feel into a short, ordered summary
// they can read to (or show) their doctor, in English and Spanish. It organizes the
// patient's own words; it does not interpret them.

const summary = z.object({
  main_concern: z.string().describe('One sentence, in the patient’s words as far as possible.'),
  timeline: z.string().describe('When it started and how it changed, as the patient described it.'),
  symptoms: z.array(z.string()).max(15),
  what_helps: z.string(),
  what_worsens: z.string(),
  medications_mentioned: z.array(z.string()).max(15),
  questions_for_doctor: z.array(z.string()).max(10).describe('The patient’s questions, plus up to 3 useful neutral ones.'),
})

const schema = z.object({
  en: summary,
  es: summary,
  urgent: z.boolean().describe('True when the notes mention signs that usually need urgent care (chest pain, trouble breathing, signs of stroke, heavy bleeding, fainting, suicidal thoughts...).'),
  urgent_message_en: z.string().describe('If urgent: one sentence telling the patient to seek urgent care now. Else empty.'),
  urgent_message_es: z.string(),
})

export async function POST(request: Request) {
  try {
    await requireUserAndQuota(request)
    const body = await readJson<{ notes?: unknown; answers?: unknown; language?: unknown }>(request, 40_000)
    const notes = typeof body.notes === 'string' ? body.notes.slice(0, 6000) : ''
    const answers = body.answers && typeof body.answers === 'object' ? JSON.stringify(body.answers).slice(0, 6000) : '{}'
    if (!notes.trim() && answers === '{}') throw new HttpError(400, 'NOTES_REQUIRED')
    const language = lang(body.language)
    if (!aiEnabled()) return Response.json(demoConsult(notes, (body.answers ?? {}) as Record<string, unknown>))

    const { output } = await generateText({
      model: textModel(),
      output: Output.object({ schema, name: 'visit_summary' }),
      instructions: `${SAFETY_RULES}
You help a patient prepare for a doctor's visit. Organize only what the patient wrote into a clear summary,
in English (en) and Spanish, Mexico (es). The patient writes in ${language === 'es' ? 'Spanish' : 'English'}.
Do not interpret symptoms, do not suggest causes or diagnoses, do not recommend treatment.`,
      prompt: `Patient notes:\n${notes}\n\nGuided answers (JSON):\n${answers}`,
      temperature: 0.2,
      maxOutputTokens: 3000,
    })
    return Response.json(output)
  } catch (error) {
    return errorResponse(error)
  }
}
