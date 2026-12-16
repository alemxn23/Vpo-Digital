import { VPOData } from '../types';
import { cardioPathway } from '../features/vpo/cardioPathway';

/**
 * Motor de escalas de riesgo perioperatorio (Lee, Caprini, ASA, Goldman, Detsky,
 * Gupta, NSQIP, VRC, CHA2DS2-VASc, HAS-BLED, STOP-Bang, Khorana, Vienna CATS, METs).
 *
 * Es el mismo cálculo que antes vivía dentro del useEffect de RiskScales.tsx,
 * movido sin cambios clínicos a una función pura para poder probarlo.
 * Lee solo el estado del formulario que recibe y devuelve los campos calculados.
 */
// --- HELPER: Month Diff ---
export const getMonthsDiff = (dateString: string) => {
    if (!dateString) return 999;
    const now = new Date();
    const event = new Date(dateString);
    let months = (now.getFullYear() - event.getFullYear()) * 12;
    months -= event.getMonth();
    months += now.getMonth();
    return months <= 0 ? 0 : months;
};

// --- HELPER: Week Diff ---
export const getWeeksDiff = (dateString: string) => {
    if (!dateString) return 999;
    const now = new Date().getTime();
    const event = new Date(dateString).getTime();
    const diffInDays = (now - event) / (1000 * 3600 * 24);
    return diffInDays / 7;
};

export const parse = (val: any) => {
    const n = parseFloat(val);
    return isNaN(n) ? 0 : n;
};

