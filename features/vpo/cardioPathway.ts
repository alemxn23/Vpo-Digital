import { VPOData } from '../../types';

/**
 * Ruta cardiovascular preoperatoria (perfil Cardiología).
 * Fuentes:
 *  - Halvorsen S, et al. 2022 ESC Guidelines on cardiovascular assessment and management
 *    of patients undergoing non-cardiac surgery. Eur Heart J 2022;43:3826-3924.
 *  - Thompson A, et al. 2024 AHA/ACC/ACS/ASNC/HRS/SCA/SCCT/SCMR/SVM Guideline for
 *    Perioperative Cardiovascular Management for Noncardiac Surgery. Circulation 2024;150:e351-e442.
 * No cambia ninguna escala: lee lo que ya se capturó y propone qué estudios pide la guía.
 * CAMBIO CLÍNICO NUEVO: pendiente de revisión del Dr. Alemán.
 */

export type EscRiesgoCx = 'bajo' | 'intermedio' | 'alto';
export type CapacidadFuncional = 'adecuada' | 'pobre' | 'no_evaluada';
export type Conducta = 'proceder' | 'completar' | 'diferir';

export interface EstudioIndicado {
  id: 'ecg' | 'np' | 'tn_basal' | 'tn_post' | 'eco' | 'estres' | 'cied';
  texto: string;
  /** Clase de recomendación y guía, para mostrar al lado. */
  fuente: string;
  /** true si el dato ya está capturado en la VPO. */
  hecho: boolean;
}

export interface CardioPathway {
  riesgoCx: EscRiesgoCx;
  riesgoCxAuto: boolean;
  capacidad: CapacidadFuncional;
  npElevado: boolean | null; // null = no medido
  condicionActiva: string[];
  estudios: EstudioIndicado[];
  conducta: Conducta;
  conductaTexto: string;
}

/** Riesgo quirúrgico ESC 2022 (tabla 4) a partir del sitio de Gupta: bajo <1%, intermedio 1-5%, alto >5% de muerte cardiovascular/IAM a 30 días. */
const RIESGO_POR_SITIO: Record<string, EscRiesgoCx> = {
  aortic: 'alto', vascular: 'alto', amputation: 'alto', cardiac: 'alto',
  thoracic: 'intermedio', intestinal: 'intermedio', biliary: 'intermedio', bariatric: 'intermedio',
  intracranial: 'intermedio', orthopedic: 'intermedio', spinal: 'intermedio', urologic: 'intermedio',
  ent: 'intermedio', obstetric: 'intermedio', other: 'intermedio',
  neck: 'bajo', anorectal: 'bajo',
};

export const RIESGO_CX_LABEL: Record<EscRiesgoCx, string> = { bajo: 'Bajo (<1%)', intermedio: 'Intermedio (1-5%)', alto: 'Alto (>5%)' };
export const CONDUCTA_LABEL: Record<Conducta, string> = { proceder: 'Proceder', completar: 'Completar estudios', diferir: 'Diferir' };

