import { generateText, Output } from 'ai'
import { z } from 'zod'
import { SAFETY_RULES, errorResponse, imageFromBody, lang, readJson, requireUserAndQuota, aiEnabled, visionModel } from '@/server/ai'
import { demoUnderstand } from '@/server/demo-ai'

// Reads a photo of a doctor's note, prescription, lab order, discharge summary or
// referral and turns it into a short reading the patient can act on: what
// happened, what changed, medication changes, what to do, what's next and
// questions to ask. It organizes what is written on the document; it never adds
// a diagnosis or a reason for a change that is not written there.

const understanding = z.object({
  what_happened: z.string().describe('2-3 plain sentences: what this visit or document was about.'),
  what_changed: z.array(z.string()).max(10).describe('Values or findings that changed since a previous visit, only if the document says so.'),
  medication_changes: z.array(z.string()).max(15).describe('Per medication mentioned: new, stopped, or continue as before, exactly as written.'),
  action_items: z.array(z.string()).max(10).describe('What the patient should do, exactly as written (start/stop something, a diet, an exercise goal, a follow-up date).'),
  whats_next: z.string().describe('The next appointment or step, if written. Empty if not written.'),
  questions_to_ask: z.array(z.string()).max(8).describe('Up to 3 useful neutral questions for the patient to ask their doctor, plus any the document leaves unclear.'),
})

const schema = z.object({
  readable: z.boolean().describe('False when the photo is not a medical document or cannot be read.'),
  doc_type: z.enum(['prescription', 'lab_order', 'discharge', 'referral', 'medical_note']),
  title: z.string().describe('A short title, e.g. "Cardiology follow-up", in the requested language.'),
  date: z.string().describe('Document date as YYYY-MM-DD if written, else empty.'),
  en: understanding,
  es: understanding,
  warnings: z.array(z.string()).describe('In the requested language: anything that could not be read, or should be confirmed with the doctor.'),
})

export async function POST(request: Request) {
  try {
    await requireUserAndQuota(request)
    const body = await readJson<{ image?: unknown; language?: unknown }>(request, 4_000_000)
    const image = imageFromBody(body.image)
    const language = lang(body.language)
    if (!aiEnabled()) return Response.json(demoUnderstand())

    const { output } = await generateText({
      model: visionModel(),
      output: Output.object({ schema, name: 'visit_understanding' }),
      instructions: `${SAFETY_RULES}
You read a photo of a doctor's note, prescription, lab order, discharge summary or referral (Mexico, the United States or
elsewhere) and organize what it says for the patient, in English (en) and Spanish, Mexico (es). The patient requested the
language ${language === 'es' ? 'Spanish' : 'English'} as their main view, but you must still fill both en and es.
Transcribe and organize only what is written. Never add a cause, a diagnosis, or a reason for a change that is not on the
document. Never recommend starting, stopping or changing a dose beyond what is written.`,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'file', mediaType: image.mediaType, data: image.data },
            { type: 'text', text: 'Read this medical document and organize it for the patient.' },
          ],
        },
      ],
      temperature: 0,
      maxOutputTokens: 3000,
    })
    return Response.json(output)
  } catch (error) {
    return errorResponse(error)
  }
}
