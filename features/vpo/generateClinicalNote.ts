import { VPOData } from '../../types';
import { APFEL_RISK, getSpecialty } from '../../config/specialties';
import { planAsText } from './planText';
import { cardioPathwayText } from './cardioPathway';
import { anticoagulacionPorVA } from '../../scoring/cha2ds2va';

/** Resumen de texto que se copia al portapapeles ("Copiar nota"). */
export const generateClinicalNote = (data: VPOData): string => {
  const risks = [];
  if (data.tabaquismo) risks.push(`Tabaquismo (IT: ${data.indiceTabaquico || '-'})`);
  if (data.hta) risks.push("HTA");
  if (data.diabetes) risks.push(`DM2 (${data.diabetesTipo}, ${data.usaInsulina ? 'Insulina' : 'Oral'})`);
  if (data.icc) risks.push("ICC");
  if (data.enfRenalCronica) risks.push(`ERC (TFG: ${data.tfg || '-'})`);

  const labs = `Hb: ${data.hb || '-'}, Plaq: ${data.plaquetas || '-'}, Leu: ${data.leucocitos || '-'}, Glu: ${data.glucosaCentral || '-'}, Cr: ${data.creatinina || '-'}, K: ${data.k || '-'}`
    + (data.ntprobnp > 0 ? `, NT-proBNP: ${data.ntprobnp}` : '')
    + (data.bnp > 0 ? `, BNP: ${data.bnp}` : '')
    + (data.troponina > 0 ? `, Troponina hs: ${data.troponina} ng/L` : '');

  const specialty = getSpecialty(data.especialidad_live);
  // Anestesiología: vía aérea, apnea del sueño y náusea posoperatoria (Apfel)
  let anestesia = '';
  if (specialty.id === 'anestesiologia') {
    const apfel = countApfel(data);
    anestesia = `\nANESTESIA:\n• Mallampati: ${data.mallampati || '-'} | STOP-BANG: ${data.stopbang_total ?? '-'} (${data.stopbang_risk || '-'})\n• Apfel: ${apfel}/4 (riesgo NVPO ${APFEL_RISK[apfel]}%)\n`;
  }

  if (specialty.id === 'cardiologia') {
    anestesia = `\nRUTA CARDIOVASCULAR (ESC 2022 / ACC-AHA 2024):\n${cardioPathwayText(data)}\n`;
  }

  return `${specialty.noteTitle}
Paciente: ${data.nombre || 'Desconocido'} (${data.edad} años)
${[data.nss ? `Ficha/NSS: ${data.nss}` : '', data.cama ? `Cama: ${data.cama}` : ''].filter(Boolean).map((x, i, a) => i === a.length - 1 ? x + '\n' : x).join(' | ')}Dx: ${data.diagnosticoQuirurgico || 'Pendiente'}
Cirugía: ${data.cirugiaProgramada} (${data.tipoCirugia})

FACTORES DE RIESGO:
${risks.length > 0 ? risks.join(', ') : 'Negados'}
${data.cardio_stent ? `• Stent ${data.stent_tipo} (${data.stent_fecha_colocacion})` : ''}
${data.cirugiasPrevias ? `Antecedentes: ${data.cirugiasPrevias}` : ''}

LABORATORIOS:
${labs}
ECG: ${data.ecg_ritmo_especifico || data.ritmo}, Frec: ${data.ecg_frecuencia || data.frecuenciaEcg} lpm.
ARISCAT: ${data.ariscat_total} pts (${data.ariscat_categoria}).

ESCALAS DE RIESGO:
• ASA: ${data.asa || '-'} | Goldman: ${data.goldman || '-'} | Lee: ${data.lee || '-'}
• Caprini: ${data.caprini || '-'} pts | Gupta: ${data.gupta || 0}% | Duke: ${data.duke_resultado || '-'}
${data.arritmia_tipo === 'fa' || data.valvula_protesis ? `• CHA₂DS₂-VA (ESC 2024): ${data.cha2ds2va ?? '-'} (${anticoagulacionPorVA(data.cha2ds2va)}) | CHA₂DS₂-VASc (ACC/AHA 2023): ${data.cha2ds2vasc} | HAS-BLED: ${data.hasbled}` : ''}

${anestesia}PLAN / RECOMENDACIONES:
${planAsText(data) || data.recomendacionesGenerales || 'Sin recomendaciones específicas.'}
${data.ayuno ? `Ayuno: ${data.ayuno}` : ''}
`.trim();
};

/** Factores de Apfel: mujer, no fumador, NVPO previa o cinetosis, opioides posoperatorios. */
export const countApfel = (data: Pick<VPOData, 'genero' | 'tabaquismo' | 'apfel_nvpo_previa' | 'apfel_opioides'>): number =>
  [data.genero === 'Fem', !data.tabaquismo, !!data.apfel_nvpo_previa, !!data.apfel_opioides].filter(Boolean).length;
