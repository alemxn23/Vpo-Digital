# VPO Digital — instrucciones para Claude

Lee primero `STATUS.md`: qué está hecho, decisiones de arquitectura y siguientes pasos exactos.
Al terminar cada bloque de trabajo, actualiza `STATUS.md` (hecho, decisiones, siguientes pasos) en el mismo commit.

Reglas:
- Trabaja en `feat/vpo-v2`. Nunca push a `main`, nunca merge, nunca deploy a producción.
- Nada en producción (Supabase, Stripe, Cloudflare, secretos, datos) sin el sí del Dr. Alemán.
- Cambios de lógica clínica: márcalos para su revisión. La app se escribe desde medicina interna.
- Antes de commit: `npx tsc --noEmit -p .`, `npx vitest run`, `npx tsx scripts/test_recommendations.ts | grep -c "❌"` (0), y build de Vite.
