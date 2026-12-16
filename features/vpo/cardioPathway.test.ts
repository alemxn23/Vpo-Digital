import { describe, it, expect } from 'vitest';
import { cardioPathway } from './cardioPathway';
import { VPOData } from '../../types';

const d = (x: Partial<VPOData>) => x as Partial<VPOData>;

describe('cardioPathway (ESC 2022 / ACC-AHA 2024)', () => {
  it('joven sin factores, cirugía de bajo riesgo: proceder sin estudios', () => {
    const r = cardioPathway(d({ edad: 30, gupta_surgical_site: 'neck', mets_estimated: 4, mets_method: 'manual' }));
    expect(r.riesgoCx).toBe('bajo');
    expect(r.estudios).toHaveLength(0);
    expect(r.conducta).toBe('proceder');
  });
  it('≥65 en cirugía intermedia: ECG, troponina basal y péptido; completar si faltan', () => {
    const r = cardioPathway(d({ edad: 70, gupta_surgical_site: 'intestinal', mets_estimated: 4, mets_method: 'manual' }));
    expect(r.estudios.map((e) => e.id)).toEqual(['ecg', 'tn_basal', 'np', 'tn_post']);
    expect(r.conducta).toBe('completar');
  });
  it('con ECG, troponina y péptido normales: proceder', () => {
    const r = cardioPathway(d({ edad: 70, gupta_surgical_site: 'intestinal', mets_estimated: 4, mets_method: 'manual', ecg_frecuencia: 70, troponina: 5, ntprobnp: 120 }));
    expect(r.npElevado).toBe(false);
    expect(r.conducta).toBe('proceder');
  });
  it('alto riesgo con capacidad pobre: eco y prueba de estrés si hay cardiopatía isquémica', () => {
    const r = cardioPathway(d({ edad: 72, gupta_surgical_site: 'aortic', mets_estimated: 2, mets_method: 'manual', cardiopatiaIsquemica: true }));
    expect(r.riesgoCx).toBe('alto');
    expect(r.estudios.map((e) => e.id)).toEqual(expect.arrayContaining(['eco', 'estres']));
  });
  it('NT-proBNP 300 es elevado (umbral ESC)', () => {
    expect(cardioPathway(d({ ntprobnp: 300 })).npElevado).toBe(true);
    expect(cardioPathway(d({ bnp: 91 })).npElevado).toBe(false);
  });
  it('eco en 12 meses sin síntomas nuevos no se repite', () => {
    const r = cardioPathway(d({ edad: 60, icc: true, eco_previo_12m: true, gupta_surgical_site: 'orthopedic' }));
    expect(r.estudios.find((e) => e.id === 'eco')).toBeUndefined();
  });
  it('condición activa difiere la electiva; urgencia no se retrasa', () => {
    expect(cardioPathway(d({ flag_angina_inestable: true, tipoCirugia: 'Electiva' })).conducta).toBe('diferir');
    expect(cardioPathway(d({ flag_angina_inestable: true, tipoCirugia: 'Urgencia' })).conducta).toBe('proceder');
  });
  it('DAI pide suspender terapias antitaquicardia', () => {
    const r = cardioPathway(d({ cied_tipo: 'dai' }));
    expect(r.estudios.find((e) => e.id === 'cied')?.texto).toMatch(/antitaquicardia/);
  });
});
