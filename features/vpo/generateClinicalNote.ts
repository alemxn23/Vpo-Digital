import { VPOData } from '../../types';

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

  return `VALORACIÓN PREOPERATORIA
Paciente: ${data.nombre || 'Desconocido'} (${data.edad} años)
Dx: ${data.diagnosticoQuirurgico || 'Pendiente'}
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
${data.arritmia_tipo === 'fa' || data.valvula_protesis ? `• CHA₂DS₂-VASc: ${data.cha2ds2vasc} | HAS-BLED: ${data.hasbled}` : ''}

PLAN / RECOMENDACIONES:
${data.recomendacionesGenerales || 'Sin recomendaciones específicas.'}
${data.ayuno ? `Ayuno: ${data.ayuno}` : ''}
`.trim();
};
