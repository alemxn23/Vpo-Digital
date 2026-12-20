import { describe, it, expect, beforeEach } from 'vitest';
import { recordHistory, readHistory, searchHistory, clearHistory } from './localHistory';
import { VPOData } from '../../types';

const store: Record<string, string> = {};
beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  (globalThis as any).localStorage = {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => { store[k] = v; },
    removeItem: (k: string) => { delete store[k]; },
  };
});

describe('historial local', () => {
  it('guarda solo el resumen y no duplica el mismo paciente el mismo día', () => {
    const d = { nombre: 'Ana Pérez', cirugiaProgramada: 'Colecistectomía', asa: 'II', lee: 'I', caprini: 3, plan_pre: 'secreto' } as unknown as VPOData;
    recordHistory(d, new Date('2026-12-20T10:00:00Z'));
    recordHistory(d, new Date('2026-12-20T11:00:00Z'));
    const list = readHistory();
    expect(list).toHaveLength(1);
    expect(JSON.stringify(list)).not.toContain('secreto');
  });
  it('busca sin acentos', () => {
    recordHistory({ nombre: 'José Núñez', cirugiaProgramada: 'Hernioplastia' } as VPOData);
    expect(searchHistory(readHistory(), 'nunez')).toHaveLength(1);
    clearHistory();
    expect(readHistory()).toHaveLength(0);
  });
});
