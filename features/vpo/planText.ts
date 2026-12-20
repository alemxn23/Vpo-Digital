import { VPOData } from '../../types';
import { medicationPlan, MedPlanLine } from '../../utils/RecommendationEngine';

/**
 * Texto del plan, una sola fuente para la pantalla, la nota copiada y el PDF.
 * Cada fármaco aparece una sola vez, en la conciliación.
 */
export const MED_ACTION_LABEL = { stop: 'SUSPENDER', adjust: 'AJUSTAR', continue: 'CONTINUAR' } as const;
export const MED_ACTION_WORD = { stop: 'Suspender', adjust: 'Ajustar', continue: 'Continuar' } as const;

// Siglas que se quedan en mayúsculas al pasar el texto del motor a oraciones.
const SIGLAS = new Set(['AAS', 'DAPT', 'HBPM', 'HNF', 'INR', 'IV', 'VO', 'SC', 'TFG', 'DOAC', 'AVK', 'QT', 'HHA', 'FDA', 'GLP', 'ECG', 'EVC', 'IAM', 'SCA', 'DES', 'BMS', 'ERC', 'IECA', 'ARA', 'TA', 'PAM', 'HTA', 'AINE', 'AINES', 'EPOC', 'SAOS', 'MINS', 'ASA', 'ESC', 'ACC', 'AHA', 'ADA', 'AABB', 'IMSS', 'ISSSTE', 'NPH', 'II', 'III', 'IV', 'UI', 'MAO', 'IMAO', 'ISRS', 'PCR', 'PAUSE', 'EVA', 'ERAS', 'CPAP', 'NVPO', 'TEV', 'TVP', 'ETE', 'ACS', 'ASHP', 'IDSA', 'NYHA', 'BRIHH', 'HVI', 'EAP', 'NSQIP']);

/** Pasa palabras en MAYÚSCULAS a minúsculas (deja siglas) y pone mayúscula al inicio de cada oración. */
export const enOraciones = (t: string): string => {
  const low = t
    .replace(/(?<![\wÁÉÍÓÚÑÜáéíóúñü])([A-ZÁÉÍÓÚÑÜ]{3,})(?![\wÁÉÍÓÚÑÜáéíóúñü])/g, (w) => (SIGLAS.has(w) ? w : w.toLowerCase()))
    .replace(/\bNO\b/g, 'no');
  return low.replace(/(^|[.!?]\s+)([a-záéíóúñü])/g, (_m, p, c) => p + c.toUpperCase());
};

/** Quita la acción repetida al inicio ("CONTINUAR. …" bajo un rótulo que ya dice Continuar). */
const sinAccionRepetida = (line: MedPlanLine): string => {
  const word = MED_ACTION_WORD[line.action];
  const t = line.text.trim();
  const re = new RegExp(`^${word}\\s*[.:,]\\s*`, 'i');
  return re.test(t) ? t.replace(re, '') : t;
};

export const planPre = (data: Pick<VPOData, 'plan_pre'>): string =>
  (data.plan_pre || '').split('--- CONCILIACIÓN DE FÁRMACOS ---')[0].trim();

export type MedRow = { name: string; action: MedPlanLine['action']; label: string; text: string };

/** Filas de la conciliación, listas para pantalla, nota y PDF. */
export const planMedRows = (data: VPOData): MedRow[] =>
  medicationPlan(data).map((l) => ({
    name: l.name,
    action: l.action,
    label: MED_ACTION_WORD[l.action] || String(l.action),
    text: enOraciones(sinAccionRepetida(l)).replace(/^\.$/, ''),
  }));

export const planMedsLines = (data: VPOData): string[] =>
  planMedRows(data).map((r) => `• ${r.name}: ${r.label.toUpperCase()}${r.text ? `. ${r.text}` : ''}`);

/** Plan completo en texto plano, con los mismos encabezados que el PDF. */
export const planAsText = (data: VPOData): string => {
  const parts: string[] = [];
  const pre = planPre(data);
  const meds = planMedsLines(data);
  if (pre) parts.push(`PRE-QUIRÚRGICO:\n${pre}`);
  if (meds.length) parts.push(`MEDICAMENTOS:\n${meds.join('\n')}`);
  if (data.plan_trans?.trim()) parts.push(`PARA EL EQUIPO QUIRÚRGICO-ANESTÉSICO:\n${data.plan_trans.trim()}`);
  if (data.plan_post?.trim()) parts.push(`POST-QUIRÚRGICO:\n${data.plan_post.trim()}`);
  return parts.join('\n\n');
};
