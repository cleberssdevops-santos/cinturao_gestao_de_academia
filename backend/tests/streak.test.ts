import { describe, expect, it } from 'vitest';
import { computeStreaks } from '../src/utils/streak';

describe('computeStreaks', () => {
  it('retorna zero sem treinos', () => {
    expect(computeStreaks([], '2026-12-29')).toEqual({ current: 0, best: 0 });
  });

  it('conta sequência atual com folga de até 4 dias', () => {
    // treinos: 29/12, 27/12, 23/12 (gap 4), 18/12 (gap 5 → quebra)
    const days = ['2026-12-29', '2026-12-27', '2026-12-23', '2026-12-18'];
    expect(computeStreaks(days, '2026-12-29')).toEqual({ current: 3, best: 3 });
  });

  it('zera a sequência atual quando o último treino foi há mais de 7 dias', () => {
    const days = ['2026-12-10', '2026-12-08', '2026-12-06'];
    expect(computeStreaks(days, '2026-12-29')).toEqual({ current: 0, best: 3 });
  });

  it('mantém o recorde mesmo com a sequência atual quebrada', () => {
    const days = [
      '2026-12-29', // sequência atual: 2
      '2026-12-27',
      '2026-12-01', // recorde antigo: 4
      '2026-11-29',
      '2026-11-27',
      '2026-11-25',
    ];
    expect(computeStreaks(days, '2026-12-29')).toEqual({ current: 2, best: 4 });
  });
});
