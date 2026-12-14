// English ↔ Spanish pairs for the synthetic demo data (patient "Sarah", demo
// prescription and lab report). Used by the translate route in demo mode, when no
// paid AI service is called: text found here is translated, other text is returned
// for the patient to translate by hand.

export const DEMO_PAIRS: [en: string, es: string][] = [
  ['Hives and swelling', 'Urticaria e hinchazón'],
  ['Skin rash', 'Sarpullido en la piel'],
  ['Penicillin', 'Penicilina'],
  ['1 tablet', '1 tableta'],
  ['1 capsule', '1 cápsula'],
  ['Latex', 'Látex'],
  ['Once a day', 'Una vez al día'],
  ['Twice a day', 'Dos veces al día'],
  ['Every 8 hours', 'Cada 8 horas'],
  ['Take in the morning', 'Tomar por la mañana'],
  ['Take with food', 'Tomar con alimentos'],
  ['Before breakfast', 'Antes del desayuno'],
  ['For 5 days', 'Durante 5 días'],
  ['For 14 days', 'Durante 14 días'],
  ['High blood pressure', 'Presión arterial alta'],
  ['Type 2 diabetes', 'Diabetes tipo 2'],
  ['Controlled with medication', 'Controlada con medicamento'],
  ['Appendectomy', 'Apendicectomía'],
  ['Cesarean section', 'Cesárea'],
  ['No complications', 'Sin complicaciones'],
  ['Husband', 'Esposo'],
  ['Sister', 'Hermana'],
  ['Prefers to be contacted in English.', 'Prefiere que la contacten en inglés.'],
  ['Wears glasses for reading.', 'Usa lentes para leer.'],
  ['Recovery went well. Walk 10 minutes every 2 hours. Keep the compression garment on day and night.', 'La recuperación fue buena. Caminar 10 minutos cada 2 horas. Usar la faja de compresión día y noche.'],
  ['Follow-up visit in 7 days. Call the team if you have fever above 38 °C, bleeding or strong pain.', 'Consulta de seguimiento en 7 días. Llame al equipo si tiene fiebre mayor a 38 °C, sangrado o dolor fuerte.'],
  ['Surgery completed without complications.', 'Cirugía realizada sin complicaciones.'],
  ['Remove stitches at the follow-up visit.', 'Retirar puntos en la consulta de seguimiento.'],
]

const toEs = new Map(DEMO_PAIRS.map(([en, es]) => [en.trim().toLowerCase(), es]))
const toEn = new Map(DEMO_PAIRS.map(([en, es]) => [es.trim().toLowerCase(), en]))

export function demoTranslate(text: string, to: 'en' | 'es'): string | undefined {
  const map = to === 'es' ? toEs : toEn
  const whole = map.get(text.trim().toLowerCase())
  if (whole) return whole
  // "Every 8 hours · For 5 days": translate each part, only if every part is known.
  const parts = text.split(' · ').map((part) => map.get(part.trim().toLowerCase()))
  return parts.length > 1 && parts.every(Boolean) ? parts.join(' · ') : undefined
}
