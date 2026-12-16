// =============================================================================
// Perfiles por especialidad. Mismo motor de cálculo para todos: la especialidad
// sólo cambia qué escalas se ven primero, el título de la nota y del PDF, y
// (anestesiología) la tarjeta de vía aérea y náusea posoperatoria.
// Se guarda en los metadatos de la cuenta de Supabase (user_metadata.especialidad),
// así que no necesita columna nueva en la base.
// =============================================================================

export type Especialidad = 'anestesiologia' | 'medicina_interna' | 'cardiologia';

export interface SpecialtyInfo {
  id: Especialidad;
  label: string;
  emoji: string;
  /** Texto corto para la portada y el selector. */
  landing: string;
  /** Título de la nota copiada y del PDF. */
  noteTitle: string;
  /** Escalas que se muestran como píldoras en el encabezado, en orden. */
  headerScales: Array<'asa' | 'lee' | 'mets' | 'caprini' | 'stopbang' | 'ariscat' | 'gupta' | 'cha2ds2vasc'>;
}

export const SPECIALTIES: SpecialtyInfo[] = [
  {
    id: 'anestesiologia',
    label: 'Anestesiología',
    emoji: '💉',
    landing: 'ASA, vía aérea, apnea del sueño, náusea posoperatoria y ayuno. Sale como valoración preanestésica.',
    noteTitle: 'VALORACIÓN PREANESTÉSICA',
    headerScales: ['asa', 'stopbang', 'ariscat', 'caprini'],
  },
  {
    id: 'medicina_interna',
    label: 'Medicina interna',
    emoji: '🩺',
    landing: 'Lee, Gupta, METs, riesgo pulmonar, trombosis y ajuste de medicamentos. Sale como valoración preoperatoria.',
    noteTitle: 'VALORACIÓN PREOPERATORIA',
    headerScales: ['asa', 'lee', 'mets', 'caprini'],
  },
  {
    id: 'cardiologia',
    label: 'Cardiología',
    emoji: '❤️',
    landing: 'Riesgo cardiovascular, eco y ECG, valvulopatías, stents y anticoagulación. Sale como valoración cardiovascular.',
    noteTitle: 'VALORACIÓN CARDIOVASCULAR PREOPERATORIA',
    headerScales: ['lee', 'mets', 'gupta', 'cha2ds2vasc'],
  },
];

export const DEFAULT_SPECIALTY: Especialidad = 'medicina_interna';

export const isEspecialidad = (v: unknown): v is Especialidad =>
  v === 'anestesiologia' || v === 'medicina_interna' || v === 'cardiologia';

export const getSpecialty = (v: unknown): SpecialtyInfo =>
  SPECIALTIES.find((s) => s.id === v) || SPECIALTIES.find((s) => s.id === DEFAULT_SPECIALTY)!;

/** Apfel (1999): 0–4 factores → riesgo de náusea y vómito posoperatorio. */
export const APFEL_RISK = [10, 21, 39, 61, 79] as const;
