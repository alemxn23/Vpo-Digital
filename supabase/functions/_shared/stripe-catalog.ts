// =============================================================================
// Catálogo de productos Stripe — ÚNICA FUENTE DE VERDAD del lado servidor.
//
// Tanto create-checkout-session como stripe-webhook importan este archivo.
// El frontend (PaywallModal.tsx) sólo manda el priceId; los créditos y el modo
// se resuelven aquí. Nunca confiar en `credits` o `mode` enviados por el cliente:
// antes, un usuario autenticado podía pedir el paquete más barato con
// `credits: 9999` y el webhook se lo acreditaba tal cual.
// =============================================================================

export type CatalogItem =
    | { mode: 'payment'; credits: number; label: string }
    | { mode: 'subscription'; credits: 0; label: string; isPro?: boolean };

export const STRIPE_CATALOG: Record<string, CatalogItem> = {
    'price_1T4HWkKtp6JiUcWzTNSg9D8h': { mode: 'payment', credits: 5, label: 'Starter: 5 VPOs $250 MXN' },
    'price_1T4HX1Ktp6JiUcWzb6Jm2Utk': { mode: 'payment', credits: 10, label: 'Pro: 10 VPOs $400 MXN' },
    // v2: sustituir por los Price IDs reales y actualizar config/pricing.ts con los mismos.
    'price_1Un76CKtp6JiUcWzUvypSvYB': { mode: 'payment', credits: 1, label: 'VPO suelta $99 MXN' },
    'price_1Un75jKtp6JiUcWz6XvfYoMM': { mode: 'subscription', credits: 0, label: 'Suscripción mensual ilimitada $299 MXN' },
    // Plan Pro: ilimitado, PDF sin marca, Drive automático e historial.
    'price_1Un77dKtp6JiUcWzotyOhOug': { mode: 'subscription', credits: 0, label: 'Plan Pro $499 MXN/mes', isPro: true },
};

export const getCatalogItem = (priceId: unknown): CatalogItem | null => {
    if (typeof priceId !== 'string') return null;
    if (priceId.includes('REPLACE_WITH')) return null; // placeholder: nunca vendible
    return STRIPE_CATALOG[priceId] ?? null;
};

// Estados de suscripción de Stripe que conservan el acceso ilimitado.
// `past_due` se mantiene activo a propósito: Stripe reintenta el cobro durante
// su periodo de gracia y emite `customer.subscription.deleted` (o pasa a
// `unpaid`/`canceled`) cuando se agota; hasta entonces no se degrada al usuario.
export const ACTIVE_SUBSCRIPTION_STATUSES = new Set(['active', 'trialing', 'past_due']);

// ¿La suscripción es del plan Pro? Se decide por el precio de la propia
// suscripción en Stripe, nunca por algo que mande el cliente.
export const isProPrice = (priceId: unknown): boolean => {
    const item = getCatalogItem(priceId);
    return item?.mode === 'subscription' && item.isPro === true;
};
