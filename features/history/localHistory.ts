import { VPOData } from '../../types';

/**
 * Historial de VPOs en este dispositivo (Mi perfil → Mis VPOs).
 * Solo un resumen: fecha, paciente, cirugía y escalas. Nunca la valoración completa.
 * La clave empieza con "vpo_", así que se borra al cerrar sesión.
 * Un historial en la base de datos requiere tabla nueva y cambio al aviso de privacidad
 * (pendiente de la decisión del Dr. Alemán).
 */
const KEY = 'vpo_history_v1';
const MAX = 100;

export interface HistoryEntry {
  id: string;
  fecha: string; // ISO
  paciente: string;
  nss: string;
  cirugia: string;
  urgencia: boolean;
  asa: string;
  lee: string;
  caprini: number;
}

export const readHistory = (): HistoryEntry[] => {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};

/** Anota la VPO actual. Si es el mismo paciente y cirugía del mismo día, actualiza en vez de duplicar. */
export const recordHistory = (d: VPOData, now = new Date()): HistoryEntry => {
  const entry: HistoryEntry = {
    id: `${now.getTime()}`,
    fecha: now.toISOString(),
    paciente: (d.nombre || 'Sin nombre').slice(0, 80),
    nss: (d.nss || '').slice(0, 30),
    cirugia: (d.cirugiaProgramada || '').slice(0, 80),
    urgencia: !!d.esUrgencia,
    asa: d.asa || '',
    lee: d.lee || '',
    caprini: Number(d.caprini) || 0,
  };
  const day = entry.fecha.slice(0, 10);
  const list = readHistory().filter(
    (e) => !(e.fecha.slice(0, 10) === day && e.paciente === entry.paciente && e.cirugia === entry.cirugia),
  );
  const next = [entry, ...list].slice(0, MAX);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* almacenamiento lleno: el historial es opcional */
  }
  return entry;
};

export const clearHistory = () => localStorage.removeItem(KEY);

const normaliza = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const searchHistory = (list: HistoryEntry[], q: string) => {
  const n = normaliza(q.trim());
  if (!n) return list;
  return list.filter((e) => normaliza(`${e.paciente} ${e.nss} ${e.cirugia}`).includes(n));
};
