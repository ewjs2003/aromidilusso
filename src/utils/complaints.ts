import type { ComplaintStatus } from '../types';

export const COMPANY_LEGAL_INFO = {
  razonSocial: 'AROMI DI LUSSO',
  ruc: '10255778523',
  address: 'Urb.Alborada Sta Rosa I Etapa, mz B lt 37 - SMP',
  legalFramework: 'Código de Protección y Defensa del Consumidor — Ley N° 29571 y D.S. N° 011-2011-PCM',
  responseWindowBusinessDays: 15,
} as const;

// Feriados nacionales fijos del Perú (MM-DD) para el cómputo de 15 días hábiles
const PERU_FIXED_HOLIDAYS_MM_DD = new Set<string>([
  '01-01', // Año Nuevo
  '05-01', // Día del Trabajo
  '06-07', // Batalla de Arica y Día de la Bandera
  '06-29', // San Pedro y San Pablo
  '07-23', // Día de la Fuerza Aérea del Perú
  '07-28', // Fiestas Patrias
  '07-29', // Fiestas Patrias
  '08-06', // Batalla de Junín
  '08-30', // Santa Rosa de Lima
  '10-08', // Combate de Angamos
  '11-01', // Todos los Santos
  '12-08', // Inmaculada Concepción
  '12-09', // Batalla de Ayacucho
  '12-25', // Navidad
]);

export function formatCorrelativeCode(year: number, sequence: number): string {
  const safeYear = Math.max(2020, Math.min(2100, Math.floor(year)));
  const safeSeq = Math.max(1, Math.min(999999, Math.floor(sequence)));
  return `${safeYear}-${String(safeSeq).padStart(6, '0')}`;
}

export function toIsoDateOnly(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isBusinessDayPe(date: Date): boolean {
  const dayOfWeek = date.getDay();
  if (dayOfWeek === 0 || dayOfWeek === 6) return false;
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return !PERU_FIXED_HOLIDAYS_MM_DD.has(`${mm}-${dd}`);
}

/**
 * Calcula la fecha máxima de atención sumando `businessDays` días hábiles (por defecto 15)
 * posteriores a la fecha de registro, excluyendo sábados, domingos y feriados nacionales fijos de Perú.
 */
export function addBusinessDaysPe(startDate: Date, businessDays = 15): Date {
  const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate());
  let added = 0;
  const target = Math.max(1, Math.floor(businessDays));

  while (added < target) {
    cursor.setDate(cursor.getDate() + 1);
    if (isBusinessDayPe(cursor)) {
      added += 1;
    }
  }
  return cursor;
}

export function formatDateOnlyPe(dateInput: Date | string): string {
  if (typeof dateInput === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateInput.trim());
    if (match) {
      return `${match[3]}/${match[2]}/${match[1]}`;
    }
    const parsed = new Date(dateInput);
    if (!Number.isNaN(parsed.getTime())) {
      return `${String(parsed.getDate()).padStart(2, '0')}/${String(parsed.getMonth() + 1).padStart(2, '0')}/${parsed.getFullYear()}`;
    }
    return dateInput;
  }
  return `${String(dateInput.getDate()).padStart(2, '0')}/${String(dateInput.getMonth() + 1).padStart(2, '0')}/${dateInput.getFullYear()}`;
}

export const COMPLAINT_STATUS_META: Record<
  ComplaintStatus,
  { label: string; badgeClass: string; shortLabel: string }
> = {
  PENDIENTE: {
    label: 'PENDIENTE',
    shortLabel: 'Pendiente',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800',
  },
  'FINALIZAR Y RESOLVER': {
    label: 'FINALIZAR Y RESOLVER',
    shortLabel: 'Resuelto',
    badgeClass:
      'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800',
  },
  ANULADO: {
    label: 'ANULADO',
    shortLabel: 'Anulado',
    badgeClass:
      'bg-stone-100 text-stone-700 border-stone-300 dark:bg-stone-900/60 dark:text-stone-300 dark:border-stone-700',
  },
};
