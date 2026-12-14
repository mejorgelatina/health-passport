# Building a bilingual health passport with the AWS Amplify agent skill

*Draft for the AWS "Amplify Your Ideas" hackathon. #AWSAmplifyCompetition*

## The problem

Every year, hundreds of thousands of people from the United States cross the border to Mexico for surgery, dental work or orthopedic care. The prices are often a fraction of what they would pay at home, and many Mexican medical groups are excellent. The hard part is rarely the surgery. It is everything around it.

The patient's records are in English, scattered across portals, PDFs and photos of prescriptions. The surgical team reads Spanish. The anesthesiologist needs to know about the penicillin allergy *before* the first visit, not at the hospital entrance. If something goes wrong in a hotel room in another country, nobody nearby knows who to call or what the patient takes. And after the operation, the instructions for recovery are handed over in a language the patient doesn't read.

We wanted to make one thing that both sides can trust: a **health passport** the patient owns, written once, readable in English and Spanish, and shared only on the patient's terms.

## What we built

**Health Passport** *(working name)* has two sides.

**The patient side** starts with a simple health profile: allergies, medications, conditions, surgeries, blood type and emergency contacts. On top of it sit three helpers:

- A **prescription reader.** Take a photo, and the app proposes each medication with its dose, frequency and a daily schedule. It highlights what was hard to read. Nothing is saved until the patient ticks "I checked every line against my prescription".
- A **lab report explainer.** Each value is explained in plain English and Spanish and compared *only* with the reference range printed on that report. It never names a disease or suggests a treatment.
- **Prepare my visit.** The patient writes how they feel in their own words, and the app arranges it into a short summary for the doctor in both languages: the main concern, the timeline, what helps, what worsens, and their questions.

From that record the patient publishes a **passport**: a bilingual snapshot. The text is translated into the other language, but publishing requires the patient to review the translation first. Sharing works through **QR links**. Each link shows only the sections the patient selects, can expire, records every time it is opened, and can be switched off instantly. A separate **emergency QR** shows the essentials first (allergies, medications, conditions) and alerts the patient's emergency contacts when it is scanned.

**The medical group side** is a public page for a group (fictional in this demo) that offers **all-inclusive packages**: surgeon, anesthesiologist, operating room, hotel and transport, for one price and through one request. The request arrives in the team's inbox *with the passport attached*. The coordinator reads it in Spanish, books it in the clinic's agenda, and after surgery writes a post-operative summary in Spanish that reaches the patient in English. We also folded in a small **diet planner** with weekly meals and a grocery list, because recovery doesn't end at discharge.

## How Amplify shaped it

We built the app with the **AWS Amplify agent skill** installed through the AWS Agent Toolkit. It steered almost every infrastructure decision.

- **One config file.** `amplify.jsonc` describes the Next.js build and the backend. Authentication is Better Auth with email and password. Data lives in a managed PostgreSQL database behind a PostgREST data API, and Amplify creates a preview environment per branch.
- **Security in the database, not the UI.** Every table has row level security, with policies written as `(select auth.uid()) = owner_id`. Signed-out viewers never touch the tables. A QR link calls one `security definer` function, `open_shared_card(token)`. It checks the token, filters the latest passport down to the chosen sections, logs the access, and returns the same "unavailable" answer for unknown, expired or revoked links. Column-level grants ensure a patient can never choose their own token or move a request's status anywhere except "cancelled".
- **AI that can be switched off.** The prescription, lab, translation and visit-prep features run behind Next.js route handlers. By default they answer with labeled demo results, so the whole app runs on the Amplify free tier at zero cost. One environment variable switches them to Amazon Bedrock. Even then, every call needs a signed-in user and passes a per-user daily quota enforced in Postgres.

## Rules we didn't bend

Health apps earn trust by what they refuse to do.

- **Assisted reads need confirmation.** Every OCR result and explanation carries a notice that it is a reading aid, not a diagnosis, and requires an explicit confirmation before anything is saved. This is in line with Mexican regulation (COFEPRIS).
- **The patient controls the QR.** They choose what it shows and can revoke it at any time.
- **Photos are never stored.**
- **Demo data only.** The demo uses synthetic data only: a made-up patient, a fictional medical group, and prices marked "demo".

## What's next

- Real notifications for emergency alerts.
- A production connector to the clinic agenda.
- Importing records from Apple Health.
- Spotting meaningful changes between two lab reports, with the same "help, not diagnosis" rule.
