import { describe, it, expect } from 'vitest';
import { GENERICOS_MX } from './genericosMx';
import { MEDICATIONS_DB } from './medications';
import { normalize } from '../utils/medSearch';

describe('GENERICOS_MX', () => {
    it('no repite nombres ni pisa la base curada', () => {
        const names = GENERICOS_MX.map(g => normalize(g.name));
        expect(new Set(names).size).toBe(names.length);
        const curated = new Set(MEDICATIONS_DB.map(m => normalize(m.name)));
        expect(names.filter(n => curated.has(n))).toEqual([]);
    });
    it('cada genérico trae grupo y origen', () => {
        for (const g of GENERICOS_MX) {
            expect(g.name.length).toBeGreaterThan(2);
            expect(g.group).toBeTruthy();
            expect(['imss', 'complemento']).toContain(g.origin);
        }
    });
});
