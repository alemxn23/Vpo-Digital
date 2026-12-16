// =============================================================================
// Precios de VPO Digital v2 (sólo para mostrar en la app).
//
// Plan gratis: 2 VPOs al día (lo controla consume_vpo_credit en Supabase).
// Suscripción mensual ilimitada: $299 MXN.
// VPO suelta: $99 MXN.
//
// Los Price IDs los crea el dueño en el Dashboard de Stripe. Mientras digan
// "REPLACE_WITH", la tarjeta correspondiente no se ofrece. El servidor sólo
// acredita lo que esté en supabase/functions/_shared/stripe-catalog.ts, así que
// cada Price ID nuevo debe agregarse también allí.
// =============================================================================

export const MONTHLY_UNLIMITED_PRICE_ID = 'price_REPLACE_WITH_MONTHLY_299';
export const MONTHLY_UNLIMITED_PRICE_MXN = 299;

export const SINGLE_VPO_PRICE_ID = 'price_REPLACE_WITH_SINGLE_99';
export const SINGLE_VPO_PRICE_MXN = 99;

export const isConfiguredPrice = (priceId: string) => !priceId.includes('REPLACE_WITH');
