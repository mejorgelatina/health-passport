import { generateText, Output } from 'ai'
import { z } from 'zod'
import { SAFETY_RULES, errorResponse, imageFromBody, lang, readJson, requireUserAndQuota, aiEnabled, visionModel } from '@/server/ai'
import { demoPrescription } from '@/server/demo-ai'

// Reads a photo of a prescription and proposes medication rows. Nothing is saved
// here: the patient reviews and edits every row, then saves it from the app.

const medication = z.object({
  name: z.string().describe('Medication name exactly as written (brand or generic).'),
  strength: z.string().describe('Strength per unit, e.g. "500 mg". Empty if not written.'),
  dose: z.string().describe('How much per intake, e.g. "1 tablet". Empty if not written.'),
  frequency: z.string().describe('How often, as written, e.g. "every 8 hours". Empty if not written.'),
  suggested_times: z
    .array(z.string().regex(/^\d{2}:\d{2}$/))
    .max(8)
    .describe('A simple daily schedule (HH:MM, 24h) matching the frequency, only when the frequency is explicit. The patient will confirm it.'),
  route: z.enum(['oral', 'topical', 'injection', 'inhaled', 'sublingual', 'other']),
  duration: z.string().describe('How long, e.g. "7 days". Empty if not written.'),
  instructions: z.string().describe('Other instructions written on the prescription, e.g. "with food".'),
  uncertain: z.array(z.string()).describe('Names of the fields above that were hard to read.'),
})

const schema = z.object({
  readable: z.boolean().describe('False when the photo is not a prescription or cannot be read.'),
  medications: z.array(medication).max(15),
  prescriber: z.string().describe('Prescriber name if printed, else empty.'),
  date: z.string().describe('Prescription date as YYYY-MM-DD if written, else empty.'),
  plain_summary: z.string().describe('2-4 short sentences, in the requested language, saying what to take, how much and when, exactly as prescribed.'),
  warnings: z.array(z.string()).describe('In the requested language: what could not be read, or anything the patient should confirm with the pharmacist or doctor.'),
})

export async function POST(request: Request) {
  try {
    await requireUserAndQuota(request)
    const body = await readJson<{ image?: unknown; language?: unknown }>(request, 4_000_000)
    const image = imageFromBody(body.image)
    const language = lang(body.language)
    if (!aiEnabled()) return Response.json(demoPrescription(language))

    const { output } = await generateText({
      model: visionModel(),
      output: Output.object({ schema, name: 'prescription' }),
      instructions: `${SAFETY_RULES}
You read photos of medical prescriptions (Mexico, the United States or elsewhere) and transcribe the medications.
Transcribe; do not add medications, doses or schedules that are not written. Write plain_summary and warnings in ${language === 'es' ? 'Spanish' : 'English'}.`,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'file', mediaType: image.mediaType, data: image.data },
            { type: 'text', text: 'Transcribe the medications on this prescription.' },
          ],
        },
      ],
      temperature: 0,
      maxOutputTokens: 2500,
    })
    return Response.json(output)
  } catch (error) {
    return errorResponse(error)
  }
}
