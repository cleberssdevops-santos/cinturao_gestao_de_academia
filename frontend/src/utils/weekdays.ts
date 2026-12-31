/** 0 = Domingo, 1 = Segunda, ..., 6 = Sábado (mesma convenção de Date.getDay()). */
export const WEEKDAY_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;
export const WEEKDAY_LONG = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
] as const;
/** Ordem de exibição: segunda a domingo. */
export const WEEKDAY_DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0] as const;

export function normalizeWeekDays(days: number[]): number[] {
  const set = new Set((days || []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6));
  return WEEKDAY_DISPLAY_ORDER.filter((d) => set.has(d));
}

export function formatWeekDays(days: number[]): string {
  const normalized = normalizeWeekDays(days);
  if (normalized.length === 0) return '';
  return normalized.map((d) => WEEKDAY_SHORT[d]).join(', ');
}

/** Dia da semana (0..6) de uma data no formato YYYY-MM-DD. */
export function weekdayOfISO(dateStr: string): number {
  const [year, month, day] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(year, (month || 1) - 1, day || 1)).getUTCDay();
}

/** Uma turma sem dias definidos não bloqueia check-in (compatibilidade). */
export function classRunsOnISO(weekDays: number[] | undefined, dateStr: string): boolean {
  if (!weekDays || weekDays.length === 0) return true;
  return weekDays.includes(weekdayOfISO(dateStr));
}

export function parseTimeToMinutes(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec((time || '').trim());
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function timeRangesOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const aStart = parseTimeToMinutes(startA);
  const aEnd = parseTimeToMinutes(endA);
  const bStart = parseTimeToMinutes(startB);
  const bEnd = parseTimeToMinutes(endB);
  return aStart < bEnd && bStart < aEnd;
}

export function formatMinutes(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}
