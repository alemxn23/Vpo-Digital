import { describe, it, expect } from 'vitest';
import { decidePurchase } from './plan-switch';
import { STRIPE_CATALOG, ACTIVE_SUBSCRIPTION_STATUSES } from './stripe-catalog';

const MENSUAL = 'price_1Un75jKtp6JiUcWz6XvfYoMM';
const PRO = 'price_1Un77dKtp6JiUcWzotyOhOug';
const SUELTA = 'price_1Un76CKtp6JiUcWzUvypSvYB';
const sub = (priceId: string, status = 'active') => ({ id: 'sub_1', status, priceId, itemId: 'si_1' });

describe('decidePurchase', () => {
    it('sin suscripción: checkout normal', () => {
        expect(decidePurchase(STRIPE_CATALOG[PRO], PRO, null, ACTIVE_SUBSCRIPTION_STATUSES)).toEqual({ kind: 'checkout' });
        expect(decidePurchase(STRIPE_CATALOG[SUELTA], SUELTA, null, ACTIVE_SUBSCRIPTION_STATUSES)).toEqual({ kind: 'checkout' });
    });
    it('Mensual activo que elige Pro: cambia la misma suscripción, no abre otra', () => {
        expect(decidePurchase(STRIPE_CATALOG[PRO], PRO, sub(MENSUAL), ACTIVE_SUBSCRIPTION_STATUSES))
            .toEqual({ kind: 'switch', subscriptionId: 'sub_1', itemId: 'si_1' });
    });
    it('Pro activo que elige Mensual: también cambia la misma', () => {
        expect(decidePurchase(STRIPE_CATALOG[MENSUAL], MENSUAL, sub(PRO), ACTIVE_SUBSCRIPTION_STATUSES).kind).toBe('switch');
    });
    it('mismo plan: no cobra otra vez', () => {
        expect(decidePurchase(STRIPE_CATALOG[PRO], PRO, sub(PRO), ACTIVE_SUBSCRIPTION_STATUSES)).toEqual({ kind: 'same_plan' });
    });
    it('VPO suelta con plan ilimitado activo: no se vende', () => {
        expect(decidePurchase(STRIPE_CATALOG[SUELTA], SUELTA, sub(MENSUAL), ACTIVE_SUBSCRIPTION_STATUSES)).toEqual({ kind: 'already_unlimited' });
    });
    it('suscripción cancelada: checkout normal', () => {
        expect(decidePurchase(STRIPE_CATALOG[PRO], PRO, sub(MENSUAL, 'canceled'), ACTIVE_SUBSCRIPTION_STATUSES)).toEqual({ kind: 'checkout' });
    });
});
