import 'server-only'

import { demoTranslate } from '@/lib/demo-dictionary'

// Fixed answers for demo mode (AI_MODE is not "bedrock"). No paid service is
// called and the uploaded photo is not read: every answer is marked demo: true and
// the app tells the patient it is a sample.

type L = 'en' | 'es'

export function demoPrescription(language: L) {
  const es = language === 'es'
  return {
    demo: true,
    readable: true,
    prescriber: 'Dr. Ejemplo (demo)',
    date: '2026-12-01',
    medications: [
      {
        name: 'Ibuprofen',
        strength: '400 mg',
        dose: es ? '1 tableta' : '1 tablet',
        frequency: es ? 'Cada 8 horas' : 'Every 8 hours',
        suggested_times: ['08:00', '16:00', '00:00'],
        route: 'oral',
        duration: es ? 'Durante 5 días' : 'For 5 days',
        instructions: es ? 'Tomar con alimentos' : 'Take with food',
        uncertain: [],
      },
      {
        name: 'Omeprazole',
        strength: '20 mg',
        dose: es ? '1 cápsula' : '1 capsule',
        frequency: es ? 'Una vez al día' : 'Once a day',
        suggested_times: ['07:00'],
        route: 'oral',
        duration: es ? 'Durante 14 días' : 'For 14 days',
        instructions: es ? 'Antes del desayuno' : 'Before breakfast',
        uncertain: ['strength'],
      },
    ],
    plain_summary: es
      ? 'Ibuprofeno 400 mg: 1 tableta cada 8 horas con alimentos, durante 5 días. Omeprazol 20 mg: 1 cápsula al día antes del desayuno, durante 14 días.'
      : 'Ibuprofen 400 mg: 1 tablet every 8 hours with food, for 5 days. Omeprazole 20 mg: 1 capsule a day before breakfast, for 14 days.',
    warnings: [
      es
        ? 'La concentración del omeprazol no se leía bien: confírmela con su farmacéutico.'
        : 'The omeprazole strength was hard to read: confirm it with your pharmacist.',
    ],
  }
}

const lab = (
  test_name: string,
  value_num: number,
  unit: string,
  ref_low: number | null,
  ref_high: number | null,
  ref_text: string,
  flag: 'low' | 'normal' | 'high',
  explanation_en: string,
  explanation_es: string,
) => ({ test_name, value_text: String(value_num), value_num, unit, ref_low, ref_high, ref_text, flag, explanation_en, explanation_es })

export function demoLabs() {
  return {
    demo: true,
    readable: true,
    lab_name: 'Laboratorio Demo',
    taken_on: '2026-11-28',
    results: [
      lab('Glucose (fasting)', 112, 'mg/dL', 70, 99, '70–99', 'high',
        'Measures the sugar in your blood after not eating. Yours is a little above the range printed on the report.',
        'Mide el azúcar en la sangre en ayunas. El suyo está un poco arriba del rango impreso en el reporte.'),
      lab('HbA1c', 6.4, '%', 4, 5.6, '4.0–5.6', 'high',
        'Shows your average blood sugar over the last 2–3 months. Yours is above the printed range.',
        'Muestra el promedio de azúcar en la sangre de los últimos 2–3 meses. El suyo está arriba del rango impreso.'),
      lab('Hemoglobin', 13.2, 'g/dL', 12, 15.5, '12.0–15.5', 'normal',
        'The protein in red blood cells that carries oxygen. Yours is inside the printed range.',
        'La proteína de los glóbulos rojos que lleva el oxígeno. La suya está dentro del rango impreso.'),
      lab('Creatinine', 0.8, 'mg/dL', 0.6, 1.1, '0.6–1.1', 'normal',
        'A waste product your kidneys filter out. Yours is inside the printed range.',
        'Un desecho que filtran los riñones. La suya está dentro del rango impreso.'),
      lab('LDL cholesterol', 128, 'mg/dL', null, 100, '< 100', 'high',
        'A type of cholesterol in the blood. Yours is above the value printed on the report.',
        'Un tipo de colesterol en la sangre. El suyo está arriba del valor impreso en el reporte.'),
    ],
    summary_en:
      'Three of five results are above the ranges printed on this report (glucose, HbA1c and LDL); the other two are inside them. This is not a diagnosis: review these results with your doctor.',
    summary_es:
      'Tres de cinco resultados están arriba de los rangos impresos en este reporte (glucosa, HbA1c y LDL); los otros dos están dentro. Esto no es un diagnóstico: revise estos resultados con su médico.',
    see_doctor_soon: false,
    warnings: [],
  }
}

