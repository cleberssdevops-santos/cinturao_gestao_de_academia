import { describe, expect, it } from 'vitest';
import {
  formatRetryAfter,
  getLockoutDurationMs,
  isLocked,
  retryAfterSeconds,
} from '../src/utils/lockout';

describe('getLockoutDurationMs', () => {
  it('não bloqueia antes de 5 tentativas', () => {
    expect(getLockoutDurationMs(0)).toBeNull();
    expect(getLockoutDurationMs(4)).toBeNull();
  });

  it('bloqueia 15 minutos a partir da 5ª tentativa', () => {
    expect(getLockoutDurationMs(5)).toBe(15 * 60 * 1000);
    expect(getLockoutDurationMs(9)).toBe(15 * 60 * 1000);
  });

  it('bloqueia 1 hora a partir da 10ª tentativa', () => {
    expect(getLockoutDurationMs(10)).toBe(60 * 60 * 1000);
    expect(getLockoutDurationMs(25)).toBe(60 * 60 * 1000);
  });
});

describe('isLocked', () => {
  const now = new Date('2026-12-24T12:00:00.000Z');

  it('retorna true quando o bloqueio está no futuro', () => {
    expect(isLocked(new Date('2026-12-24T12:15:00.000Z'), now)).toBe(true);
  });

  it('retorna false quando o bloqueio expirou ou é nulo', () => {
    expect(isLocked(new Date('2026-12-24T11:59:59.000Z'), now)).toBe(false);
    expect(isLocked(null, now)).toBe(false);
    expect(isLocked(undefined, now)).toBe(false);
  });
});

describe('retryAfterSeconds e formatRetryAfter', () => {
  const now = new Date('2026-12-24T12:00:00.000Z');

  it('calcula os segundos restantes arredondando para cima', () => {
    expect(retryAfterSeconds(new Date('2026-12-24T12:00:30.500Z'), now)).toBe(31);
    expect(retryAfterSeconds(new Date('2026-12-24T11:59:00.000Z'), now)).toBe(1);
  });

  it('formata segundos, minutos e horas', () => {
    expect(formatRetryAfter(45)).toBe('45 segundo(s)');
    expect(formatRetryAfter(900)).toBe('15 minuto(s)');
    expect(formatRetryAfter(3600)).toBe('1 hora(s)');
  });
});
