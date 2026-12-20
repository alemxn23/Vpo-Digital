import { describe, it, expect } from 'vitest';
import { buildPdfContent, pdfSafe } from './pdfContent';
import { VPOData } from '../../types';

const base = {
  fecha: '2026-12-20', hora: '10:30', nombre: 'Ana Pérez', nss: '123', edad: 70, genero: 'Fem',
  hta: true, hta_control: 'controlada', diabetes: false, k: 5.9, hb: 13, plaquetas: 250000,
  asa: 'III', lee: 'II', caprini: 6, gupta: 0.4, mets_estimated: 3,
  plan_pre: '- Ayuno estándar.\n- K+ 5.9 mEq/L: corregir.', plan_trans: '- Metas: PAM.', plan_post: '- Deambulación.',
  selectedMeds: [], elaboro: 'Dr. Prueba', matricula: '999', pro_live: false,
} as unknown as VPOData;

describe('contenido del PDF', () => {
  it('sin unidad ni servicio no inventa CMN Siglo XXI', () => {
    const c = buildPdfContent(base);
    expect(c.unidad).toBe('');
    expect(JSON.stringify(c)).not.toMatch(/SIGLO XXI|PRESTACIONES/i);
  });
  it('antecedentes: lo positivo con detalle y lo negado en una línea', () => {
    const c = buildPdfContent(base);
    expect(c.positivos).toContain('Hipertensión: controlada');
    expect(c.negados).toMatch(/^Niega diabetes/);
  });
  it('solo laboratorios capturados y marca los fuera de rango', () => {
    const c = buildPdfContent(base);
    expect(c.labs.map((l) => l.label)).toEqual(['Hb', 'Plaquetas', 'K']);
    expect(c.labs.find((l) => l.label === 'K')?.alto).toBe(true);
    expect(c.labs.find((l) => l.label === 'Plaquetas')?.value).toBe('250 mil');
  });
  it('plan en viñetas sin guiones y firma sin residente vacío', () => {
    const c = buildPdfContent(base);
    expect(c.pre).toEqual(['Ayuno estándar.', 'K+ 5.9 mEq/L: corregir.']);
    expect(c.firmas).toHaveLength(1);
  });
  it('la leyenda de VPO Digital solo sin Pro', () => {
    expect(buildPdfContent(base).marca).toBe(true);
    expect(buildPdfContent({ ...base, pro_live: true } as VPOData).marca).toBe(false);
  });
  it('quita caracteres que Helvetica no tiene', () => {
    expect(pdfSafe('CHA₂DS₂-VA ≥ 2 → sí 🩺')).toBe('CHA2DS2-VA >= 2 -> sí ');
  });
});
