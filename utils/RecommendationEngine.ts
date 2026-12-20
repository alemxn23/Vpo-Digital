import { VPOData, SelectedMed } from '../types';
import { getMedicationRecommendation, getSurgicalBleedingRisk } from '../custom_services/PharmacologyEngine';

class RulesEngine {
    pre: string[] = [];
    trans: string[] = [];
    post: string[] = [];

    addPre(rule: string) {
        if (!this.pre.includes(rule)) this.pre.push(rule);
    }
    addTrans(rule: string) {
        if (!this.trans.includes(rule)) this.trans.push(rule);
    }
    addPost(rule: string) {
        if (!this.post.includes(rule)) this.post.push(rule);
    }
}

export const generateRecommendations = (data: VPOData): {
    plan_pre: string;
    plan_trans: string;
    plan_post: string;
} => {
    const rules = new RulesEngine();

    // ============================================================================
    // 1. AYUNO Y VIA AEREA
    // ============================================================================
    if (data.esUrgencia) {
        rules.addPre("Cirugía de urgencia: ayuno no garantizado. Informar al equipo anestésico el riesgo de estómago lleno.");
    } else {
        rules.addPre("Ayuno estándar: líquidos claros hasta 2 horas antes; sólidos 6 a 8 horas antes (según protocolo del servicio de anestesiología).");
    }

    if (data.diabetes) {
        rules.addPre("Paciente diabético: Restringir carga preoperatoria de carbohidratos. Programar cirugía a primera hora del día de ser posible.");
    }

    // ============================================================================
    // 2. RIESGO NEFROLOGICO Y FLUIDOS
    // ============================================================================
    if (data.tfg && data.tfg < 60) {
        const severity = data.tfg < 30 ? "severo" : "moderado";
        rules.addPre(`Ajustar dosis de fármacos de excreción renal por TFG calculada de ${data.tfg.toFixed(1)} ml/min (deterioro ${severity}). Evitar uso de medios de contraste iodados y AINEs.`);
        rules.addTrans(`Paciente con TFG de ${data.tfg.toFixed(1)} ml/min (${severity}): se sugiere evitar hipotensión sostenida (PAM > 65 mmHg), nefrotóxicos y medio de contraste; vigilancia estricta de diuresis.`);
        rules.addPost("Monitorear creatinina sérica y volumen urinario postoperatorio.");
    }

    // ============================================================================
    // 3. RIESGO CARDIOVASCULAR
    // ============================================================================
    if (data.icc || data.cardiopatiaIsquemica || data.cardio_stent) {
        rules.addTrans("Riesgo cardiovascular aumentado: se sugiere evitar hipotensión sostenida (descenso de PAM > 20% de la basal) y taquicardia; monitorización electrocardiográfica con análisis del segmento ST.");

    }

    // ACC/AHA 2024 y ESC 2022: con TA ≥ 180/110 valorar diferir la cirugía electiva. CAMBIO CLÍNICO: revisar.
    const sys = data.taSistolica || 0;
    const dia = data.taDiastolica || 0;
    if (!data.esUrgencia && (sys >= 180 || dia >= 110)) {
        rules.addPre(`TA ${sys}/${dia} mmHg (180/110 o más): valorar diferir la cirugía electiva hasta controlarla; meta menor de 140/90 mmHg.`);
    } else if (data.hta_control === 'descontrolada' || sys > 160) {
        rules.addPre("Hipertensión descontrolada: optimizar el control antes de la cirugía. Meta menor de 140/90 mmHg.");
    }

    if (data.arritmias) {
        rules.addPre("Arritmia basal: Evaluar necesidad de corrección hidroelectrolítica preoperatoria (K+, Mg2+).");
        rules.addTrans("Arritmia basal: se sugiere monitorización continua del ritmo durante el procedimiento y en recuperación.");
    }

    // ============================================================================
    // 3b. LABORATORIOS FUERA DE RANGO: solo lo anormal, con una acción concreta
    // ============================================================================
    labFindings(data).forEach((t) => rules.addPre(t));

    // ============================================================================
    // 4. MANEJO FARMACOLOGICO
    // ============================================================================
    // La conducta por fármaco vive en `medicationPlan()` (conciliación). Antes se
    // copiaba aquí también y cada fármaco salía dos veces en el plan, la nota y el PDF.
    (data.selectedMeds || []).forEach((med: SelectedMed) => {
        if (med.isSteroid && med.isChronic) {
            rules.addTrans(`[${med.name.toUpperCase()}] Uso crónico de corticoide: administrar dosis de estrés con hidrocortisona intravenosa según la pauta de la conciliación de medicamentos.`);
        }
    });

    if (data.diabetes && data.usaInsulina) {
        rules.addPre("Uso de Insulina: Ajustar dosis basal a administrar la noche previa (75-80% de dosis habitual). Suspender bolos preprandiales matutinos el día de la cirugía.");
        rules.addTrans("Paciente insulinodependiente: meta glucémica perioperatoria de 140-180 mg/dL; se sugiere glucemia capilar cada 1-2 horas durante el procedimiento.");
    }

    if (data.alergicos && data.alergicosDetalle) {
        rules.addPre(`Alerta por Alergia conocida: ${data.alergicosDetalle}. Evitar administración absoluta e indicar en expediente clínico.`);
    }

    // ============================================================================
    // 4b. PLAN DE REINICIO POSOPERATORIO (a cargo de medicina interna)
    // ============================================================================
    if (data.selectedMeds && data.selectedMeds.length > 0) {
        const bleedingRisk = getSurgicalBleedingRisk(data);
        const highBleed = bleedingRisk === 'high';
        const stentRecent = !!data.cardio_stent;

        data.selectedMeds.forEach((med: SelectedMed) => {
            const rec = getMedicationRecommendation(med, data);
            const name = med.name.toUpperCase();

            if (med.isAnticoagulant && med.anticoagType === 'DOAC') {
                rules.addPost(`[${name}] Reiniciar ${highBleed ? '48-72 horas' : '24 horas'} después de la cirugía una vez asegurada la hemostasia, a la dosis habitual sin carga. Mientras tanto, tromboprofilaxis con HBPM a dosis profiláctica si el riesgo tromboembólico lo justifica.`);
            } else if (med.isAnticoagulant && med.anticoagType === 'AVK') {
                rules.addPost(`[${name}] Reiniciar la noche de la cirugía o a las 24 horas a la dosis habitual (sin carga).${rec.bridgeRequired ? ' Continuar puente con HBPM terapéutica desde 48-72 horas (según hemostasia) hasta INR en rango.' : ''}`);
            } else if (med.isAnticoagulant && med.anticoagType === 'HBPM') {
                rules.addPost(`[${name}] Reiniciar dosis terapéutica a las ${highBleed ? '48-72' : '24'} horas con hemostasia asegurada; dosis profiláctica puede reanudarse a las 12-24 horas.`);
            } else if (med.category === 'Antiagregante' && rec.action === 'stop') {
                rules.addPost(`[${name}] Reiniciar 24-72 horas después según hemostasia${stentRecent ? ', con dosis de carga por portador de stent' : ''}.`);
            } else if (med.category === 'Antiagregante' && med.id === 'asa') {
                rules.addPost(`[${name}] Continuar sin interrupción; si se omitió alguna dosis, reanudar en cuanto exista hemostasia (< 24 horas).`);
            } else if (med.category === 'iSGLT2') {
                rules.addPost(`[${name}] Reiniciar al reanudar la dieta oral normal y descartar cetoacidosis (típicamente 24-48 horas después).`);
            } else if (med.id === 'metf') {
                rules.addPost(`[${name}] Reiniciar con dieta oral y función renal estable (creatinina de control); posponer si hubo contraste o hipoperfusión.`);
            } else if (med.atcCode?.startsWith('C09') && rec.action === 'stop') {
                rules.addPost(`[${name}] Reiniciar en cuanto haya estabilidad hemodinámica y tolerancia a la vía oral, idealmente antes de 48 horas.`);
            }
        });
    }

    // ============================================================================
    // 4c. VIGILANCIA DE LESIÓN MIOCÁRDICA POSOPERATORIA (MINS) — ACC/AHA 2024 / ESC 2022
    // ============================================================================
    const highRiskSurgery = data.capB_cxMayor || ['aortic', 'vascular', 'thoracic', 'intracranial', 'cardiac', 'amputation'].includes(data.gupta_surgical_site);
    const rcriElevated = data.lee === 'II' || data.lee === 'III' || data.lee === 'IV';
    // ESC 2022: NT-proBNP ≥300 pg/mL o BNP ≥92 pg/mL antes de cirugía → mayor riesgo, vigilar MINS
    const natriureticElevated = (data.ntprobnp || 0) >= 300 || (data.bnp || 0) >= 92;
    const cardiacRisk = data.cardiopatiaIsquemica || data.icc || data.cardio_stent || rcriElevated || natriureticElevated || (data.edad >= 65 && highRiskSurgery);
    if (cardiacRisk) {
        rules.addPost("Vigilancia de lesión miocárdica posoperatoria (MINS): troponina de alta sensibilidad basal y a las 24 y 48 horas aunque el paciente esté asintomático; ECG de 12 derivaciones ante elevación o síntomas. Valoración por medicina interna/cardiología si hay elevación.");
    }

    // ============================================================================
    // 5. TROMBOPROFILAXIS (Caprini)
    // ============================================================================
    const caprini = data.caprini || 0;
    
    // Renal adjustment for thromboprophylaxis
    const isRenalFailure = data.tfg && data.tfg < 30;
    const heparinaRenalStr = isRenalFailure ? "Heparina No Fraccionada 5000 UI SC c/12h (por falla renal)" : "Enoxaparina 40 mg SC c/24h";

    if (caprini >= 5) {
        rules.addPost(`Iniciar profilaxis antitrombótica dual (Mecánica + Farmacológica): Compresión Neumática Intermitente y ${heparinaRenalStr} por riesgo tromboembólico alto (Escala Caprini >= 5).`);
    } else if (caprini >= 3) {
        rules.addPost(`Iniciar profilaxis antitrombótica: ${heparinaRenalStr} por riesgo tromboembólico moderado (Escala Caprini 3-4).`);
    } else if (caprini === 2) {
        rules.addPost(`Profilaxis antitrombótica mecánica: Utilizar Medias de Compresión Graduada o Compresión Neumática Intermitente (Escala Caprini 2). No requiere heparina.`);
    } else {
        rules.addPost("Estimular deambulación temprana en el postoperatorio (Riesgo tromboembólico bajo, Escala Caprini 0-1).");
    }

    // ============================================================================
    // 6. PROFILAXIS ANTIMICROBIANA Y OTROS POST
    // ============================================================================
    const penicillinAllergy = data.alergicos && (data.alergicosDetalle || '').toLowerCase().includes('penicilina');
    // Metas perioperatorias en una sola línea (antes: casilla "Aplicar metas" y franja aparte).
    // Transfusión: AABB 2023 (JAMA 2023;330:1892): Hb < 7 g/dL; < 8 con enfermedad cardiovascular
    // previa u ortopedia; < 7.5 en cirugía cardiaca. CAMBIO CLÍNICO: revisar.
    const cvPrevia = data.icc || data.cardiopatiaIsquemica || data.cardio_stent || data.evc || data.valvulopatia;
    const ortopedia = ['orthopedic', 'spine'].includes(data.gupta_surgical_site);
    const umbralHb = data.gupta_surgical_site === 'cardiac' ? '7.5' : (cvPrevia || ortopedia) ? '8' : '7';
    const metaGlu = data.diabetes ? 'glucosa 140-180 mg/dL' : 'glucosa menor de 180 mg/dL';
    rules.addTrans(`Metas: PAM dentro del 20% de la basal (65 mmHg o más), ${metaGlu}, transfundir solo con Hb menor de ${umbralHb} g/dL si está estable, uresis de 0.5 ml/kg/h o más.`);

    if (penicillinAllergy) {
        rules.addTrans("Alergia a penicilina: evitar betalactámicos en la profilaxis antimicrobiana (alternativas habituales: clindamicina ± gentamicina, o vancomicina según protocolo).");
    } else {
        rules.addTrans("Profilaxis antimicrobiana y su re-dosificación conforme al protocolo del servicio quirúrgico.");
    }

    rules.addPost("Analgesia multimodal ahorradora de opioides según protocolo del servicio, con evaluación por escala visual análoga (EVA).");

    // FORMATTING RESULTS
    const formatBulletPoints = (items: string[]) => {
        return items.length > 0 ? items.map(t => `- ${t}`).join('\n') : '- Sin recomendaciones específicas para esta fase basándose en los datos actuales.';
    };

    return {
        plan_pre: formatBulletPoints(rules.pre),
        plan_trans: formatBulletPoints(rules.trans),
        plan_post: formatBulletPoints(rules.post),
    };
};