export function computeRiskScores(data: VPOData): Partial<VPOData> {
    const out: Partial<Record<keyof VPOData, unknown>> = {};
    const set = (key: keyof VPOData, value: unknown) => { out[key] = value; };
    const overrides: Record<string, boolean> = (data.risk_overrides as Record<string, boolean>) || {};


    // --- 0. PRE-CALCULATE FLAGS ---
    const monthsPostIAM = data.cardiopatiaIsquemica && data.cardio_tipo_evento === 'iam' ? getMonthsDiff(data.cardio_fecha_evento) : 999;
    const isIAMReciente = monthsPostIAM < 6;
    const isIAMAntiguo = monthsPostIAM >= 6 && monthsPostIAM < 999;

    const isAnginaInestable = data.cardiopatiaIsquemica && data.cardio_tipo_evento === 'angina_inestable';
    const isEstenosisSevera = (data.valvulopatia && data.valvula_afectada === 'aortica' && data.valvula_patologia === 'estenosis' && data.valvula_severidad === 'severa') || data.exploracion_estenosis_aortica || data.eco_valvulopatia === 'estenosis_aortica_severa';

    const isSato2Critica = data.sato2 > 0 && data.sato2 < 90;
    const isNaCritico = data.na > 0 && (data.na < 130 || data.na > 150);
    const isTACritica = data.taSistolica > 0 && (data.taSistolica < 90 || data.taSistolica > 170);
    const isFCCritica = data.fc > 0 && (data.fc < 50 || data.fc > 110);

    const weeksPostEAP = data.icc && data.icc_historia_eap ? getWeeksDiff(data.icc_fecha_eap) : 999;
    const isEAPAgudo = weeksPostEAP < 1;
    const monthsPostEVC = data.evc ? getMonthsDiff(data.evc_fecha) : 999;
    const isEVCAgudo = monthsPostEVC < 1;

    const malEstadoGeneral = (data.k && data.k < 3) || (parse(data.creatinina) > 3) || (data.urea > 50) || isSato2Critica || isNaCritico || isTACritica || isFCCritica || data.hepatopatia || data.capA_reposo;

    set('flag_iam_reciente', isIAMReciente);
    set('flag_angina_inestable', isAnginaInestable);
    set('flag_estenosis_aortica_severa', isEstenosisSevera);
    set('flag_eap_agudo', isEAPAgudo);
    set('flag_evc_agudo', isEVCAgudo);

    const getVal = (key: string, auto: boolean) => {
        if (overrides && overrides[key] !== undefined) return overrides[key];
        return auto;
    };

    // --- 1. Lee (RCRI) ---
    let leePoints = 0;
    // High-risk surgery criterion — from Gabinete incision site
    if (getVal('lee_cx_high', data.capB_cxMayor || data.ariscat_incision === 'abdominal_sup' || data.ariscat_incision === 'intratoracica')) leePoints++;
    // Ischemic heart disease: history OR ECG evidence (LBBB, ischemia pattern)
    if (getVal('lee_ischem', data.cardiopatiaIsquemica || data.capA_iam || data.ecg_isquemia || data.ecg_brihh_completo)) leePoints++;
    // Heart failure: history OR physical OR echo FEVI
    if (getVal('lee_icc', data.icc || data.exploracion_s3 || data.exploracion_ingurgitacion || data.exploracion_estertores || (data.eco_fevi && data.eco_fevi < 40))) leePoints++;
    // Stroke/TIA/peripheral vascular: history OR focal deficit OR EVC flag
    if (getVal('lee_evc', data.evc || data.capD_evc || data.exploracion_soplo_carotideo)) leePoints++;
    if (getVal('lee_insulin', data.diabetes && data.usaInsulina)) leePoints++;
    if (getVal('lee_renal', data.creatinina > 2.0 || (data.tfg && data.tfg < 60))) leePoints++;

    let leeClass: "I" | "II" | "III" | "IV" = "I";
    if (leePoints === 0) leeClass = "I";
    else if (leePoints === 1) leeClass = "II";
    else if (leePoints === 2) leeClass = "III";
    else if (leePoints >= 3) leeClass = "IV";

    set('lee', leeClass);

    // --- 2. Caprini ---
    let capPoints = 0;
    const age = parse(data.edad);
    if (age >= 75) capPoints += 3;
    else if (age >= 61) capPoints += 2;
    else if (age >= 41) capPoints += 1;
    if (parse(data.imc) > 25) capPoints += 1;

    if (data.capA_cxMenor) capPoints += 1;
    if (data.capA_cxMayorAnt) capPoints += 1;
    if (data.capA_varices) capPoints += 1;
    if (data.capA_eii) capPoints += 1;
    if (isIAMReciente || isIAMAntiguo || data.ecg_isquemia) capPoints += 1; // ECG ischemia also counts
    if (data.neumopatia || data.capA_epoc) capPoints += 1;
    if (data.capA_reposo) capPoints += 1;
    if (data.exploracion_edema) capPoints += 1;
    if (data.capB_cxMayor) capPoints += 2;
    if (data.capB_laparoscopia) capPoints += 2;
    if (data.capB_confinado) capPoints += 2;
    if (data.capB_ferula) capPoints += 2;
    if (data.capB_cancer) capPoints += 2;
    if (data.capB_cateter) capPoints += 2;
    if (data.capC_historiaTVP) capPoints += 3;
    if (data.capC_historiaFam) capPoints += 3;
    if (data.capC_leiden) capPoints += 3;
    if (data.capC_lupico) capPoints += 3;
    if (data.capC_hit) capPoints += 3;
    if (isEVCAgudo) capPoints += 5;
    else if (data.evc) capPoints += 1;
    if (data.capD_artroplastia) capPoints += 5;
    if (data.capD_fxCadera) capPoints += 5;
    if (data.capD_trauma) capPoints += 5;

    set('caprini', capPoints);

    // --- 3. ASA Autopuntaje ---
    let asaBase: "I" | "II" | "III" | "IV" = "I";
    if (data.tabaquismo || (parse(data.imc) > 30 && parse(data.imc) < 40) || (data.hta && data.hta_control === 'controlada') || (data.diabetes && !data.usaInsulina)) asaBase = "II";
    if (parse(data.imc) >= 40 || data.enfRenalCronica || data.neumopatia || (data.icc && data.icc_nyha !== 'IV') || isIAMAntiguo || (data.hta && data.hta_control === 'descontrolada') || data.erc_dialisis) asaBase = "III";
    if (isIAMReciente || (data.icc && data.icc_nyha === 'IV') || isAnginaInestable || isEstenosisSevera || monthsPostEVC < 3 || data.hepato_child === 'C' || data.erc_estadio === 'G5') asaBase = "IV";

    // Override Logic
    let finalASA = data.asa_manual_class ? (data.asa_manual_class as any) : asaBase;
    if (data.esUrgencia && !finalASA.includes('-E')) finalASA = `${finalASA}-E`;

    set('asa', finalASA);

    // --- 4. GOLDMAN ---
    let goldmanPoints = 0;
    // S3/JVD/Rales — any sign of cardiac decompensation
    if (getVal('gold_s3', data.exploracion_s3 || data.exploracion_ingurgitacion || data.exploracion_estertores || (data.icc && (data.icc_nyha === 'IV' || data.icc_evolucion === 'aguda')) || (data.eco_fevi && data.eco_fevi < 40))) goldmanPoints += 11;
    if (getVal('gold_iam', isIAMReciente)) goldmanPoints += 10;
    // Non-sinus rhythm: from history or ECG
    if (getVal('gold_ritmo', (data.arritmias && data.arritmia_tipo !== 'otra') || (data.ecg_ritmo_especifico && data.ecg_ritmo_especifico !== 'Sinusal'))) goldmanPoints += 7;
    // >5 PVCs/min: from history or ECG
    if (getVal('gold_pvc', (data.arritmias && data.arritmia_tipo === 'extrasistoles') || data.ecg_extrasistoles)) goldmanPoints += 7;
    if (getVal('gold_age', parse(data.edad) > 70)) goldmanPoints += 5;
    if (getVal('gold_urg', data.esUrgencia)) goldmanPoints += 4;
    // Severe aortic stenosis: from valve history, physical exam, or echo
    if (getVal('gold_ao', isEstenosisSevera)) goldmanPoints += 3;
    // Poor general condition: labs, vitals, hepatic, bed rest
    if (getVal('gold_gen', malEstadoGeneral)) goldmanPoints += 3;
    // Intraperitoneal/intrathoracic: from Gabinete incision site OR Gupta site
    if (getVal('gold_cx', data.ariscat_incision === 'abdominal_sup' || data.ariscat_incision === 'intratoracica' || ['aortic', 'cardiac', 'thoracic', 'intracranial'].includes(data.gupta_surgical_site || ''))) goldmanPoints += 3;

    let goldmanClass: "I" | "II" | "III" | "IV" = "I";
    if (goldmanPoints >= 26) goldmanClass = "IV";
    else if (goldmanPoints >= 13) goldmanClass = "III";
    else if (goldmanPoints >= 6) goldmanClass = "II";

    set('goldman', goldmanClass);

    // --- 5. DETSKY ---
    let detskyPoints = 0;
    if (getVal('det_iam_rec', isIAMReciente)) detskyPoints += 10;
    else if (getVal('det_iam_ant', isIAMAntiguo)) detskyPoints += 5;
    if (getVal('det_ang_inest', isAnginaInestable)) detskyPoints += 20;
    else if (getVal('det_ang_est', data.cardiopatiaIsquemica && data.cardio_tipo_evento === 'angina_estable')) detskyPoints += 10;
    if (getVal('det_eap', isEAPAgudo)) detskyPoints += 10;
    else if (getVal('det_eap_hist', data.icc_historia_eap)) detskyPoints += 5;
    if (getVal('det_ao', isEstenosisSevera)) detskyPoints += 20;
    // Non-sinus rhythm: from history or ECG (includes high-degree blocks)
    if (getVal('det_ritmo', (data.arritmias && data.arritmia_tipo !== 'otra') || (data.ecg_ritmo_especifico && data.ecg_ritmo_especifico !== 'Sinusal') || (data.ecg_bloqueo as string) === 'Mobitz_II' || (data.ecg_bloqueo as string) === '3er_Grado')) detskyPoints += 5;
    if (getVal('det_gen', malEstadoGeneral)) detskyPoints += 5;
    if (getVal('det_age', parse(data.edad) > 70)) detskyPoints += 5;
    if (getVal('det_urg', data.esUrgencia)) detskyPoints += 10;

    let detskyClass: "I" | "II" | "III" = "I";
    if (detskyPoints >= 31) detskyClass = "III";
    else if (detskyPoints >= 15) detskyClass = "II";

    set('detsky', detskyClass);

    // --- 6. GUPTA ---
    const intercept = -5.31;
    const coeffAge = 0.003 * parse(data.edad);
    const coeffCr = parse(data.creatinina) > 1.5 ? 0.6 : 0;
    let coeffAsa = 0;
    // We use calculated ASA base for Gupta to avoid circular logic
    const asaVal = finalASA ? finalASA.replace('-E', '') : 'I';
    if (asaVal === "II") coeffAsa = 0.11;
    if (asaVal === "III") coeffAsa = 0.69;
    if (asaVal === "IV" || asaVal === "V") coeffAsa = 1.99;

    let coeffFunc = 0;
    if (data.functional_status === 'partial') coeffFunc = 0.65;
    if (data.functional_status === 'total') coeffFunc = 0.88;

    let coeffSite = 0;
    const site = data.gupta_surgical_site || 'other';
    switch (site) {
        case 'anorectal': coeffSite = -1.5; break;
        case 'orthopedic': coeffSite = 0.2; break;
        case 'bariatric': coeffSite = 0.3; break;
        case 'thoracic': coeffSite = 0.9; break;
        case 'cardiac': coeffSite = 1.4; break;
        case 'vascular': coeffSite = 0.9; break;
        case 'aortic': coeffSite = 1.2; break;
        case 'intracranial': coeffSite = 0.9; break;
        case 'other': coeffSite = 0; break;
        default: coeffSite = 0;
    }

    const logit = intercept + coeffAge + coeffCr + coeffAsa + coeffFunc + coeffSite;
    const risk = Math.exp(logit) / (1 + Math.exp(logit));
    const riskPercent = parseFloat((risk * 100).toFixed(1));

    if (!isNaN(riskPercent)) {
        set('gupta', riskPercent);
    }

    // --- 6.5 NSQIP SURGICAL RISK CALCULATOR ---
    // Based on ACS-NSQIP validated logistic regression predictors
    const nsqipIntercept = -5.80;
    const nsqipCoeffAge = 0.010 * parse(data.edad);
    let nsqipCoeffAsa = 0;
    if (asaVal === "III") nsqipCoeffAsa = 0.60;
    if (asaVal === "IV" || asaVal === "V") nsqipCoeffAsa = 1.50;
    let nsqipCoeffFunc = 0;
    if (data.functional_status === 'partial') nsqipCoeffFunc = 0.45;
    if (data.functional_status === 'total') nsqipCoeffFunc = 0.70;
    const nsqipCoeffCr = parse(data.creatinina) > 1.5 ? 0.40 : 0;
    const nsqipCoeffDm = data.diabetes ? 0.25 : 0;
    const nsqipCoeffCopd = data.neumopatia ? 0.55 : 0;
    const nsqipCoeffEmerg = data.esUrgencia ? 0.90 : 0;
    const nsqipCoeffObesity = parse(data.imc) >= 40 ? 0.30 : 0;
    const nsqipCoeffCardiac = (data.icc || isIAMReciente || isIAMAntiguo) ? 0.35 : 0;
    let nsqipCoeffSite = 0;
    switch (site) {
        case 'bariatric': nsqipCoeffSite = -0.15; break;
        case 'thoracic': nsqipCoeffSite = 0.80; break;
        case 'aortic': nsqipCoeffSite = 0.80; break;
        case 'vascular': nsqipCoeffSite = 0.65; break;
        case 'cardiac': nsqipCoeffSite = 1.10; break;
        case 'intracranial': nsqipCoeffSite = 0.70; break;
        case 'amputation': nsqipCoeffSite = 0.50; break;
        default: nsqipCoeffSite = 0;
    }
    const nsqipLogit = nsqipIntercept + nsqipCoeffAge + nsqipCoeffAsa + nsqipCoeffFunc +
        nsqipCoeffCr + nsqipCoeffDm + nsqipCoeffCopd + nsqipCoeffEmerg +
        nsqipCoeffObesity + nsqipCoeffCardiac + nsqipCoeffSite;
    const nsqipRisk = Math.exp(nsqipLogit) / (1 + Math.exp(nsqipLogit));
    const nsqipPercent = parseFloat((nsqipRisk * 100).toFixed(1));
    let nsqipRiesgo = "Bajo";
    if (nsqipPercent >= 10) nsqipRiesgo = "Alto";
    else if (nsqipPercent >= 3) nsqipRiesgo = "Moderado";
    if (!isNaN(nsqipPercent)) {
        set('nsqip_total', nsqipPercent);
        set('nsqip_riesgo', nsqipRiesgo);
    }

    // --- 6.1 VRC SCORE (Vascular Only) ---
    if (['vascular', 'aortic', 'amputation'].includes(site)) {
        let vrcPoints = 0;
        if (parse(data.edad) >= 70) vrcPoints += 2;
        if (data.neumopatia || data.vrc_epoc) vrcPoints += 2; // COPD
        if (parse(data.creatinina) > 1.8) vrcPoints += 2;
        if (data.cardiopatiaIsquemica || isIAMAntiguo || isIAMReciente) vrcPoints += 2; // CAD
        if (data.icc) vrcPoints += 3; // CHF
        if (data.diabetes && data.usaInsulina) vrcPoints += 1; // DM Insulin
        if (data.vrc_beta_blocker) vrcPoints += 1; // Preop BB

        set('vrc_total', vrcPoints);

        // Set Risk Interpretation
        let vrcRisk = "Bajo";
        if (vrcPoints >= 7) vrcRisk = "Alto (>8% Mortalidad)";
        else if (vrcPoints >= 4) vrcRisk = "Moderado (4-8% Mortalidad)";
        else vrcRisk = "Bajo (<4% Mortalidad)";

        set('vrc_riesgo', vrcRisk);

    } else {
        set('vrc_total', -1);
        set('vrc_riesgo', '');
    }

    // --- 7. CHA2DS2-VASc ---
    let chaPoints = 0;
    // C - Congestive HF (IC, S3, Engorgement, Rales, LVEF < 40%)
    const hasCongestion = data.icc || data.exploracion_s3 || data.exploracion_ingurgitacion || data.exploracion_estertores || (data.eco_fevi && data.eco_fevi < 40);
    if (hasCongestion) chaPoints += 1;

    if (data.hta) chaPoints += 1; // H
    if (parse(data.edad) >= 75) chaPoints += 2; // A2
    if (data.diabetes) chaPoints += 1; // D

    // S2 - Stroke/TIA/Thromboembolism (EVC, Focal deficit, Carotid bruits)
    const hasStrokeHistory = data.evc || isEVCAgudo || data.exploracion_soplo_carotideo || data.evc_secuelas;
    if (hasStrokeHistory) chaPoints += 2;

    // V - Vascular Disease (Prior MI, PAD, Aortic plaque/stenosis)
    const hasVascularDisease = data.cardiopatiaIsquemica || isIAMReciente || isIAMAntiguo || isEstenosisSevera || data.exploracion_estenosis_aortica;
    if (hasVascularDisease) chaPoints += 1;

    if (parse(data.edad) >= 65 && parse(data.edad) < 75) chaPoints += 1; // A
    // CHA₂DS₂-VA (ESC 2024 de FA): mismo puntaje sin el punto por sexo femenino.
    set('cha2ds2va', chaPoints);

    if (data.genero === 'Fem') chaPoints += 1; // Sc

    set('cha2ds2vasc', chaPoints);

    // --- 8. HAS-BLED ---
    let hasbledPoints = 0;
    if (data.hta && data.hta_control === 'descontrolada') hasbledPoints += 1;
    if (parse(data.creatinina) > 2.26 || data.erc_dialisis || data.erc_estadio === 'G4' || data.erc_estadio === 'G5' || (data.tfg && data.tfg < 60)) hasbledPoints += 1;
    if (data.hepatopatia || data.hepato_child === 'B' || data.hepato_child === 'C') hasbledPoints += 1;
    if (data.evc) hasbledPoints += 1;
    if (data.coagulopatia || data.inr > 1.2 || data.hasbled_inr_labil) hasbledPoints += 1;
    if (parse(data.edad) > 65) hasbledPoints += 1;
    if (data.tabaquismo || data.hasbled_alcohol) hasbledPoints += 1;

    set('hasbled', hasbledPoints);

    // --- 9. STOP-BANG ---
    let sbPoints = 0;
    if (data.stopBang_snoring) sbPoints += 1;
    if (data.stopBang_tired) sbPoints += 1;
    if (data.stopBang_observed) sbPoints += 1;
    if (data.stopBang_neck) sbPoints += 1;
    if (data.hta) sbPoints += 1;
    if (parse(data.imc) > 35) sbPoints += 1;
    if (parse(data.edad) > 50) sbPoints += 1;
    if (data.genero === 'Masc') sbPoints += 1;

    set('stopbang_total', sbPoints);

    // --- Risk Interpretation for STOP-BANG logic update directly
    let sbRisk = sbPoints >= 5 ? "Alto" : sbPoints >= 3 ? "Intermedio" : "Bajo";
    // Override if OSA is already diagnosed
    if (data.diagnosed_osa || data.neumo_tipo === 'saohs') {
        sbRisk = "Alto (Dx Previo)";
    }

    set('stopbang_risk', sbRisk);

    // --- 10. KHORANA SCALE (VTE in Cancer) ---
    let khoranaPoints = 0;
    const siteSitio = data.cancer_tipo_sitio;

    // Site of Cancer
    if (["estomago", "pancreas"].includes(siteSitio)) khoranaPoints += 2;
    else if (["pulmon", "linfoma", "ginecologico", "vejiga", "testicular"].includes(siteSitio)) khoranaPoints += 1;

    // Labs
    if (parse(data.plaquetas) >= 350000) khoranaPoints += 1;
    if (parse(data.hb) < 10) khoranaPoints += 1; // Assuming anemia or EPO use
    if (parse(data.leucocitos) > 11000) khoranaPoints += 1;
    if (parse(data.imc) >= 35) khoranaPoints += 1;

    set('khorana_total', khoranaPoints);

    let khoranaRisk: "Bajo" | "Intermedio" | "Alto" | "" = "";
    if (data.cancer_activo) {
        if (khoranaPoints >= 3) khoranaRisk = "Alto";
        else if (khoranaPoints >= 1) khoranaRisk = "Intermedio";
        else khoranaRisk = "Bajo";
    }
    set('khorana_riesgo', khoranaRisk);

    // --- 11. VIENNA CATS SCORE (ESMO 2024) ---
    let viennaPoints = -1;
    let viennaRisk = "";

    if (data.cancer_activo) {
        let siteScore = 0;
        const site = data.cancer_tipo_sitio;

        // Level 2: Very High
        if (['estomago', 'pancreas', 'snc'].includes(site)) siteScore = 2;
        // Level 1: High
        else if (['pulmon', 'linfoma', 'ginecologico', 'vejiga', 'testicular', 'colorectal', 'esofago', 'rinon', 'sarcoma', 'cabeza_cuello'].includes(site)) siteScore = 1;
        // Level 0: Low/Reference (Breast, Prostate, Other)

        // D-dimer conversion: ng/mL -> ug/mL
        const ddimerUg = data.ddimer / 1000;
        const logDdimer = Math.log2(ddimerUg + 1);

        // Formula
        const preIndex = (0.6709 * siteScore) + (0.2793 * logDdimer);
        const hazard = Math.exp(preIndex);

        // Baseline Survival at 6 months (0.97863) -> 1 - S0^hazard
        const riskDecimal = 1 - Math.pow(0.97863, hazard);
        const riskPercent = riskDecimal * 100;

        viennaPoints = parseFloat(riskPercent.toFixed(1));

        if (viennaPoints >= 8) viennaRisk = "Alto (Considerar Tromboprofilaxis)";
        else viennaRisk = "Bajo / Intermedio";

        set('vienna_cats_total', viennaPoints);
        set('vienna_cats_risk', viennaRisk);
    } else {
        set('vienna_cats_total', 0);
        set('vienna_cats_risk', "");
    }

    // --- 12. METs (Functional Capacity) ---
    let suggestedMets = 4; // Default: can climb stairs (independent)
    if (data.functional_status === 'partial') suggestedMets = 3;
    if (data.functional_status === 'total') suggestedMets = 1;

    // Penalties based on comorbidities
    if (data.icc && (data.icc_nyha === 'III' || data.icc_nyha === 'IV')) suggestedMets = Math.min(suggestedMets, 3);
    if (data.neumo_o2) suggestedMets = Math.min(suggestedMets, 2);
    if (isIAMReciente || isEVCAgudo) suggestedMets = Math.min(suggestedMets, 2);
    if (data.capA_reposo) suggestedMets = 1; // Bedridden/Prolonged rest

    // Only update if not explicitly manual
    if (data.mets_method !== 'manual') {
        set('mets_estimated', suggestedMets);
    }

    // --- 13. Ruta cardiovascular ESC 2022 / ACC/AHA 2024: se guarda con la VPO para análisis ---
    const ruta = cardioPathway({ ...data, ...(out as Partial<VPOData>) });
    set('esc_riesgo_cx_calc', ruta.riesgoCx);
    set('cardio_conducta', ruta.conducta);

    return out as Partial<VPOData>;
}
