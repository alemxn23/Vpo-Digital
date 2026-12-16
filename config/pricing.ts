// =============================================================================
// Precios de VPO Digital v2 (sólo para mostrar en la app).
//
// Plan gratis: 3 VPOs al mes (lo controla consume_vpo_credit en Supabase).
// La columna free_vpos_used_today cuenta las del mes en curso (hora de Ciudad de México).
export const FREE_VPOS_PER_MONTH = 3;

/** Gratis usadas este mes: si la última fue en otro mes, el contador ya se reinició. */
export const freeUsedThisMonth = (lastVpoDate: string | null | undefined, used: number | null | undefined, todayMx: string): number =>
  lastVpoDate && lastVpoDate.slice(0, 7) === todayMx.slice(0, 7) ? (used || 0) : 0;
// Suscripción mensual ilimitada: $299 MXN.
// VPO suelta: $99 MXN.
// Plan Pro: $499 MXN al mes (sin marca, Drive automático e historial).
//
// Los Price IDs los crea el dueño en el Dashboard de Stripe. Mientras digan
// "REPLACE_WITH", la tarjeta correspondiente no se ofrece. El servidor sólo
// acredita lo que esté en supabase/functions/_shared/stripe-catalog.ts, así que
// cada Price ID nuevo debe agregarse también allí.
// =============================================================================

export const MONTHLY_UNLIMITED_PRICE_ID = 'price_1Un75jKtp6JiUcWz6XvfYoMM';
export const MONTHLY_UNLIMITED_PRICE_MXN = 299;

export const SINGLE_VPO_PRICE_ID = 'price_1Un76CKtp6JiUcWzUvypSvYB';
export const SINGLE_VPO_PRICE_MXN = 99;

// Plan Pro: ilimitado, PDF sin marca de VPO Digital, guardado automático en Drive e historial.
export const PRO_PRICE_ID = 'price_1Un77dKtp6JiUcWzotyOhOug';
export const PRO_PRICE_MXN = 499;

export const isConfiguredPrice = (priceId: string) => !priceId.includes('REPLACE_WITH');
