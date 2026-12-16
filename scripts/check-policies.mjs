// Checks the row level security and sharing rules of a deployed backend as three
// signed-in users (patient A, patient B, staff S) and a signed-out visitor.
// Usage (values from `aws amplifygen3 deployment get -e preview`):
//   AMPLIFY_BACKEND_URL=... AMPLIFY_BACKEND_PUBLISHABLE_KEY=... APP_URL=https://... \
//   A_EMAIL=... A_PASSWORD=... B_EMAIL=... B_PASSWORD=... S_EMAIL=... S_PASSWORD=... \
//   node scripts/check-policies.mjs
// S must already be in clinic_staff. Every row it creates belongs to the test users;
// deleting those users afterwards removes them (on delete cascade).

import { createClient } from '@aws-amplifygen3/backend-client-js'

const url = process.env.AMPLIFY_BACKEND_URL
const key = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
const appUrl = process.env.APP_URL
if (!url || !key) throw new Error('AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY are required')

let failures = 0
const check = (name, ok, detail = '') => {
  if (!ok) failures++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${!ok && detail ? `  → ${detail}` : ''}`)
}
const show = (r) => JSON.stringify(r.error ?? r.data)?.slice(0, 200)

async function signIn(email, password) {
  const client = createClient(url, key)
  const { error } = await client.auth.signIn.email({ email, password })
  if (error) throw new Error(`sign-in failed for ${email}: ${error.code ?? error.message}`)
  const { data } = await client.auth.getSession()
  return { client, id: data.session.user.id, token: data.session.access_token }
}

const A = await signIn(process.env.A_EMAIL, process.env.A_PASSWORD)
const B = await signIn(process.env.B_EMAIL, process.env.B_PASSWORD)
const S = await signIn(process.env.S_EMAIL, process.env.S_PASSWORD)
const anon = createClient(url, key)

// --- owner-only health record ---
let r = await A.client.from('profiles').upsert({ full_name: 'Test Patient A', blood_type: 'O+' }).select()
check('A writes own profile', !r.error && r.data?.length === 1, show(r))
r = await A.client.from('allergies').insert({ substance: 'Penicillin', reaction: 'Hives', severity: 'severe' }).select('id')
check('A adds an allergy', !r.error && r.data?.length === 1, show(r))
const allergyId = r.data?.[0]?.id
r = await A.client.from('medications').insert({ name: 'Lisinopril 10 mg', times: ['08:00'] }).select('id')
check('A adds a medication', !r.error, show(r))
r = await A.client.from('emergency_contacts').insert({ name: 'Contact A', phone: '+1 555 0100' }).select('id')
check('A adds an emergency contact', !r.error, show(r))
r = await A.client.from('visit_understandings').insert({ title: 'Test visit', doc_type: 'medical_note', structured: { en: { what_happened: 'x' } } }).select('id')
check('A saves a visit understanding', !r.error && r.data?.length === 1, show(r))
const visitId = r.data?.[0]?.id
r = await B.client.from('visit_understandings').select('id').eq('id', visitId)
check('B cannot read A’s visit understanding', !r.error && r.data.length === 0, show(r))
r = await B.client.from('visit_understandings').insert({ owner_id: A.id, title: 'forged', doc_type: 'medical_note' })
check('B cannot insert a visit understanding owned by A', Boolean(r.error), show(r))
r = await anon.from('visit_understandings').select('id')
check('signed-out visitor reads no visit understandings', Boolean(r.error) || r.data.length === 0, show(r))

r = await B.client.from('allergies').select('id').eq('id', allergyId)
check('B cannot read A’s allergy', !r.error && r.data.length === 0, show(r))
r = await B.client.from('allergies').update({ substance: 'hacked' }).eq('id', allergyId).select()
check('B cannot update A’s allergy', (r.data ?? []).length === 0, show(r))
r = await B.client.from('allergies').delete().eq('id', allergyId).select()
check('B cannot delete A’s allergy', (r.data ?? []).length === 0, show(r))
r = await B.client.from('allergies').insert({ owner_id: A.id, substance: 'forged' })
check('B cannot insert a row owned by A', Boolean(r.error), show(r))
r = await anon.from('allergies').select('id')
check('signed-out visitor reads no allergies', Boolean(r.error) || r.data.length === 0, show(r))
r = await anon.from('profiles').select('full_name')
check('signed-out visitor reads no profiles', Boolean(r.error) || r.data.length === 0, show(r))

// --- passport and sharing ---
const content = {
  version: 1, languages: ['en', 'es'], source_language: 'en', patient: { name: 'Test Patient A' },
  sections: {
    allergies: [{ substance: { en: 'Penicillin', es: 'Penicilina' }, reaction: { en: 'Hives', es: 'Urticaria' }, severity: 'severe' }],
    medications: [{ name: 'Lisinopril 10 mg', dose: '', frequency: { en: '', es: '' }, times: ['08:00'], route: 'oral', instructions: { en: '', es: '' } }],
    emergency_contacts: [{ name: 'Contact A', relationship: { en: '', es: '' }, phone: '+1 555 0100', email: '', language: 'en' }],
  },
}
r = await A.client.from('passports').insert({ content }).select('id')
check('A publishes a passport', !r.error, show(r))
r = await A.client.from('passports').update({ content: {} }).eq('id', r.data?.[0]?.id ?? 0).select()
check('a published passport cannot be edited', Boolean(r.error) || (r.data ?? []).length === 0, show(r))
r = await B.client.from('passports').select('id')
check('B reads none of A’s passports', !r.error && r.data.length === 0, show(r))

r = await A.client.from('share_links').insert({ kind: 'emergency', fields: ['allergies'], token: 'a'.repeat(64) })
check('A cannot choose a link token', Boolean(r.error), show(r))
r = await A.client.from('share_links').insert({ kind: 'emergency', fields: ['allergies'], label: 'test' }).select('id, token')
check('A creates an emergency link', !r.error && /^[0-9a-f]{64}$/.test(r.data?.[0]?.token ?? ''), show(r))
const link = r.data?.[0]
r = await B.client.from('share_links').select('token')
check('B cannot read A’s link tokens', !r.error && r.data.length === 0, show(r))
r = await anon.from('share_links').select('token')
check('signed-out visitor cannot list link tokens', Boolean(r.error) || r.data.length === 0, show(r))

r = await anon.rpc('open_shared_card', { p_token: link.token, p_language: 'es' })
check('scan: link opens for a signed-out visitor', r.data?.status === 'ok', show(r))
check('scan: only the chosen section is shown', r.data && Object.keys(r.data.sections ?? {}).join() === 'allergies', show(r))
check('scan: emergency alert flagged', r.data?.alert === 'simulated', show(r))
r = await anon.rpc('open_shared_card', { p_token: 'f'.repeat(64) })
check('scan: unknown token reveals nothing', r.data?.status === 'unavailable' && !r.data.sections, show(r))
r = await anon.rpc('open_shared_card', { p_token: "' or 1=1 --" })
check('scan: malformed token refused', r.data?.status === 'unavailable', show(r))

r = await A.client.from('emergency_alerts').select('id, contacts')
check('A sees the emergency alert with contacts', !r.error && r.data.length === 1 && r.data[0].contacts.length === 1, show(r))
r = await B.client.from('emergency_alerts').select('id')
check('B sees none of A’s alerts', !r.error && r.data.length === 0, show(r))
r = await A.client.from('share_access_log').select('id')
check('A sees the access log', !r.error && r.data.length >= 1, show(r))

r = await A.client.from('share_links').update({ active: false, revoked_at: new Date().toISOString() }).eq('id', link.id).select('id')
check('A switches the link off', !r.error && r.data.length === 1, show(r))
r = await anon.rpc('open_shared_card', { p_token: link.token })
check('scan after switch-off: unavailable', r.data?.status === 'unavailable', show(r))
r = await A.client.from('share_links').update({ fields: ['allergies', 'medications'] }).eq('id', link.id).select('id')
check('owner can still edit a link', !r.error, show(r))

// --- packages, requests, staff ---
r = await anon.from('packages').select('id, slug, is_demo').order('sort')
check('signed-out visitor sees the 5 demo packages', !r.error && r.data.length === 5 && r.data.every((p) => p.is_demo), show(r))
const pkg = r.data?.[0]?.id
r = await A.client.from('package_requests').insert({ package_id: pkg, status: 'scheduled' })
check('A cannot create a request already "scheduled"', Boolean(r.error), show(r))
r = await A.client.from('package_requests').insert({ package_id: pkg, travelers: 1, patient_language: 'en', passport_snapshot: content }).select('id, status')
check('A sends a request with the passport', !r.error && r.data?.[0]?.status === 'new', show(r))
const requestId = r.data?.[0]?.id
r = await A.client.from('package_requests').update({ status: 'scheduled' }).eq('id', requestId).select()
check('A cannot move own request to "scheduled"', Boolean(r.error) || (r.data ?? []).length === 0, show(r))
r = await B.client.from('package_requests').select('id')
check('B sees none of A’s requests', !r.error && r.data.length === 0, show(r))
r = await anon.from('package_requests').select('id')
check('signed-out visitor sees no requests', Boolean(r.error) || r.data.length === 0, show(r))

r = await S.client.from('clinic_staff').select('user_id')
const isStaff = !r.error && r.data.length === 1
if (!isStaff) console.log('SKIP  staff checks: S is not in clinic_staff (add it by SQL to run them)')
if (isStaff) {
r = await S.client.from('package_requests').select('id, passport_snapshot').eq('id', requestId)
check('staff reads the request with passport', !r.error && r.data.length === 1 && r.data[0].passport_snapshot?.patient?.name === 'Test Patient A', show(r))
r = await S.client.from('package_requests').update({ status: 'reviewing' }).eq('id', requestId).select('status')
check('staff updates the status', !r.error && r.data?.[0]?.status === 'reviewing', show(r))
r = await S.client.from('clinic_appointments').insert({ request_id: requestId, scheduled_for: new Date(Date.now() + 864e5).toISOString(), location: 'OR 2', care_team: [], farmaos_ref: 'FMOS-DEMO-TEST' }).select('id')
check('staff books an appointment', !r.error, show(r))
r = await A.client.from('clinic_appointments').insert({ request_id: requestId, scheduled_for: new Date().toISOString(), farmaos_ref: 'x' })
check('patient cannot book appointments', Boolean(r.error), show(r))
r = await A.client.from('clinic_appointments').select('id')
check('A sees the appointment for their request', !r.error && r.data.length === 1, show(r))
r = await B.client.from('clinic_appointments').select('id')
check('B sees no appointments', !r.error && r.data.length === 0, show(r))
const postop = { written_in: 'es', procedure: { en: 'Test', es: 'Prueba' }, summary: { en: '', es: '' }, care_instructions: { en: '', es: '' }, follow_up: { en: '', es: '' } }
r = await S.client.from('postop_summaries').insert({ request_id: requestId, owner_id: B.id, content: postop })
check('staff cannot address a summary to another patient', Boolean(r.error), show(r))
r = await S.client.from('postop_summaries').insert({ request_id: requestId, owner_id: A.id, content: postop }).select('id')
check('staff sends a post-op summary', !r.error, show(r))
r = await B.client.from('postop_summaries').insert({ request_id: requestId, owner_id: A.id, content: postop })
check('a patient cannot write summaries', Boolean(r.error), show(r))
r = await A.client.from('postop_summaries').select('id')
check('A reads their post-op summary', !r.error && r.data.length === 1, show(r))
r = await B.client.from('postop_summaries').select('id')
check('B reads no summaries', !r.error && r.data.length === 0, show(r))
r = await B.client.from('clinic_staff').insert({ user_id: B.id })
check('a patient cannot make themselves staff', Boolean(r.error), show(r))
}
r = await S.client.from('package_requests').select('id').eq('id', requestId)
if (!isStaff) check('a non-staff user cannot read others’ requests', !r.error && r.data.length === 0, show(r))
r = await A.client.from('package_requests').update({ status: 'cancelled' }).eq('id', requestId).select('status')
check('A can cancel own request', !r.error && r.data?.[0]?.status === 'cancelled', show(r))

// --- AI quota and routes ---
r = await anon.rpc('consume_ai_call')
check('signed-out visitor cannot use AI quota', Boolean(r.error), show(r))
r = await A.client.rpc('consume_ai_call')
check('A has AI quota', r.data === true, show(r))
if (appUrl) {
  const post = (path, body, token) =>
    fetch(`${appUrl}${path}`, { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) })
  let res = await post('/api/ai/translate', { from: 'en', to: 'es', texts: { a: 'Penicillin' } })
  check('AI route refuses a signed-out caller (401)', res.status === 401, String(res.status))
  res = await post('/api/ai/translate', { from: 'en', to: 'es', texts: { a: 'Penicillin' } }, 'not.a.jwt')
  check('AI route refuses a forged token', res.status === 401, String(res.status))
  res = await post('/api/ai/translate', { from: 'en', to: 'es', texts: { a: 'Penicillin', b: 'Hives and swelling' } }, A.token)
  const json = await res.json().catch(() => ({}))
  check('AI translate works in demo mode (no paid call)', res.status === 200 && json.demo === true && json.translations?.a === 'Penicilina', JSON.stringify(json).slice(0, 200))
  res = await post('/api/ai/labs', { image: 'x' }, A.token)
  check('AI labs rejects a non-image', res.status === 400, String(res.status))
  res = await post('/api/ai/understand', { image: 'x' }, A.token)
  check('AI understand rejects a non-image', res.status === 400, String(res.status))
  res = await post('/api/ai/understand', { image: 'x' })
  check('AI understand refuses a signed-out caller (401)', res.status === 401, String(res.status))
  for (const path of ['/', '/clinic', '/app', '/login', `/e/${link.token}`]) {
    const page = await fetch(`${appUrl}${path}`)
    check(`page ${path} answers 200`, page.status === 200, String(page.status))
  }
  const page = await fetch(`${appUrl}/e/${link.token}`)
  check('shared card pages are noindex + no-store', /noindex/.test(page.headers.get('x-robots-tag') ?? '') && /no-store/.test(page.headers.get('cache-control') ?? ''), `${page.headers.get('x-robots-tag')} ${page.headers.get('cache-control')}`)
  check('CSP header present', Boolean(page.headers.get('content-security-policy')))
}

console.log(failures === 0 ? '\nALL CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`)
process.exit(failures === 0 ? 0 : 1)
