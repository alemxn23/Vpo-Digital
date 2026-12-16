import { describe, it, expect } from 'vitest';
import { englishStem, matchScore, fdaSearchClause } from './medSearch';

describe('englishStem', () => {
    it.each([
        ['metformina', 'metformin'],
        ['Furosemida', 'furosemid'],
        ['espironolactona', 'spironolacton'],
        ['amoxicilina', 'amoxicillin'],
        ['valproato', 'valproat'],
        ['clopidogrel', 'clopidogrel'],
        ['sildenafil', 'sildenafil'],
        ['paracetamol', 'acetaminophen'],
        ['ácido acetilsalicílico', 'aspirin'],
        ['levotirox', 'levothyroxine'],
    ])('%s → %s', (es, en) => expect(englishStem(es)).toBe(en));
});

describe('matchScore', () => {
    it('prefiere el inicio, luego contiene, luego errores de dedo', () => {
        expect(matchScore('Metoprolol', 'meto')).toBe(3);
        expect(matchScore('Ácido acetilsalicílico', 'acetil')).toBe(2);
        expect(matchScore('Metoprolol', 'metporol')).toBe(1);
        expect(matchScore('Enalapril', 'enlapril')).toBe(1);
        expect(matchScore('Metoprolol', 'losartan')).toBe(0);
        expect(matchScore('Metoprolol', 'mtp')).toBe(0);
    });
});

describe('fdaSearchClause', () => {
    it('busca genérico y marca, sin comillas para que funcione el comodín', () => {
        expect(fdaSearchClause('metformina')).toBe(
            'openfda.generic_name:metformina*+openfda.brand_name:metformina*+openfda.generic_name:metformin*+openfda.brand_name:metformin*');
    });
});

import { MARCAS_MX } from '../data/marcasMx';
import { MEDICATIONS_DB } from '../data/medications';

describe('marcas en México', () => {
    it('cada clave existe en la base curada', () => {
        const ids = new Set(MEDICATIONS_DB.map(m => m.id));
        expect(Object.keys(MARCAS_MX).filter(k => !ids.has(k))).toEqual([]);
    });
    it('una marca encuentra su fármaco', () => {
        expect(MARCAS_MX.riva.some(b => matchScore(b, 'xarelto') > 0)).toBe(true);
        expect(MARCAS_MX.api.some(b => matchScore(b, 'eliqis') > 0)).toBe(true);
    });
});
