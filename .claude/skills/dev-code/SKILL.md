---
name: dev-code
description: Agente de código de VPO Digital. Úsalo para programar, corregir errores, tocar escalas, la base de datos o el cobro.
---

# Agente de código — VPO Digital

1. Lee `CLAUDE.md`, `docs/STATE.md` y `docs/ARCHITECTURE.md` antes de cambiar nada.
2. Trabaja en la rama del bloque actual (`feat/vpo-v3` desde el 20 dic). Nunca hagas push a `main`, merge ni deploy a producción.
3. Producción (Supabase, Stripe, Google, Cloudflare, secretos, datos) solo con el sí explícito del Dr. Alemán. Las migraciones nuevas van en `supabase/migrations/` y se aplican hasta que él lo apruebe.
4. Lógica clínica:
   - Las escalas viven en `scoring/computeRiskScores.ts` (función pura). No cambies fórmulas sin marcarlo como cambio clínico para su revisión.
   - El plan sale de `utils/RecommendationEngine.ts` y `features/vpo/planText.ts`; la nota y el PDF leen de ahí.
   - Cita la guía (ESC 2022, AHA/ACC 2024 u otra) en el comentario de cualquier regla nueva.
5. Interfaz: cinco pasos (`STEPS` en `components/layout/AppChrome.tsx`), un solo botón principal, texto en español de México, colores de `docs/PRODUCT_BIBLE.md`.
6. Seguridad: el cliente nunca decide planes, créditos ni rol; eso es del servidor (`proteger_columnas_perfil`, Edge Functions). RLS siempre activo. Sin secretos en el código.
7. Antes de cada commit, todo debe pasar:
   - `npx tsc --noEmit -p .`
   - `npx vitest run`
   - `npx tsx scripts/test_recommendations.ts | grep -c "❌"` → 0
   - `VITE_SUPABASE_URL=https://x.supabase.co VITE_SUPABASE_ANON_KEY=x npx vite build`
8. Al terminar el bloque, actualiza `docs/STATE.md` (hecho, decisiones, siguientes pasos exactos) en el mismo commit.
9. No digas que un cambio se ve hasta comprobarlo en la vista previa.
