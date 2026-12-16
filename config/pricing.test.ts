import { describe, it, expect } from 'vitest';
import { freeUsedThisMonth, FREE_VPOS_PER_MONTH } from './pricing';

describe('VPO gratis por mes', () => {
  it('son 3 al mes', () => expect(FREE_VPOS_PER_MONTH).toBe(3));
  it('cuenta las del mes en curso', () => expect(freeUsedThisMonth('2026-12-02', 2, '2026-12-16')).toBe(2));
  it('se reinicia al cambiar de mes', () => expect(freeUsedThisMonth('2026-11-30', 3, '2026-12-01')).toBe(0));
  it('sin VPO previa es cero', () => expect(freeUsedThisMonth(null, 5, '2026-12-16')).toBe(0));
});
