// =============================================================================
// Qué hacer cuando alguien compra un plan o una VPO, según lo que ya tiene.
//
// Evita el doble cobro: quien ya paga Mensual y elige Pro (o al revés) NO abre
// un checkout nuevo (eso creaba una segunda suscripción). En su lugar se cambia
// el precio de la suscripción que ya tiene, en la pantalla de confirmación del
// portal de clientes de Stripe, que muestra el prorrateo antes de cobrar.
//
// Sin dependencias de Deno ni de Stripe para poder probarlo con Vitest.
// =============================================================================

import type { CatalogItem } from './stripe-catalog.ts';

export type CurrentSubscription = {
    id: string;
    status: string;
    priceId: string | null;
    itemId: string | null;
} | null;

export type PurchaseDecision =
    | { kind: 'checkout' }                          // flujo normal de Stripe Checkout
    | { kind: 'switch'; subscriptionId: string; itemId: string } // cambiar precio de la suscripción actual
    | { kind: 'same_plan' }                         // ya tiene exactamente ese plan
    | { kind: 'already_unlimited' };                // quiere VPO suelta pero ya es ilimitado

export const decidePurchase = (
    item: CatalogItem,
    priceId: string,
    current: CurrentSubscription,
    activeStatuses: Set<string>,
): PurchaseDecision => {
    const hasActive = !!current && activeStatuses.has(current.status);

    if (item.mode === 'payment') {
        return hasActive ? { kind: 'already_unlimited' } : { kind: 'checkout' };
    }

    if (!hasActive) return { kind: 'checkout' };
    if (current!.priceId === priceId) return { kind: 'same_plan' };
    if (!current!.itemId) return { kind: 'checkout' };
    return { kind: 'switch', subscriptionId: current!.id, itemId: current!.itemId };
};
