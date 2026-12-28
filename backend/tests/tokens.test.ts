import { describe, expect, it } from 'vitest';
import { generateJti, generateOpaqueToken, hashToken } from '../src/utils/tokens';
import { hashPassword, verifyPassword } from '../src/utils/auth';

describe('tokens', () => {
  it('gera tokens opacos únicos com tamanho esperado', () => {
    const first = generateOpaqueToken(32);
    const second = generateOpaqueToken(32);
    expect(first).toHaveLength(64);
    expect(first).not.toBe(second);
  });

  it('hashToken é determinístico e não reversível ao token original', () => {
    const token = generateOpaqueToken();
    const hash = hashToken(token);
    expect(hash).toHaveLength(64);
    expect(hash).toBe(hashToken(token));
    expect(hash).not.toBe(token);
  });

  it('gera jti único', () => {
    expect(generateJti()).not.toBe(generateJti());
  });
});

describe('senhas', () => {
  it('faz hash e valida corretamente', async () => {
    const hash = await hashPassword('SenhaSegura123');
    expect(hash).not.toBe('SenhaSegura123');
    expect(await verifyPassword('SenhaSegura123', hash)).toBe(true);
    expect(await verifyPassword('OutraSenha', hash)).toBe(false);
  });
});
