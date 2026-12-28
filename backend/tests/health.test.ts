import { describe, expect, it } from 'vitest';
import { buildHealthPayload } from '../src/utils/health';

describe('buildHealthPayload', () => {
  const now = new Date('2026-12-24T12:00:00.000Z');

  it('retorna ok/up quando o banco responde', () => {
    expect(buildHealthPayload(true, 12.9, now)).toEqual({
      status: 'ok',
      service: 'keybjj-api',
      database: 'up',
      timestamp: '2026-12-24T12:00:00.000Z',
      uptimeSeconds: 12,
    });
  });

  it('retorna error/down quando o banco falha', () => {
    const payload = buildHealthPayload(false, 5, now);
    expect(payload.status).toBe('error');
    expect(payload.database).toBe('down');
  });

  it('retorna ok/not_checked no liveness (sem consultar o banco)', () => {
    const payload = buildHealthPayload(null, 5, now);
    expect(payload.status).toBe('ok');
    expect(payload.database).toBe('not_checked');
  });
});