export function cardioPathway(d: Partial<VPOData>): CardioPathway {
  const override = d.esc_riesgo_cx;
  const riesgoCx: EscRiesgoCx = override || RIESGO_POR_SITIO[d.gupta_surgical_site || ''] || 'intermedio';
  const intermedioOAlto = riesgoCx !== 'bajo';
  const urgente = !!d.esUrgencia || d.tipoCirugia === 'Urgencia';

  // Capacidad funcional: <4 METs o no evaluada pesan igual en ACC/AHA 2024
  const mets = d.mets_estimated ?? 0;
  const capacidad: CapacidadFuncional = mets > 0 && mets < 4 ? 'pobre' : d.mets_method === 'auto' || !mets ? 'no_evaluada' : 'adecuada';
  const capacidadBajaODesconocida = capacidad !== 'adecuada';

  // Péptidos natriuréticos: ESC 2022 NT-proBNP ≥300 pg/mL o BNP ≥92 pg/mL
  const npMedido = (d.ntprobnp || 0) > 0 || (d.bnp || 0) > 0;
  const npElevado = npMedido ? (d.ntprobnp || 0) >= 300 || (d.bnp || 0) >= 92 : null;

  const cvdConocida = !!(d.cardiopatiaIsquemica || d.icc || d.valvulopatia || d.arritmias || d.marcapasos || d.cardio_stent || d.evc);
  const factoresRiesgo = (d.edad || 0) >= 65 || !!(d.hta || d.diabetes || d.tabaquismo || d.enfRenalCronica) || (d.imc || 0) >= 30;
  const grupoEsc = cvdConocida || factoresRiesgo || !!d.sintomas_cv_nuevos;

  // Condiciones cardiacas activas: diferir cirugía electiva (ESC 2022 / ACC/AHA 2024)
  const condicionActiva: string[] = [];
  if (d.flag_iam_reciente) condicionActiva.push('Infarto reciente');
  if (d.flag_angina_inestable) condicionActiva.push('Angina inestable');
  if (d.flag_eap_agudo || d.icc_evolucion === 'aguda' || d.icc_evolucion === 'cronica_descomp') condicionActiva.push('Insuficiencia cardiaca descompensada');
  if (d.flag_estenosis_aortica_severa && d.sintomas_cv_nuevos) condicionActiva.push('Estenosis aórtica severa sintomática');
  if (d.ecg_bloqueo === 'Mobitz_II' || d.ecg_bloqueo === '3er_Grado') condicionActiva.push('Bloqueo AV avanzado');
  if ((d.fc || 0) > 110 && (d.ecg_ritmo_especifico === 'FA' || d.ecg_ritmo_especifico === 'Flutter' || d.arritmia_tipo === 'fa')) condicionActiva.push('Arritmia con respuesta ventricular no controlada');

  const ecgHecho = !!(d.ecg_fecha || (d.ecg_frecuencia || 0) > 0 || (d.frecuenciaEcg || 0) > 0);
  const estudios: EstudioIndicado[] = [];

  if (grupoEsc && intermedioOAlto) {
    estudios.push({ id: 'ecg', texto: 'ECG de 12 derivaciones', fuente: 'ESC I', hecho: ecgHecho });
    estudios.push({ id: 'tn_basal', texto: 'Troponina de alta sensibilidad basal', fuente: 'ESC I · AHA IIa', hecho: (d.troponina || 0) > 0 });
    estudios.push({ id: 'np', texto: 'NT-proBNP o BNP', fuente: 'ESC IIa · AHA IIa', hecho: npMedido });
    estudios.push({ id: 'tn_post', texto: 'Troponina a las 24 y 48 h del posoperatorio (lesión miocárdica)', fuente: 'ESC I', hecho: false });
  }

  // Ecocardiograma: no repetir si hay uno en 12 meses sin cambios clínicos (ACC/AHA 2024)
  const ecoReciente = !!d.eco_previo_12m && !d.sintomas_cv_nuevos;
  const motivosEco: string[] = [];
  if (riesgoCx === 'alto' && (capacidad === 'pobre' || npElevado === true)) motivosEco.push('capacidad pobre o péptido elevado antes de cirugía de alto riesgo');
  if (d.soplo_nuevo) motivosEco.push('soplo no estudiado');
  if (d.sintomas_cv_nuevos) motivosEco.push('síntomas cardiovasculares nuevos');
  if (d.valvulopatia && d.valvula_severidad !== 'leve') motivosEco.push('valvulopatía moderada o severa');
  if (d.icc) motivosEco.push('insuficiencia cardiaca');
  if (motivosEco.length && !ecoReciente) {
    estudios.push({ id: 'eco', texto: `Ecocardiograma: ${motivosEco.join('; ')}`, fuente: 'ESC I · AHA I', hecho: (d.eco_fevi || 0) > 0 });
  }

  // Prueba de estrés con imagen: sólo si cambia la conducta
  if (riesgoCx === 'alto' && capacidad === 'pobre' && (d.cardiopatiaIsquemica || ['II', 'III', 'IV'].includes(String(d.lee || '')))) {
    estudios.push({ id: 'estres', texto: 'Prueba de estrés con imagen, sólo si el resultado cambia el manejo', fuente: 'ESC I · AHA IIb', hecho: false });
  }

  if (d.marcapasos || d.cied_tipo) {
    const dai = d.cied_tipo === 'dai' || d.cied_tipo === 'trc_d';
    estudios.push({
      id: 'cied',
      texto: dai
        ? 'Dispositivo: interrogación en los últimos 6 meses; suspender terapias antitaquicardia si hay electrocauterio por arriba del ombligo, con monitoreo y desfibrilador externo'
        : 'Dispositivo: interrogación en los últimos 12 meses; valorar modo asíncrono si es dependiente de marcapaso y hay electrocauterio por arriba del ombligo',
      fuente: 'ESC · HRS/ASA', hecho: false,
    });
  }

  let conducta: Conducta = 'proceder';
  let conductaTexto = 'Sin estudios cardiovasculares adicionales según la guía.';
  if (urgente) {
    conductaTexto = 'Cirugía urgente: no retrasar por estudios; vigilancia de lesión miocárdica en el posoperatorio.';
  } else if (condicionActiva.length) {
    conducta = 'diferir';
    conductaTexto = `Diferir la cirugía electiva y tratar: ${condicionActiva.join(', ')}.`;
  } else if (estudios.some((e) => !e.hecho && e.id !== 'tn_post' && e.id !== 'cied')) {
    conducta = 'completar';
    conductaTexto = 'Completar los estudios indicados antes de la cirugía electiva.';
  } else if (!grupoEsc || !intermedioOAlto) {
    conductaTexto = 'Riesgo bajo: proceder sin estudios de rutina (ESC III para pruebas rutinarias en bajo riesgo).';
  }

  return { riesgoCx, riesgoCxAuto: !override, capacidad, npElevado, condicionActiva, estudios, conducta, conductaTexto };
}

/** Texto para la nota y el PDF. */
export const cardioPathwayText = (d: Partial<VPOData>): string => {
  const p = cardioPathway(d);
  const cap = p.capacidad === 'adecuada' ? '≥4 METs' : p.capacidad === 'pobre' ? '<4 METs' : 'no evaluada';
  const np = p.npElevado === null ? 'no medido' : p.npElevado ? 'elevado' : 'normal';
  const lines = [
    `• Riesgo quirúrgico (ESC): ${RIESGO_CX_LABEL[p.riesgoCx]} | Capacidad funcional: ${cap} | Péptido natriurético: ${np}`,
    `• Conducta: ${CONDUCTA_LABEL[p.conducta]}. ${p.conductaTexto}`,
    ...p.estudios.map((e) => `• ${e.hecho ? '[hecho] ' : ''}${e.texto} (${e.fuente})`),
  ];
  return lines.join('\n');
};
