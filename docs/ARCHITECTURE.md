# Arquitectura — VPO Digital

## Rutas
Es una sola página (SPA) sin router.
- `/`: portada (`LandingPage`) si no hay sesión; si hay, la valoración (`App.tsx`).
- `/?regalo=<token>`: canjea un enlace de regalo (`features/promo/giftLink.ts` → RPC `redeem_gift_link`) y borra el parámetro.
- `/privacidad/` y `/terminos/`: páginas estáticas en `public/`.
- `public/sw.js`: service worker, registrado como `/sw.js?v=<BUILD_ID>`; al cambiar de versión recarga solo.

## Flujo de la valoración (`App.tsx`, `activeStep`)
| Paso | Valor | Componentes |
| --- | --- | --- |
| 1 Paciente | 0 | `PatientInfo` |
| 2 Antecedentes | 1 | `RiskFactors` (chips; `MetsQuestion`) |
| 3 Signos y laboratorios | 2 | `LabsAndVitals` + `Gabinete` plegado |
| 4 Medicamentos | 3 | `MedicationReconciliation` |
| 5 Listo | 5 | `RiskSummary`, `RiskScales` plegado, `Recommendations`, acciones (PDF, ver PDF, nota, Drive, WhatsApp) |
| Admin | 8 | `AdminPanel` (solo `role = 'admin'`) |

Los pasos están en `STEPS` de `components/layout/AppChrome.tsx` (encabezado, botón fijo, barra lateral). Todos los pasos quedan montados aunque estén ocultos o plegados, así sus cálculos corren siempre.

## Estado del formulario
- Un solo `useForm<VPOData>` (`types.ts`). Los componentes leen con `useFormContext` y `useVpoValues().watch`.
- Campos `*_live` son del usuario, no del paciente: `especialidad_live`, `paid_credits_live`, `is_vip_live`, `pro_live`, `free_vpos_used_today_live`.
- Especialidad: `user_metadata.especialidad` en Supabase Auth; `config/specialties.ts` define título de nota/PDF y escalas visibles por especialidad.

## Lógica clínica crítica
- `scoring/computeRiskScores.ts`: función pura con todas las escalas (Lee, Caprini, ASA, Goldman, Detsky, Gupta, NSQIP, VRC, CHA₂DS₂-VASc, HAS-BLED, STOP-Bang, Khorana, Viena CATS, METs). Con pruebas y snapshot.
- `features/vpo/cardioPathway.ts`: ruta cardiovascular ESC 2022 / AHA-ACC 2024 (qué estudios pedir). Pendiente de revisión clínica.
- `utils/RecommendationEngine.ts` + `custom_services/PharmacologyEngine.ts`: plan pre, trans y posoperatorio y conducta por fármaco (suspender, ajustar, continuar).
- `features/vpo/planText.ts`: única fuente del texto del plan para pantalla, nota y PDF.
- `features/vpo/generateClinicalNote.ts`: nota que se copia.
- PDF: `features/pdf/pdfContent.ts` arma el contenido (probado) y `features/pdf/buildVpoPdf.ts` lo escribe como texto con jsPDF (carta, sin html2canvas). Solo lo positivo y lo capturado; pie "Generado con VPO Digital" solo sin Pro.
- `utils/RecommendationEngine.ts`: `labFindings()` (labs y signos fuera de rango con acción, van en pre) y `medicationPlan()` (una línea por fármaco; respeta la conducta que el médico cambió a mano). Los fármacos ya no se copian en `plan_pre`.
- `components/ProfileModal.tsx` (Mi perfil): nombre, cédula (bloqueada si está verificada), unidad, servicio, especialidad, verificación, cuenta, Mis VPOs (`features/history/localHistory.ts`, solo resumen, en el dispositivo, se borra al cerrar sesión), logos y cerrar sesión. Se abre solo si faltan nombre o cédula.
- `RiskFactors.tsx`: índice tabáquico (cigarros/día × años / 20).
- METs rápidos: Sí sube un piso = 4, No = 2, No sé = automático.
- Medicamentos: `data/genericosMx.ts`, `data/marcasMx.ts`, `data/medications.ts`, `data/ema_medications.ts`, búsqueda en `utils/medSearch.ts`.

## Base de datos (Supabase, `supabase/migrations/`)
- `profiles` (una fila por usuario): nombre, cédula, verificación (`verified`, `verification_status`, INE y selfie en Storage), `role`, `plan_type`, `paid_credits`, `free_vpos_used_today`, `last_vpo_date`, `unlimited_until`, `plan_pro`, `stripe_customer_id`, `stripe_subscription_id`, `subscription_status`.
- `stripe_payments`: pagos registrados por el webhook.
- `gift_links`: enlaces de regalo (token, correo, días, canje).
- Funciones: `consume_vpo_credit()` (3 gratis al mes, luego créditos; ilimitado si suscripción, `unlimited_until` o Pro), `redeem_gift_link(token)`, `create_gift_link(...)`, `approve_doctor`, `reject_doctor`.
- Disparador `proteger_columnas_perfil()`: el cliente no puede cambiar plan, créditos, rol ni verificación; solo el servidor.
- RLS: cada usuario ve y edita solo su perfil y sus pagos; los admins ven todo.

## Cobro (Stripe)
- `config/pricing.ts`: Price IDs públicos (Mensual $299, VPO suelta $99, Pro $499 MXN).
- `supabase/functions/_shared/stripe-catalog.ts`: catálogo del lado servidor (qué da cada precio).
- `supabase/functions/_shared/plan-switch.ts`: qué hacer al comprar según la suscripción actual (cambio Mensual/Pro en la misma suscripción vía portal de Stripe; nunca una segunda). `create-checkout-session` también abre el portal con `action: 'portal'`.
- `create-checkout-session`: crea el checkout; el cliente solo manda el plan.
- `stripe-webhook`: acredita pagos y actualiza la suscripción en `profiles`.

## Google Drive y datos locales
- `features/drive/googleDrive.ts`: sube el PDF y el gabinete a la carpeta del médico (alcance `drive.file`). Mis VPOs (`HistoryModal`) lee esas valoraciones, con búsqueda por nombre (Pro).
- Logos del médico: solo en el dispositivo (`localStorage`, `features/branding/userLogos.ts`).

## Pruebas
`scoring/computeRiskScores.test.ts`, `features/vpo/*.test.ts`, `data/genericosMx.test.ts`, `utils/medSearch.test.ts`, y `scripts/test_recommendations.ts` (casos clínicos del motor de recomendaciones).
