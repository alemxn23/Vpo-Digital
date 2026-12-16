import { describe, it, expect } from 'vitest';
import { planAsText, planPre } from './planText';
import { generateClinicalNote } from './generateClinicalNote';
import { VPOData } from '../../types';

const base = {
  plan_pre: '• Ayuno de 8 horas\n--- CONCILIACIÓN DE FÁRMACOS ---\n• basura vieja',
  plan_trans: '• Profilaxis con cefazolina',
  plan_post: '• Deambulación temprana',
  selectedMeds: [{ name: 'Metformina', action: 'stop', instructions: 'Suspender 24h antes' }],
} as unknown as VPOData;

describe('planText', () => {
  it('quita la conciliación vieja del pre, como el PDF', () => {
    expect(planPre(base)).toBe('• Ayuno de 8 horas');
  });
  it('arma el plan con los encabezados del PDF', () => {
    const t = planAsText(base);
    expect(t).toContain('PRE-QUIRÚRGICO:\n• Ayuno de 8 horas');
    expect(t).toContain('• Metformina: SUSPENDER. Suspender 24h antes');
    expect(t).toContain('POST-QUIRÚRGICO:\n• Deambulación temprana');
    expect(t).not.toContain('basura vieja');
  });
  it('la nota copiada lleva el mismo plan', () => {
    const note = generateClinicalNote({ ...base, nombre: 'Prueba', edad: 60 } as VPOData);
    expect(note).toContain(planAsText(base));
    expect(note).not.toContain('Sin recomendaciones específicas');
  });
});
