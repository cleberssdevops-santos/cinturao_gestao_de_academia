import { describe, expect, it } from 'vitest';
import {
  formatLocalDate,
  parseDurationMs,
  startOfUtcDay,
  toDateOnly,
} from '../src/utils/date';

describe('formatLocalDate', () => {
  it('usa os componentes locais da data (não UTC)', () => {
    const localDate = new Date(2026, 11, 23, 23, 30, 0);
    expect(formatLocalDate(localDate)).toBe('2026-12-23');
  });

  it('preenche mês e dia com zero à esquerda', () => {
    const localDate = new Date(2026, 0, 5, 10, 0, 0);
    expect(formatLocalDate(localDate)).toBe('2026-01-05');
  });
});

describe('toDateOnly', () => {
  it('converte YYYY-MM-DD em meia-noite UTC', () => {
    const date = toDateOnly('2026-12-23');
    expect(date.toISOString()).toBe('2026-12-23T00:00:00.000Z');
  });

  it('rejeita formato inválido', () => {
    expect(() => toDateOnly('23/12/2026')).toThrow('Data inválida');
  });
});

describe('startOfUtcDay', () => {
  it('zera horas mantendo o dia UTC', () => {
    const date = startOfUtcDay(new Date('2026-12-23T15:45:10.000Z'));
    expect(date.toISOString()).toBe('2026-12-23T00:00:00.000Z');
  });
});

describe('parseDurationMs', () => {
  it('converte unidades suportadas', () => {
    expect(parseDurationMs('15m')).toBe(15 * 60 * 1000);
    expect(parseDurationMs('7d')).toBe(7 * 24 * 60 * 60 * 1000);
    expect(parseDurationMs('1h')).toBe(60 * 60 * 1000);
    expect(parseDurationMs('30s')).toBe(30 * 1000);
  });

  it('rejeita duração inválida', () => {
    expect(() => parseDurationMs('7 semanas')).toThrow('Duração inválida');
  });
});