/** Arranges the patient's own words without interpreting them (no translation in demo mode). */
export function demoConsult(notes: string, answers: Record<string, unknown>) {
  const answer = (key: string) => (typeof answers[key] === 'string' ? (answers[key] as string).trim() : '')
  const sentences = notes.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean)
  const questions = [...sentences.filter((s) => s.endsWith('?')), ...answer('questions').split('\n').map((s) => s.trim()).filter(Boolean)]
  const summary = {
    main_concern: answer('main_concern') || sentences[0] || '',
    timeline: answer('since'),
    symptoms: sentences.filter((s) => !s.endsWith('?')).slice(0, 15),
    what_helps: answer('helps'),
    what_worsens: answer('worsens'),
    medications_mentioned: answer('medications').split(/[,\n]/).map((s) => s.trim()).filter(Boolean).slice(0, 15),
    questions_for_doctor: questions.slice(0, 10),
  }
  return { demo: true, en: summary, es: summary, urgent: false, urgent_message_en: '', urgent_message_es: '' }
}

export function demoUnderstand() {
  const en = {
    what_happened:
      'Your cardiologist reviewed your recent labs and clinical progress. Your blood pressure is responding well to treatment (128/82 mmHg). Your cholesterol improved but has not reached the target yet.',
    what_changed: [
      'Blood pressure improved from 138/88 to 128/82 mmHg — within a good range.',
      'LDL cholesterol improved from 137 to 118 mg/dL — still above the target of 100 mg/dL.',
      'Vitamin D is low (22 ng/mL) — a new supplement was added.',
    ],
    medication_changes: [
      'Losartan 50mg — no change, continue as prescribed.',
      'Metformin 500mg — no change, continue as prescribed.',
      'Vitamin D3 2000 IU — NEW. Take once daily.',
    ],
    action_items: [
      'Start Vitamin D3 2000 IU daily.',
      'Increase daily walking to at least 8,000 steps.',
      'Follow a low-sodium diet (less than 2g per day).',
    ],
    whats_next: 'Return in 3 months, or sooner if blood pressure exceeds 140/90.',
    questions_to_ask: [
      'How long until my LDL should reach the 100 mg/dL target?',
      'What is the best time of day to take Vitamin D3?',
      'Should I monitor my blood pressure at home, and how often?',
    ],
  }
  const es = {
    what_happened:
      'Su cardiólogo revisó sus análisis y su progreso clínico. Su presión arterial responde bien al tratamiento (128/82 mmHg). Su colesterol mejoró pero aún no llega a la meta.',
    what_changed: [
      'La presión arterial mejoró de 138/88 a 128/82 mmHg — dentro de un buen rango.',
      'El colesterol LDL mejoró de 137 a 118 mg/dL — aún arriba de la meta de 100 mg/dL.',
      'La vitamina D está baja (22 ng/mL) — se agregó un suplemento nuevo.',
    ],
    medication_changes: [
      'Losartán 50mg — sin cambio, continuar como está recetado.',
      'Metformina 500mg — sin cambio, continuar como está recetado.',
      'Vitamina D3 2000 UI — NUEVO. Tomar una vez al día.',
    ],
    action_items: [
      'Empezar Vitamina D3 2000 UI al día.',
      'Aumentar la caminata diaria a por lo menos 8,000 pasos.',
      'Seguir una dieta baja en sodio (menos de 2g al día).',
    ],
    whats_next: 'Regresar en 3 meses, o antes si la presión supera 140/90.',
    questions_to_ask: [
      '¿Cuánto falta para que mi LDL llegue a la meta de 100 mg/dL?',
      '¿Cuál es el mejor momento del día para tomar la Vitamina D3?',
      '¿Debo monitorear mi presión en casa, y con qué frecuencia?',
    ],
  }
  return { demo: true, readable: true, doc_type: 'prescription' as const, title: 'Cardiology follow-up (demo)', date: '2026-07-10', en, es, warnings: [] }
}

/** Translates the demo data's known sentences; returns the others untranslated, listed in `missing`. */
export function demoTranslateAll(texts: Record<string, string>, to: L) {
  const translations: Record<string, string> = {}
  const missing: string[] = []
  for (const [key, text] of Object.entries(texts)) {
    const translated = demoTranslate(text, to)
    if (translated) translations[key] = translated
    else {
      translations[key] = text
      missing.push(key)
    }
  }
  return { demo: true, translations, missing }
}
