# VPO Digital — índice para Claude

App web instalable de valoración preoperatoria (vpo.mx), de Novolution Labs.
Responsable clínico: Dr. Luis Fidel Alemán Moreno.

## Stack
Vite 6 · React 19 · TypeScript · react-hook-form · Tailwind · Supabase (auth, Postgres con RLS, Edge Functions) · Stripe (cobro desde Edge Functions) · jsPDF/html2canvas · Google Drive (alcance drive.file) · Vitest · Vercel · Capacitor.

## Qué leer según la tarea
| Tarea | Lee |
| --- | --- |
| Código, bugs, base de datos, escalas | `docs/ARCHITECTURE.md` y `.claude/skills/dev-code/SKILL.md` |
| Marketing, textos, campañas, precios para comunicar | `docs/PRODUCT_BIBLE.md` y `.claude/skills/mkt-campaigns/SKILL.md` |
| Saber qué está hecho y qué sigue | `docs/STATE.md` |
| Lanzar o deshacer el lanzamiento | `docs/LAUNCH.md` |

## Reglas
- Trabaja en la rama del bloque actual (`feat/vpo-v3` desde el 20 dic). Nunca push a `main`, nunca merge, nunca deploy a producción.
- Nada en producción (Supabase, Stripe, Cloudflare, Google, secretos, datos) sin el sí del Dr. Alemán.
- Cambios de lógica clínica: márcalos para su revisión. La app se escribe desde medicina interna.
- Sin secretos en el repo ni en la documentación.
- Antes de cada commit: `npx tsc --noEmit -p .`, `npx vitest run`, `npx tsx scripts/test_recommendations.ts | grep -c "❌"` (debe dar 0) y el build de Vite.
- Al cerrar cada bloque de trabajo, actualiza `docs/STATE.md` en el mismo commit: hecho, decisiones y siguientes pasos exactos.
