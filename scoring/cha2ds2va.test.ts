import { describe, it, expect } from 'vitest';
import { anticoagulacionPorVA } from './cha2ds2va';
import { computeRiskScores } from './computeRiskScores';

describe('CHA₂DS₂-VA', () => {
  it('umbrales ESC 2024', () => {
    expect(anticoagulacionPorVA(0)).toMatch(/sin indicación/);
    expect(anticoagulacionPorVA(1)).toMatch(/considerar/);
    expect(anticoagulacionPorVA(2)).toMatch(/recomendada/);
    expect(anticoagulacionPorVA(undefined)).toBe('sin dato');
  });
});

describe('CHA₂DS₂-VA en computeRiskScores', () => {
  const base = { edad: 70, hta: true, arritmias: true, arritmia_tipo: 'fa' } as any;
  it('mujer: VA es VASc menos 1', () => {
    const r = computeRiskScores({ ...base, genero: 'Fem' });
    expect(r.cha2ds2vasc).toBe(3);
    expect(r.cha2ds2va).toBe(2);
  });
  it('hombre: VA igual a VASc', () => {
    const r = computeRiskScores({ ...base, genero: 'Masc' });
    expect(r.cha2ds2va).toBe(r.cha2ds2vasc);
  });
});
