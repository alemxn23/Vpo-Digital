import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { computeRiskScores } from './computeRiskScores';
import type { VPOData } from '../types';

// Estas pruebas fijan los resultados actuales del motor de escalas.
// Si un cambio clínico los mueve, la prueba falla y obliga a revisar el cambio
// (y a actualizar la foto con `npx vitest -u` solo si el cambio es intencional).

const patient = (fields: Record<string, unknown>) => fields as unknown as VPOData;

const FIXTURES: Record<string, VPOData> = {
    'adulto joven sano, cirugía menor': patient({
        edad: 28, imc: 23, genero: 'Masc', functional_status: 'independent',
        capA_cxMenor: true, sato2: 98, na: 140, k: 4.1, taSistolica: 118, fc: 72,
        creatinina: 0.8, urea: 28, hb: 14.5, plaquetas: 250, leucocitos: 7,
    }),
    'adulto mayor con ICC, diabetes con insulina y ERC': patient({
        edad: 74, imc: 31, genero: 'Fem', hta: true, hta_control: 'descontrolada',
        diabetes: true, usaInsulina: true, icc: true, icc_nyha: 'III',
        enfRenalCronica: true, erc_estadio: 'G4', creatinina: 2.6, tfg: 22,
        capB_cxMayor: true, ariscat_incision: 'abdominal_sup', functional_status: 'partial',
        sato2: 92, na: 134, k: 5.2, taSistolica: 150, fc: 96, urea: 70, hb: 10.1,
        eco_fevi: 35, exploracion_edema: true, arritmias: true, arritmia_tipo: 'fa',
    }),
    'infarto hace 2 meses, cirugía urgente': patient({
        edad: 66, imc: 27, genero: 'Masc', cardiopatiaIsquemica: true,
        cardio_tipo_evento: 'iam', cardio_fecha_evento: '2026-10-10',
        esUrgencia: true, capB_cxMayor: true, ariscat_incision: 'intratoracica',
        tabaquismo: true, active_smoking: true, ecg_isquemia: true,
        sato2: 95, na: 138, k: 4.0, taSistolica: 135, fc: 88, creatinina: 1.3, urea: 40,
    }),
    'cáncer activo con anticoagulación': patient({
        edad: 59, imc: 36, genero: 'Fem', cancer_activo: true, cancer_tipo_sitio: 'pancreas',
        hb: 9.5, plaquetas: 380, leucocitos: 12, ddimer: 2.1, capB_cancer: true,
        capC_historiaTVP: true, hasbled_inr_labil: true, inr: 3.4,
        stopBang_snoring: true, stopBang_tired: true, stopBang_neck: true,
        sato2: 96, na: 139, k: 3.8, taSistolica: 128, fc: 80, creatinina: 0.9, urea: 30,
    }),
};

describe('computeRiskScores', () => {
    beforeAll(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-15T12:00:00Z')); });
    afterAll(() => { vi.useRealTimers(); });

    for (const [name, data] of Object.entries(FIXTURES)) {
        it(name, () => {
            expect(computeRiskScores(data)).toMatchSnapshot();
        });
    }

    it('respeta lo que el médico marcó a mano (risk_overrides)', () => {
        const base = FIXTURES['infarto hace 2 meses, cirugía urgente'];
        const auto = computeRiskScores(base);
        const manual = computeRiskScores({ ...base, risk_overrides: { lee_ischem: false } } as VPOData);
        // Quitar a mano el criterio de cardiopatía isquémica debe bajar la clase de Lee
        expect(manual.lee).not.toBe(auto.lee);
    });

    it('no toca los METs si el médico los capturó a mano', () => {
        const base = FIXTURES['adulto joven sano, cirugía menor'];
        const out = computeRiskScores({ ...base, mets_method: 'manual' } as VPOData);
        expect('mets_estimated' in out).toBe(false);
    });
});
