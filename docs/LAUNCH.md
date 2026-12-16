# Lanzamiento de la v2 a vpo.mx

Nada de esto se hace sin el sí del Dr. Alemán en el chat. Estado revisado el 16 dic 2026, 18:20 UTC (solo lectura).

## Cómo está producción hoy
- Supabase (VPO DIGITAL): migraciones hasta `plan_pro` aplicadas. Falta `20261216030000_gratis_3_al_mes`.
- Edge Function `create-checkout-session`: versión 12, de septiembre. No conoce los precios nuevos ni el cambio de plan. `stripe-webhook` v17 está al día.
- Perfiles: 85; 12 ilimitados otorgados a mano; 0 suscripciones de Stripe y 0 clientes de Stripe. No hay suscripciones dobles que limpiar.
- Stripe: los 3 precios live ya existen (Mensual $299, VPO suelta $99, Pro $499, IVA incluido).
- Google: app OAuth en modo prueba. Solo los usuarios de prueba pueden entrar con Google y conectar Drive.

## Qué bloquea de verdad
1. Su sí para publicar.
2. Webhook de Stripe sin eventos de suscripción (`customer.subscription.updated` y `.deleted`): sin ellos no se registran renovaciones, cambios de plan ni cancelaciones.
3. Portal de clientes de Stripe sin configurar: "Cambiar a Pro" y "Administrar suscripción" fallan hasta configurarlo (cambio entre Mensual y Pro, cancelar al final del periodo, actualizar tarjeta).
4. Google en modo prueba: quien no es usuario de prueba no puede entrar con Google ni usar Drive (el plan Pro depende de Drive). Publicar la app pide declaraciones que solo él puede hacer.
5. Razón social: privacidad y términos dicen "Novolution Labs, S.C.". Si no está constituida así, hay que poner el nombre correcto antes de publicar.

## No bloquea
- RFC: el aviso de privacidad no lo exige; se puede quitar la línea "por confirmar" y agregarlo después.
- Correo al Dr. Eraña: después del lanzamiento y solo con su sí.

## Orden (cuando diga que sí)
1. Desplegar `create-checkout-session` desde la rama (acepta los precios viejos y los nuevos, así que no rompe la app actual).
2. Stripe: agregar los eventos de suscripción al webhook y configurar el portal de clientes.
3. Aplicar la migración de 3 VPOs gratis al mes.
4. Fusionar el PR #2 a main; Vercel publica vpo.mx.
5. Probar en vpo.mx: entrar, crear VPO gratis, abrir el pago (sin pagar), PDF, nota.
6. Google: URLs de privacidad y términos en la marca y publicar la app (él).

## Cómo deshacer
- Vercel: volver a promover el despliegue anterior de producción.
- Migración: correr `supabase/rollback/consume_vpo_credit_2_al_dia.sql` (copia exacta de la función actual, 2 al día).
- Edge Function: redeploy de la versión de `main`.
