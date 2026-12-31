import { describe, expect, it } from 'vitest';
import {
  classRunsOnDate,
  formatWeekDays,
  normalizeWeekDays,
  parseLegacyDaysOfWeek,
  timeRangesOverlap,
  weekdayOfDate,
} from '../src/utils/weekdays';
import { extractAthleteIdFromQr } from '../src/utils/qr';

describe('weekdays', () => {
  it('lê o texto legado em português', () => {
    expect(parseLegacyDaysOfWeek('Seg, Qua, Sex')).toEqual([1, 3, 5]);
    expect(parseLegacyDaysOfWeek('Ter, Qui')).toEqual([2, 4]);
    expect(parseLegacyDaysOfWeek('Sáb e Dom')).toEqual([6, 0]);
    expect(parseLegacyDaysOfWeek('')).toEqual([]);
  });

  it('normaliza e formata na ordem de segunda a domingo', () => {
    expect(normalizeWeekDays([0, 3, 1, 3])).toEqual([1, 3, 0]);
    expect(formatWeekDays([5, 1, 3])).toBe('Seg, Qua, Sex');
  });

  it('calcula o dia da semana de uma data ISO', () => {
    expect(weekdayOfDate('2026-12-28')).toBe(1); // segunda
    expect(weekdayOfDate('2026-12-29')).toBe(2); // terça
    expect(weekdayOfDate('2027-01-03')).toBe(0); // domingo
  });

  it('valida se a turma acontece na data (com fallback para o texto legado)', () => {
    const structured = { weekDays: [1, 3, 5], daysOfWeek: 'Seg, Qua, Sex' };
    expect(classRunsOnDate(structured, '2026-12-28')).toBe(true);
    expect(classRunsOnDate(structured, '2026-12-29')).toBe(false);

    const legacy = { weekDays: [], daysOfWeek: 'Ter, Qui' };
    expect(classRunsOnDate(legacy, '2026-12-29')).toBe(true);
    expect(classRunsOnDate(legacy, '2026-12-28')).toBe(false);

    // turma sem dias definidos não bloqueia
    expect(classRunsOnDate({ weekDays: [], daysOfWeek: '' }, '2026-12-29')).toBe(true);
  });

  it('detecta sobreposição de horários', () => {
    expect(timeRangesOverlap('19:00', '20:30', '20:00', '21:00')).toBe(true);
    expect(timeRangesOverlap('19:00', '20:00', '20:00', '21:00')).toBe(false);
    expect(timeRangesOverlap('18:00', '19:00', '19:30', '21:00')).toBe(false);
  });
});

describe('extractAthleteIdFromQr', () => {
  const id = '3f1c2a9e-1b2c-4d5e-8f90-1234567890ab';

  it('aceita o formato do cartão e o UUID puro', () => {
    expect(extractAthleteIdFromQr(`athlete:${id}`)).toBe(id);
    expect(extractAthleteIdFromQr(id.toUpperCase())).toBe(id);
    expect(extractAthleteIdFromQr(`  athlete:${id}  `)).toBe(id);
  });

  it('rejeita códigos inválidos', () => {
    expect(extractAthleteIdFromQr('')).toBeNull();
    expect(extractAthleteIdFromQr('athlete:nao-e-uuid')).toBeNull();
    expect(extractAthleteIdFromQr('https://exemplo.com')).toBeNull();
  });
});
