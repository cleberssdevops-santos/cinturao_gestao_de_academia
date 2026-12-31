/**
 * Dias da semana: 0 = Domingo, 1 = Segunda, ..., 6 = Sábado (mesma convenção de Date.getDay()).
 */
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

const LEGACY_TOKENS: Array<[number, string[]]> = [
  [0, ['dom', 'sun']],
  [1, ['seg', 'mon']],
  [2, ['ter', 'tue']],
  [3, ['qua', 'wed']],
  [4, ['qui', 'thu']],
  [5, ['sex', 'fri']],
  [6, ['sab', 'sáb', 'sat']],
];

export function normalizeWeekDays(days: number[]): number[] {
  const set = new Set(
    (days || []).filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
  );
  return WEEKDAY_DISPLAY_ORDER.filter((d) => set.has(d));
}

/** Lê o texto livre antigo (ex.: "Seg, Qua, Sex") e devolve a lista de dias. */
export function parseLegacyDaysOfWeek(text: string | null | undefined): number[] {
  const lower = (text || '').toLowerCase();
  const found: number[] = [];
  for (const [day, tokens] of LEGACY_TOKENS) {
    if (tokens.some((token) => lower.includes(token))) {
      found.push(day);
    }
  }
  return normalizeWeekDays(found);
}

/** Formata a lista de dias para o rótulo usado na interface (ex.: "Seg, Qua, Sex"). */
export function formatWeekDays(days: number[]): string {
  const normalized = normalizeWeekDays(days);
  if (normalized.length === 0) return '';
  return normalized.map((d) => WEEKDAY_SHORT[d]).join(', ');
}

/** Dia da semana (0..6) de uma data no formato YYYY-MM-DD. */
export function weekdayOfDate(dateStr: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) throw new Error('Data inválida');
  const [, year, month, day] = match;
  return new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))).getUTCDay();
}

/** Usa a lista estruturada quando existir; caso contrário, lê o texto legado. */
export function resolveClassWeekDays(classGroup: {
  weekDays?: number[] | null;
  daysOfWeek?: string | null;
}): number[] {
  const stored = classGroup.weekDays ?? [];
  if (stored.length > 0) return normalizeWeekDays(stored);
  return parseLegacyDaysOfWeek(classGroup.daysOfWeek);
}

/** Uma turma sem dias definidos não bloqueia check-in (compatibilidade). */
export function classRunsOnDate(
  classGroup: { weekDays?: number[] | null; daysOfWeek?: string | null },
  dateStr: string
): boolean {
  const days = resolveClassWeekDays(classGroup);
  if (days.length === 0) return true;
  return days.includes(weekdayOfDate(dateStr));
}

/** Converte "HH:MM" em minutos desde a meia-noite. */
export function parseTimeToMinutes(time: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec((time || '').trim());
  if (!match) return 0;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Dois intervalos [startA, endA) e [startB, endB) se sobrepõem? */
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
