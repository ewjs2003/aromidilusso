import { describe, expect, it } from 'vitest';
import {
  addBusinessDaysPe,
  COMPANY_LEGAL_INFO,
  formatCorrelativeCode,
  formatDateOnlyPe,
  toIsoDateOnly,
} from './complaints';

describe('Libro de Reclamaciones Virtual — Reglas Indecopi Perú', () => {
  it('exposes the exact mandatory company legal metadata', () => {
    expect(COMPANY_LEGAL_INFO.razonSocial).toBe('AROMI DI LUSSO');
    expect(COMPANY_LEGAL_INFO.ruc).toBe('10255778523');
    expect(COMPANY_LEGAL_INFO.address).toBe('Urb.Alborada Sta Rosa I Etapa, mz B lt 37 - SMP');
    expect(COMPANY_LEGAL_INFO.responseWindowBusinessDays).toBe(15);
  });

  it('formats correlative codes as YYYY-000001 (6-digit zero-padded)', () => {
    expect(formatCorrelativeCode(2026, 1)).toBe('2026-000001');
    expect(formatCorrelativeCode(2026, 42)).toBe('2026-000042');
    expect(formatCorrelativeCode(2026, 123456)).toBe('2026-123456');
  });

  it('calculates 15 business days skipping weekends cleanly', () => {
    // Monday 2026-03-02 + 15 business days (no holidays in March) = Monday 2026-03-23
    const start = new Date(2026, 2, 2);
    const deadline = addBusinessDaysPe(start, 15);
    expect(toIsoDateOnly(deadline)).toBe('2026-03-23');
    expect(formatDateOnlyPe(deadline)).toBe('23/03/2026');
  });

  it('skips Peruvian national holidays (Fiestas Patrias July 23, 28, 29)', () => {
    // Monday 2026-07-20 + 15 business days:
    // Week 1: Tue 21 (1), Wed 22 (2), [Thu 23 holiday], Fri 24 (3)
    // Week 2: Mon 27 (4), [Tue 28 holiday], [Wed 29 holiday], Thu 30 (5), Fri 31 (6)
    // Week 3: Mon Aug 3 (7), Tue Aug 4 (8), Wed Aug 5 (9), [Thu Aug 6 Batalla de Junin holiday], Fri Aug 7 (10)
    // Week 4: Mon Aug 10 (11), Tue Aug 11 (12), Wed Aug 12 (13), Thu Aug 13 (14), Fri Aug 14 (15)
    const start = new Date(2026, 6, 20);
    const deadline = addBusinessDaysPe(start, 15);
    expect(toIsoDateOnly(deadline)).toBe('2026-08-14');
  });

  it('formats ISO date-only strings to DD/MM/YYYY without timezone drift', () => {
    expect(formatDateOnlyPe('2026-12-02')).toBe('02/12/2026');
  });
});
