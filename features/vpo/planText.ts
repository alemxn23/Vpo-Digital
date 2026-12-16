import { VPOData } from '../../types';

/**
 * Texto del plan, una sola fuente para la pantalla, la nota copiada y el PDF.
 * Antes la nota copiada leía `recomendacionesGenerales`, que nadie llenaba, así
 * que salía "Sin recomendaciones específicas" aunque el PDF sí tuviera plan.
 */
export const MED_ACTION_LABEL = { stop: 'SUSPENDER', adjust: 'AJUSTAR', continue: 'CONTINUAR' } as const;

export const planPre = (data: Pick<VPOData, 'plan_pre'>): string =>
  (data.plan_pre || '').split('--- CONCILIACIÓN DE FÁRMACOS ---')[0].trim();

export const planMedsLines = (data: Pick<VPOData, 'selectedMeds'>): string[] =>
  (data.selectedMeds || []).map((m) =>
    `• ${m.name}: ${MED_ACTION_LABEL[m.action as keyof typeof MED_ACTION_LABEL] || String(m.action || '').toUpperCase()}${m.instructions ? `. ${m.instructions}` : ''}`);

/** Plan completo en texto plano, con los mismos encabezados que el PDF. */
export const planAsText = (data: Pick<VPOData, 'plan_pre' | 'plan_trans' | 'plan_post' | 'selectedMeds'>): string => {
  const parts: string[] = [];
  const pre = planPre(data);
  const meds = planMedsLines(data);
  if (pre) parts.push(`PRE-QUIRÚRGICO:\n${pre}`);
  if (meds.length) parts.push(`CONCILIACIÓN FARMACOLÓGICA:\n${meds.join('\n')}`);
  if (data.plan_trans?.trim()) parts.push(`CONSIDERACIONES PARA EL EQUIPO QUIRÚRGICO-ANESTÉSICO:\n${data.plan_trans.trim()}`);
  if (data.plan_post?.trim()) parts.push(`POST-QUIRÚRGICO:\n${data.plan_post.trim()}`);
  return parts.join('\n\n');
};
