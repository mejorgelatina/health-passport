# CLAUDE.md — health-passport

## Gotchas del proyecto

- El deploy a Amplify es MANUAL (`aws amplifygen3 deploy --env preview --region us-east-2`); un push o merge a `main` NO lo dispara. Una sesión nueva no trae credenciales AWS. Si el login CLI por código falla, usa la consola web de Amplify → Deployments → Create deployment → subir un `.zip` del código de `main`.
- No hay GitHub Actions: el build se valida local con `npm run build`.
- `scripts/check-policies.mjs` valida aislamiento por RLS pero necesita credenciales de un backend preview ya desplegado. No asumas que ya se corrió solo porque el archivo existe.

## Memoria entre sesiones

- Antes de asumir el estado del proyecto, lee la memoria del proyecto hearthbot en `/channel_private/health-passport-hackathon.md` (si tienes acceso a ella) o pide el resumen al hilo "pasaporte de salud" del proyecto.
- Un resumen de contexto comprimido (compactación) no sustituye esa lectura: puede perder una instrucción precisa de una sesión larga anterior. Tras una compactación, vuelve a leer este archivo antes de seguir.
- De vez en cuando corre `/doctor prompt-audit` sobre este archivo para detectar reglas obsoletas o contradictorias.
