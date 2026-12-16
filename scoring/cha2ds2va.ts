/**
 * Lectura del CHA₂DS₂-VA en fibrilación auricular (ESC 2024): 2 o más, anticoagulación
 * oral recomendada; 1, considerarla; 0, sin indicación por puntaje.
 * Se muestra junto al CHA₂DS₂-VASc (ACC/AHA 2023), pero la recomendación se basa en el VA
 * (decisión del Dr. Alemán, 16 dic 2026).
 */
export const anticoagulacionPorVA = (va: number | null | undefined): string => {
  if (va === null || va === undefined || Number.isNaN(va)) return 'sin dato';
  if (va >= 2) return 'anticoagulación oral recomendada';
  if (va === 1) return 'considerar anticoagulación oral';
  return 'sin indicación de anticoagulación por puntaje';
};