const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/**
 * Laboratorios y signos fuera de rango, cada uno con su acción. Una sola fuente para
 * el plan, la nota y el PDF (antes había avisos en la pantalla y otros distintos en el PDF).
 */
export const labFindings = (data: VPOData): string[] => {
    const out: string[] = [];
    const k = data.k || 0;
    const na = data.na || 0;
    const hb = data.hb || 0;
    const plaq = data.plaquetas || 0;
    const inr = data.inr || 0;
    const glu = data.glucosaCentral || data.glucosaCapilar || 0;
    const sat = data.sato2 || 0;
    const fc = data.fc || 0;
    const takesAnticoag = (data.selectedMeds || []).some((m) => m?.isAnticoagulant);

    if (k > 0 && k < 3.5) out.push(`K+ ${fmt(k)} mEq/L: reponer potasio antes de la cirugía${k < 3 ? ' (riesgo de arritmia)' : ''}.`);
    if (k > 5.5) out.push(`K+ ${fmt(k)} mEq/L: corregir hipercalemia y tomar ECG antes de la cirugía.`);
    if (na > 0 && (na < 130 || na > 150)) out.push(`Na+ ${fmt(na)} mEq/L: corregir de forma gradual antes de cirugía electiva.`);
    if (hb > 0 && hb < 10) out.push(`Hb ${fmt(hb)} g/dL: estudiar y tratar la anemia antes de cirugía electiva (hierro si hay ferropenia); reservar hemoderivados.`);
    // Plaquetas: el campo se captura en unidades (p. ej. 150000) o en miles (150).
    const plaqMiles = plaq > 1000 ? plaq / 1000 : plaq;
    if (plaqMiles > 0 && plaqMiles < 50) out.push(`Plaquetas ${fmt(plaqMiles)} mil: riesgo alto de sangrado; valorar transfusión para llegar a 50 mil o más en cirugía mayor.`);
    else if (plaqMiles > 0 && plaqMiles < 100) out.push(`Plaquetas ${fmt(plaqMiles)} mil: vigilar sangrado; evitar bloqueo neuroaxial si son menos de 80 mil.`);
    if (inr >= 1.5 && !takesAnticoag) out.push(`INR ${fmt(inr)} sin anticoagulante: buscar la causa (hepatopatía, vitamina K) antes de la cirugía.`);
    if (glu > 180) out.push(`Glucosa ${fmt(glu)} mg/dL: controlar antes de la cirugía; meta perioperatoria 140-180 mg/dL.`);
    if (sat > 0 && sat < 90) out.push(`SatO2 ${fmt(sat)}%: estudiar la causa y optimizar la función respiratoria antes de cirugía electiva.`);
    if (fc > 100) out.push(`FC ${fmt(fc)} lpm: investigar la causa de la taquicardia antes de la cirugía.`);
    if (data.ecg_bloqueo === '3er_Grado') out.push('Bloqueo AV completo en el ECG: valoración por cardiología para marcapasos antes de cirugía electiva.');
    if (data.ecg_bloqueo === 'Mobitz_II') out.push('Bloqueo Mobitz II en el ECG: valoración por cardiología (marcapasos temporal).');
    if (data.ecg_isquemia) out.push('Datos de isquemia en el ECG: valoración por cardiología antes de cirugía electiva.');
    return out;
};

