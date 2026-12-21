# VPO Digital v2 — STATE

Archivo vivo. Se actualiza al terminar cada bloque de trabajo: qué se hizo, decisiones y siguientes pasos exactos.
Última actualización: 2026-12-20 (bloque v3).

## Qué es
App de valoración preoperatoria (vpo.mx) de Novolution Labs. Responsable clínico: Dr. Luis Fidel Alemán Moreno.
La app se escribe desde la perspectiva de medicina interna; los perfiles de especialidad cambian qué se ve primero, no el motor de cálculo.

## Dónde está
- Repo: `alemxn23/Vpo-Digital` (privado). Rama de trabajo: `feat/vpo-v3` (desde `main`, 20 dic).
- Producción (vpo.mx) sale de `main`, que ya tiene la v2 (PR #2 unido). Migración de 3 gratis al mes aplicada.
- Vista previa de la rama: https://vpo-digital-git-feat-vpo-v3-alemans-projects-dc891323.vercel.app
- Supabase: proyecto de producción (el mismo que usa la vista previa). Stripe: cuenta VPO DIGITAL en modo live.

## Reglas de trabajo
- Nunca push a `main`, nunca merge, nunca deploy a producción en Vercel.
- Nada en producción (Supabase, Stripe, Cloudflare, secretos, datos) sin el sí del Dr. Alemán.
- Cambios de lógica clínica: marcarlos siempre para su revisión.
- Las pantallas de la v2 se comprueban con captura antes de decir que ya se ven.
- Chequeos antes de cada commit:
  - `npx tsc --noEmit -p .`
  - `npx vitest run`
  - `npx tsx scripts/test_recommendations.ts | grep -c "❌"` (debe dar 0)
  - `VITE_SUPABASE_URL=https://x.supabase.co VITE_SUPABASE_ANON_KEY=x npx vite build`

## Stack
Vite 6, React 19, TypeScript, react-hook-form, Tailwind, Supabase (auth + tablas + Edge Functions), Stripe por Edge Functions, jsPDF/html2canvas, Vitest, Vercel, Capacitor (app instalable).

## Hecho (rama feat/vpo-v2)
- 7351fe5 / 33f8abc: app instalable en el teléfono (PWA + Capacitor).
- 0dec96e: enlace de regalo de 1 mes ilimitado.
- d639799, 4dc5030, 6ab3e5c: planes Gratis, Mensual $299, VPO suelta $99, Pro $499 (sin marca, guardado en Drive e historial). Price IDs reales en `config/pricing.ts` y `supabase/functions/_shared/stripe-catalog.ts`.
- e478e48, 65f5269, c2d0eda: aviso de privacidad y términos (borrador, Novolution Labs).
- 4beeadb, 5a2b1cc: rediseño ligero: portada nueva, "Nueva VPO" y "Mis VPOs" arriba, perfiles por especialidad, laboratorios compactos, panel final con un solo botón, el service worker se actualiza solo.
- Mis VPOs: búsqueda por nombre del paciente.

## Hecho en producción (con su sí)
- Supabase: cierre de huecos de seguridad (RLS), tabla de enlaces de regalo, columna `plan_pro`.
- Webhook de Stripe v17.
- Stripe: 3 productos live creados (Mensual, VPO suelta, Pro), IVA incluido.
- Google Cloud: Drive API activa, página principal vpo.mx en la marca. App en modo prueba.

## Decisiones de arquitectura
- Un solo motor de cálculo para las 3 especialidades. `config/specialties.ts` define título de nota/PDF y escalas visibles primero. Se guarda en `user_metadata.especialidad`, sin columna nueva.
- Escalas por especialidad (todas se calculan siempre; propuesta del Dr. Alemán, 16 dic):
  - Medicina interna: Lee (RCRI), Gupta, METs, ARISCAT, Caprini.
  - Anestesiología: ASA, Mallampati, STOP-Bang, Apfel. La tarjeta de Mallampati/Apfel va a la vista en Listo (ya no dentro de "Ajustar escalas").
  - Cardiología: ruta ESC 2022 / ACC/AHA 2024 (`features/vpo/cardioPathway.ts`, tarjeta `CardioCard` en Listo). Fichas: riesgo quirúrgico ESC, Lee, METs, NT-proBNP/BNP, conducta. Evidencia y reglas en `docs/evidencia-ruta-cardiovascular.md`. CAMBIO CLÍNICO: pendiente de revisión.
- Cobro solo del lado servidor: el catálogo de Stripe vive en la Edge Function; el cliente solo manda el plan.
- Interior de la app en 5 pasos (maqueta aprobada el 16 dic): Paciente, Antecedentes, Signos y laboratorios, Medicamentos, Listo. Mismos campos y mismos cálculos; solo cambia la presentación.
  - Antecedentes como chips: lo no marcado se da por negado; el detalle aparece solo al marcar.
  - Gabinete entra en "Más laboratorios y gabinete".
  - Escalas: resumen automático en Listo, con "Ajustar escalas" plegable.
  - Paso 1 incluye NSS o número de ficha y cama (campos `nss` y `cama`). Hecho el 16 dic: la etiqueta dice "No. de ficha / NSS / trabajo social" y ambos salen en la nota copiada y en el PDF.

## Plan gratis: 3 VPOs al mes (16 dic, decisión del Dr. Alemán)
- Antes eran 2 al día. Constante `FREE_VPOS_PER_MONTH` y `freeUsedThisMonth()` en `config/pricing.ts` (con prueba).
- Pantallas, portada, términos, paywall y admin ya dicen 3 al mes.
- Migración `20261216030000_gratis_3_al_mes.sql` lista y NO aplicada: se aplica con el lanzamiento y su sí. Hasta entonces producción sigue cobrando 2 al día.

## Documentación (16 dic)
- `CLAUDE.md` es el índice. `docs/ARCHITECTURE.md` (código), `docs/PRODUCT_BIBLE.md` (marketing), `docs/STATE.md` (este archivo, antes STATUS.md).
- Agentes: `.claude/skills/dev-code/SKILL.md` y `.claude/skills/mkt-campaigns/SKILL.md`.

## Interior en 5 pasos (hecho el 16 dic, sin cambiar cálculos)
- Paso 1 Paciente: nombre, ficha/NSS/trabajo social, cama, edad/peso/talla, sexo, cirugía, electiva/urgente. Diagnóstico, fechas, servicio y hospital en "+ Más datos". La edad se puede escribir si no hay fecha de nacimiento.
- Paso 2 Antecedentes: chips (mismos campos de `RiskFactors.tsx`); el detalle sale solo al marcar. Pregunta "¿Sube un piso de escaleras?": Sí = 4 METs, No = 2, No sé = automático (valores de la escala de METs que ya existía). Cirugías previas, otras enfermedades y tratamiento plegados. Estado funcional y sitio quirúrgico de Gupta visibles.
- Paso 3 Signos y laboratorios: `LabsAndVitals` + "Gabinete" plegable (sigue montado, así que sus cálculos corren igual).
- Paso 4 Medicamentos: sin cambios (ya tenía Suspender/Ajustar/Continuar). Botón "Calcular riesgo".
- Paso 5 Listo: 4 escalas de la especialidad (`RiskSummary` en `AppChrome.tsx`), "Ajustar escalas" plegable con `RiskScales`, plan, Descargar PDF y la fila Copiar nota/Drive/WhatsApp.
- Navegación: un solo botón fijo abajo, flecha de regreso arriba, "Paso N de 5 · especialidad". Se quitó la barra inferior; el panel de admin abre con el engrane del encabezado.

## Hecho el 16 dic (segundo bloque)
- Escalas por especialidad según la propuesta (arriba). `ScaleKey` incluye `mallampati` y `apfel`; el resumen usa 5 columnas cuando hay 5 escalas.
- Paso 4: buscador arriba; tarjetas compactas (nombre + Suspender/Ajustar/Continuar en una línea, dosis/vía/cuándo en otra, instrucciones y alertas plegadas). "Recalcular riesgos" al final.
- Paso 5: el bloque se llama "Plan" y avisa que es el mismo texto de la nota y el PDF. `features/vpo/planText.ts` es la fuente única. Arreglo: la nota copiada leía `recomendacionesGenerales` (nadie la llenaba) y salía "Sin recomendaciones específicas"; ahora lleva pre, conciliación, equipo quirúrgico-anestésico y post, igual que el PDF. Pruebas en `planText.test.ts`.
- Sin captura todavía de estas pantallas (requieren sesión).
- Cardiología: ruta ESC/ACC-AHA con 4 datos nuevos (síntomas nuevos, soplo, eco <12 m, dispositivo) y riesgo quirúrgico ESC; guarda `esc_riesgo_cx_calc` y `cardio_conducta` con cada VPO; sale en la nota y el PDF. Snapshots de `computeRiskScores` actualizados sólo por esos 2 campos.

## Cambio de plan sin doble cobro (16 dic, tercer bloque)
- `supabase/functions/_shared/plan-switch.ts` decide qué hacer al comprar (con prueba): sin suscripción activa, checkout normal; Mensual activo que elige Pro (o al revés), se cambia el precio de la MISMA suscripción en la pantalla de confirmación del portal de Stripe, que muestra el prorrateo; mismo plan, "Ya tienes este plan"; VPO suelta con plan ilimitado, no se vende.
- `create-checkout-session` lee la suscripción actual en Stripe (no confía en el perfil) y acepta `action: 'portal'` para "Administrar suscripción" (tarjeta, recibos, cancelar).
- `PaywallModal`: a quien paga Mensual le ofrece "Cambiar a Pro" ("pagas solo la diferencia de este mes"); botón "Administrar suscripción"; muestra el mensaje del servidor en vez de abrir un pago de respaldo.
- Correo de soporte visible en la app: novolutionlabs@gmail.com (antes el personal).
- Requiere, al lanzar: redeploy de la Edge Function y configurar el portal de clientes de Stripe con cambio de plan entre Mensual y Pro. Nada de esto se tocó en Stripe ni en producción.

## Privacidad y términos (16 dic)
- Responsable y titular: Novolution Labs (él: "Novolution labs es la empresa", 16 dic). Sin "S.C." ni RFC hasta que él confirme el tipo de sociedad.
- Términos: cómo se cambia de plan (misma suscripción, prorrateo de Stripe), sin VPOs sueltas con plan ilimitado, y "Administrar suscripción" para tarjeta, recibos y cancelar.

## CHA₂DS₂-VA y CHA₂DS₂-VASc (16 dic, decisión del Dr. Alemán: "Mostrar las dos")
- `computeRiskScores` calcula `cha2ds2va` (VASc sin el punto por sexo femenino). Snapshots: solo se agregó ese campo; ningún valor previo cambió.
- `scoring/cha2ds2va.ts`: lectura ESC 2024 (2 o más, anticoagulación oral recomendada; 1, considerar; 0, sin indicación por puntaje), con prueba.
- Nota, PDF, resumen del paso 5, encabezado y escalas muestran las dos; la alerta y la lectura usan el VA.
- Puente con heparina (`PharmacologyEngine.isHighThromboticRisk` y aviso de `MedicationReconciliation`) ahora usa VA con el mismo umbral (≥6 y >5). Efecto: en mujeres hace falta un VASc 1 punto mayor para indicar puente. Pendiente su revisión clínica.

## Preparación del lanzamiento (16 dic)
- Él revisó la vista previa. Puente con CHA₂DS₂-VA ≥ 6 se queda (él: "Utiliza el que sea mejor").
- `docs/LAUNCH.md`: estado de producción (leído sin cambiar nada), qué bloquea, orden y cómo deshacer.
- `supabase/rollback/consume_vpo_credit_2_al_dia.sql`: copia exacta de la función actual de producción.

## Lanzamiento (16 dic, con su sí: "Sí" a "¿La subo a producción?")
- Supabase: `create-checkout-session` v13 y `stripe-webhook` v18 desplegadas desde la rama. El webhook v17 de producción NO conocía los precios nuevos (la VPO suelta de $99 se habría cobrado sin acreditar) ni plan_pro; v18 sí.
- Ver docs/LAUNCH.md para lo que sigue y cómo deshacer.

## Siguientes pasos exactos
1. Hecho: él revisó la vista previa.
2. Revisión clínica de la ruta cardiovascular (umbrales, mapeo sitio→riesgo ESC, criterios de eco y estrés) y del umbral de puente con CHA₂DS₂-VA.
3. Antes de lanzar: ver `docs/LAUNCH.md` (qué bloquea, orden y cómo deshacer).
4. Al lanzar, con su sí: aplicar la migración de 3 VPOs gratis al mes, redeploy de Edge Functions (catálogo nuevo y cambio de plan), eventos de suscripción en Stripe, URLs de privacidad y términos en Google y publicar OAuth, portal de clientes de Stripe con cambio Mensual/Pro.
5. Después de que la v2 esté en vivo: correo con enlace de regalo al Dr. Eraña (ya redactado).

## Pendientes conocidos
- Comprar Pro teniendo Mensual creaba dos suscripciones: resuelto en la rama; falta configurar el portal en Stripe al lanzar.
- El cobro en la vista previa falla hasta redeploy de Edge Functions (requiere su sí).
- Dominio "toy" en el inicio de sesión de Google: requiere marca verificada o dominio propio de Supabase (de pago).
- RFC y tipo de sociedad: agregar a privacidad y términos cuando él los confirme.
- Exportación anonimizada para investigación: solo propuesta (sin nombre ni NSS, edades por rango, fechas desplazadas, LFPDPPP y comité de ética).


## Bloque v3 (20 dic, pedido del Dr. Alemán: bugs, PDF, perfil, guías)
Historias de usuario y bugs priorizados en el Claude Doc "VPO Digital: historias de usuario y bugs".
- Fármacos una sola vez: `medicationPlan()` en la conciliación; `plan_pre` ya no los copia (antes salían dos veces en plan, nota y PDF).
- Plan siempre generado: se quitó la casilla "Aplicar metas institucionales" (sin ella no había plan) y la franja de metas; una línea "Metas" en el plan del equipo.
- Labs y signos fuera de rango con acción (`labFindings()`), en el pre. La pantalla y el PDF ya no tienen avisos distintos.
- Con plan ilimitado o Pro, Listo se desbloquea solo.
- Mi perfil (`ProfileModal`): se pide nombre y cédula si faltan (antes `CompleteProfileModal` nunca se abría y salía "Dr. Médico · Céd. —"). Historial local de VPOs. Cerrar sesión también en el cel.
- Encabezado: "N gratis · M créditos" en vez de solo créditos pagados. Estado de cuenta dice "este mes".
- Panel de admin por `role` del perfil, no por correo.
- PDF nuevo escrito como texto (`pdfContent.ts` + `buildVpoPdf.ts`); se quitaron `PrintView`, `generateVpoPdf` y la vista previa encogida; botón "Ver PDF antes de descargar".
- Instrucciones de fármacos en oraciones (`enOraciones`), sin la acción repetida.
- CAMBIOS CLÍNICOS para su revisión: umbral de transfusión AABB 2023 (7; 8 con enfermedad CV previa u ortopedia; 7.5 cardiaca); TA ≥ 180/110 en electiva: valorar diferir (ACC/AHA 2024, ESC 2022); avisos de K, Na, Hb, plaquetas, INR, glucosa, SatO2, FC y ECG con su acción.
- Migración `20261220000000_cedula_verificada_fija.sql` lista y NO aplicada: impide cambiar la cédula ya verificada (hoy se puede y conserva la palomita).

### Siguientes pasos exactos (v3)
1. Hecho 21 dic: él eligió "Subir a vpo.mx"; `feat/vpo-v3` se unió a `main` (avance rápido) y Vercel publica vpo.mx. Deshacer: volver a promover el despliegue de producción anterior (dpl_2wdAWo7Rj6aA5bnxrUMLPGMFccQ7, commit 908955c).
2. Revisión clínica de los cambios marcados arriba y de la meta de glucosa (ADA pide 100-180; no se cambió).
3. Hecho 21 dic con su sí ("Aplicar la regla"): migración `cedula_verificada_fija` aplicada en producción. Deshacer: volver a correr la función de `20261216020000_plan_pro.sql`.
5. 21 dic: vpo.mx y www.vpo.mx resuelven a IPs de Cloudflare (104.21.x, nube naranja) y Vercel los marca mal configurados; él ve la versión vieja. Arreglo: en Cloudflare, A de @ y www a 76.76.21.21 con Solo DNS (nube gris).
4. Propuesta sin hacer: historial en Supabase (tabla nueva + aviso de privacidad).
