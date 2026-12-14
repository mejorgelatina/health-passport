'use client'

import { backend } from './backend'

// Fills the signed-in account with the synthetic demo patient "Sarah Thompson".
// Every value is invented. Runs as the user, so row level security applies.

export async function loadDemoPatient(): Promise<void> {
  const db = backend()
  const check = (result: { error: unknown }) => {
    if (result.error) throw result.error
  }

  check(
    await db.from('profiles').upsert({
      full_name: 'Sarah Thompson',
      date_of_birth: '1981-04-17',
      sex: 'female',
      blood_type: 'O+',
      height_cm: 168,
      weight_kg: 74,
      preferred_language: 'en',
      country: 'United States',
      notes: 'Prefers to be contacted in English.',
      updated_at: new Date().toISOString(),
    }),
  )

  // Replace the lists so the demo can be loaded again without duplicates.
  for (const table of ['allergies', 'medications', 'conditions', 'surgeries', 'emergency_contacts', 'lab_results']) {
    check(await db.from(table).delete().gt('id', 0))
  }

  check(
    await db.from('allergies').insert([
      { substance: 'Penicillin', reaction: 'Hives and swelling', severity: 'severe' },
      { substance: 'Latex', reaction: 'Skin rash', severity: 'mild' },
    ]),
  )
  check(
    await db.from('medications').insert([
      { name: 'Lisinopril 10 mg', dose: '1 tablet', frequency: 'Once a day', times: ['08:00'], route: 'oral', instructions: 'Take in the morning' },
      { name: 'Metformin 500 mg', dose: '1 tablet', frequency: 'Twice a day', times: ['08:00', '20:00'], route: 'oral', instructions: 'Take with food' },
    ]),
  )
  check(
    await db.from('conditions').insert([
      { name: 'High blood pressure', since: '2019', status: 'active', notes: 'Controlled with medication' },
      { name: 'Type 2 diabetes', since: '2022', status: 'active', notes: 'Controlled with medication' },
    ]),
  )
  check(
    await db.from('surgeries').insert([
      { procedure: 'Appendectomy', performed_on: '2009-06-02', facility: 'Demo General Hospital', notes: 'No complications' },
      { procedure: 'Cesarean section', performed_on: '2014-09-21', facility: 'Demo General Hospital', notes: 'No complications' },
    ]),
  )
  check(
    await db.from('emergency_contacts').insert([
      { name: 'Michael Thompson', relationship: 'Husband', phone: '+1 555 010 0199', email: 'michael@example.com', language: 'en' },
      { name: 'Laura Gómez', relationship: 'Sister', phone: '+52 55 0000 0000', email: 'laura@example.com', language: 'es' },
    ]),
  )
}
