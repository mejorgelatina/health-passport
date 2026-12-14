import { generateText, Output } from 'ai'
import { z } from 'zod'
import { SAFETY_RULES, errorResponse, imageFromBody, readJson, requireUserAndQuota, aiEnabled, visionModel } from '@/server/ai'
import { demoLabs } from '@/server/demo-ai'

// Reads a photo of a lab report, transcribes each result with the reference range
// printed on it, and explains each one in plain words in English and Spanish.
// Explanations are information, never a diagnosis. Nothing is saved here.

const result = z.object({
  test_name: z.string(),
  value_text: z.string().describe('The value exactly as printed.'),
  value_num: z.number().nullable().describe('The numeric value, or null when it is not a number.'),
  unit: z.string(),
  ref_low: z.number().nullable(),
  ref_high: z.number().nullable(),
  ref_text: z.string().describe('The reference range as printed, or empty.'),
  flag: z.enum(['low', 'normal', 'high', 'abnormal', 'unknown']).describe('Compared only with the range printed on this report.'),
  explanation_en: z.string().describe('1-3 plain-English sentences: what the test measures and where this value sits against the printed range. No diagnosis.'),
  explanation_es: z.string().describe('The same explanation in plain Spanish (Mexico).'),
})

const schema = z.object({
  readable: z.boolean().describe('False when the photo is not a lab report or cannot be read.'),
  lab_name: z.string(),
  taken_on: z.string().describe('Sample date as YYYY-MM-DD if printed, else empty.'),
  results: z.array(result).max(60),
  summary_en: z.string().describe('2-4 plain-English sentences about the report as a whole, ending with a reminder to review it with a doctor.'),
  summary_es: z.string().describe('The same summary in plain Spanish (Mexico).'),
  see_doctor_soon: z.boolean().describe('True when a value is far outside its range or the report marks it critical.'),
  warnings: z.array(z.string()).describe('In English: anything unreadable or uncertain.'),
})

export async function POST(request: Request) {
  try {
    await requireUserAndQuota(request)
    const body = await readJson<{ image?: unknown }>(request, 4_000_000)
    const image = imageFromBody(body.image)
    if (!aiEnabled()) return Response.json(demoLabs())

    const { output } = await generateText({
      model: visionModel(),
      output: Output.object({ schema, name: 'lab_report' }),
      instructions: `${SAFETY_RULES}
You read photos of laboratory reports and explain them to the patient in plain words, as a friendly
health educator would ("this measures X; yours is a bit above the range printed on the report").
Compare values only with the reference ranges printed on the report. Never name a disease the patient
"has", never estimate risk, never suggest treatment. Keep each explanation short.`,
      messages: [
        {
          role: 'user',
          content: [
            { type: 'file', mediaType: image.mediaType, data: image.data },
            { type: 'text', text: 'Transcribe and explain the results on this lab report.' },
          ],
        },
      ],
      temperature: 0,
      maxOutputTokens: 6000,
    })
    return Response.json(output)
  } catch (error) {
    return errorResponse(error)
  }
}
