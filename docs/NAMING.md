# Nombre del producto

## Decisión (2026-12-18)

El nombre es **Puerto**, con el recurso gráfico "puertO" (la O comparte la
identidad visual con farmaOs, la marca madre). Ícono: línea de pulso/EKG
dentro de un círculo, en el azul de farmaOs (#0E6AF2), con una línea de agua
sutil debajo (guiño náutico de "puerto", heredado de la idea original de
Faro) — ver `/mnt/project-files/branding/logo-v9-puerto.png` y
`src/app/icon.png`.

Metáfora: puerto = punto de entrada seguro, refugio — encaja con cruzar la
frontera para atenderte. Se descartaron antes **Faro/farO** (choque real de
marca: "Faro Health", healthtech de EE. UU. con $20M de General Catalyst) y
**"O" sola** (invendible: sin dominio, sin marca registrable, no se busca).
Reserva conocida: "puerto" no es palabra inglesa independiente (solo se
reconoce vía "Puerto Rico"), a diferencia de "Faro" que sonaba bien sin
traducción.

Pendiente, sin verificar: marcas en IMPI/USPTO, dominios, nombres en tiendas
de apps.

## Lluvia de ideas (histórico, antes de decidir)

El nombre anterior, **Health Passport**, era provisional. Para cambiarlo basta con editar `src/lib/brand.ts` (y `appName` en `amplify.jsonc`).

## Qué buscamos

- Que funcione en **inglés y español** (pacientes de EE. UU. y equipo en México).
- Corto, fácil de decir en un video de 3 minutos.
- Que transmita cosas que el paciente **lleva consigo**: confianza, claridad y control.
- **Que no suene a diagnóstico** ni prometa curar (publicidad médica / COFEPRIS).
- Sin el nombre de ningún médico (regla del plan).

## Candidatos

| Nombre | Idea | A favor | En contra |
|---|---|---|---|
| **Puente** | Puente entre paciente, idiomas y países | Se entiende en ES; en EN es corto y exótico; es exactamente lo que hace la app | Hay muchas marcas "Puente" |
| **Salvo** | De *salvoconducto* y *a salvo* | Pasaporte y seguridad en una sola palabra; el QR de emergencia encaja | En EN no significa nada (puede ser bueno) |
| **Clara** | "Tu salud, clara" | Nombre propio amable; explicaciones en palabras simples | Muy usado como nombre de asistentes |
| **Llevo** | "Lo llevo conmigo" | Original y portátil | Raro en EN |
| **Vía** | Camino, viaje, *vía* de administración | Muy corto; sirve para turismo médico | Difícil de registrar |
| **Carnet** | Carnet de salud | Todo el mundo hispano lo entiende | Suena a trámite |
| **Nexo** | Conexión con Farmaos y el equipo | Tecnológico | Frío |
| **Bitácora** | Diario del paciente | Bonito en ES | Largo; en EN no se entiende |
| **Pasaporte Vital / Vital Pass** | Descriptivo | Claro desde el primer segundo | Genérico |
| **Kin** | Contactos de emergencia, familia | Corto y cálido en EN | No dice "salud" |

## Recomendación

1. **Puente**, con el lema "Your health, across borders / Tu salud, sin fronteras".
2. **Salvo**, si queremos que el QR de emergencia sea el protagonista.
3. **Clara**, si el foco son las explicaciones en palabras simples.

**Antes de decidir** (no se ha verificado nada de esto):
- Buscar marcas en IMPI (México) y USPTO (EE. UU.) en la clase 44 (servicios médicos) y la clase 9/42 (software).
- Revisar que los dominios `.com`/`.mx` y los nombres en las tiendas de apps estén libres.
- Si el producto se presenta como el producto de un médico concreto, hay que obtener su acuerdo antes (regla del plan).
