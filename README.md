# Puerto *(formerly "Health Passport", working name)*

A bilingual (English ↔ Spanish) personal health record and **health passport** for patients who travel for care, plus the medical group's side that receives them. Built for the AWS **Amplify Your Ideas** hackathon with the AWS Amplify agent skill.

> **Demo prototype.** Every patient, medical group and price in this app is fictional, synthetic data. It gives no diagnosis or medical advice.

## What it does

**Patient**
- **Health profile:** allergies, medications, conditions, surgeries, blood type and emergency contacts.
- **Prescription photo → medications.** The app proposes the name, dose, frequency and a schedule. The patient checks every line against the paper and confirms it. Nothing is saved automatically.
- **Lab report photo → plain words.** Each value is compared only with the range printed on the report and explained simply in EN and ES. This is never a diagnosis. The saved list shows how many results are outside range, abnormal ones first.
- **Prepare my visit:** the patient writes how they feel and gets an ordered summary for the doctor in EN and ES. It organizes the patient's words; it does not interpret them.
- **Understand my visit:** photograph a prescription, note, lab order, discharge summary or referral to see it organized in EN and ES — what happened, what changed, medication changes, what to do, what's next and questions to ask. It organizes only what the document says; it never adds a diagnosis or a reason for a change that isn't written.
- **Health passport:** a bilingual snapshot of the record. The other language is translated, then **reviewed by the patient** before it is published.
- **Share by QR:** each link shows only the sections the patient picks, can expire, logs every opening, and can be switched off at any time.
- **Emergency QR:** the patient chooses what it shows. Scanning it alerts the emergency contacts (recorded in the app; delivery is simulated in this demo).
- **Diet planner:** weekly meals and a grocery list, for recovery or a diet.
- **My trips:** care-package requests, appointments, and the post-op summary in the patient's language.

**Medical group** (fictional "Grupo Médico Ejemplo")
- **Public page:** no doctor's name or personal data. The team is described by role.
- **All-inclusive packages:** surgeon, anesthesiologist, OR, lodging and transport. One price, one request. Prices are fictional and labeled *demo*.
- **Requests inbox (`/staff`):** each request arrives with the patient's passport, readable in Spanish or English.
- **Schedule in Farmaos (demo connector):** the booking gets a synthetic agenda reference. No external system is called.
- **Post-op summary:** written in Spanish, translated to English, reviewed by the team, and sent to the patient.

## Stack

- **Next.js 16** (App Router) hosted on **AWS Amplify** (Gen 3, `amplify.jsonc`).
- **Amplify backend:** Better Auth email and password, managed **PostgreSQL** behind a PostgREST data API, and **row level security** on every table (`migrations/`).
- **AI routes** (`src/app/api/ai/*`):
  - **Demo mode is on by default.** The routes return fixed sample results, call no paid service, and cost $0.
  - Setting `AI_MODE=bedrock` switches them to **Amazon Bedrock** through the AI SDK: a vision model for photos and a text model for translation and summaries. Bedrock is billed per call and is **not** part of the free tier.
- Every AI route requires a signed-in user and counts calls against a per-user daily quota (`consume_ai_call`, 40 per day).

## Run it

```bash
npm install
aws amplifygen3 local run        # local backend + frontend (needs Docker)
```

Deploy a preview (free on the Amplify Basic plan):

```bash
aws amplifygen3 deploy --env preview --region us-east-2
```

Optional, **paid**: use Bedrock instead of demo answers.

```bash
aws amplifygen3 integration connect bedrock --name ai --app health-passport --env preview
aws amplifygen3 var set AI_MODE bedrock -e preview
```

### Demo accounts

1. Sign up, then on the home page click **Load demo patient** to fill the account with the synthetic patient "Sarah Thompson".
2. To make a staff account, create a user and add their id to `clinic_staff`:
   ```sql
   insert into public.clinic_staff (user_id, display_name) values ('<user id>', 'Coordinación (demo)');
   ```

## Safety and privacy rules built in

- **Owner-only data:** row level security restricts every table to its owner. Staff can read only the requests patients send them.
- **Signed-out viewers** never read tables. They call `open_shared_card(token)`, which returns only the sections the patient selected and nothing for a revoked or expired link. Tokens carry 244 random bits.
- **Photos are processed in memory and never stored.**
- **Assisted reads need human confirmation:** OCR and explanations are help, never a diagnosis (COFEPRIS). There is a checkbox before anything is saved or published.
- **Headers:** strict CSP, `frame-ancestors 'none'`, and `Referrer-Policy: no-referrer`. Shared-card pages are `noindex` and `no-store`.

See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for details, [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) for the 3-minute video, and [docs/NAMING.md](docs/NAMING.md) for name ideas.

## License

[MIT](LICENSE)