export type MedPlanLine = { name: string; action: 'stop' | 'adjust' | 'continue'; text: string; overridden: boolean };

/**
 * Conciliación de medicamentos: una línea por fármaco. La conducta se recalcula con los
 * datos actuales del paciente (TFG, stent, cirugía), salvo que el médico la haya cambiado
 * a mano en el paso de medicamentos: entonces se respeta su elección y su indicación.
 */
export const medicationPlan = (data: VPOData): MedPlanLine[] =>
    (data.selectedMeds || []).map((med: SelectedMed) => {
        const rec = getMedicationRecommendation(med, data);
        const stored = (med.action || rec.action) as MedPlanLine['action'];
        const overridden = !!med.action && med.action !== rec.action;
        if (overridden) {
            return { name: med.name, action: stored, text: (med.instructions || '').trim(), overridden };
        }
        const instr = (rec.instructions || '').trim().replace(/\.+$/, '');
        const rationale = (rec.rationale || '').trim().replace(/\.+$/, '');
        const showRationale = rationale && !/^Protocolo estándar$/i.test(rationale);
        return {
            name: med.name,
            action: rec.action as MedPlanLine['action'],
            text: `${instr}.${showRationale ? ` Motivo: ${rationale}.` : ''}`,
            overridden,
        };
    });
