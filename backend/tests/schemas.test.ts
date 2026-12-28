import { describe, expect, it } from 'vitest';
import {
  changePasswordBodySchema,
  forgotPasswordBodySchema,
  resetPasswordBodySchema,
} from '../src/utils/schemas';

describe('forgotPasswordBodySchema', () => {
  it('aceita e-mail válido', () => {
    expect(forgotPasswordBodySchema.safeParse({ email: 'admin@keybjj.com.br' }).success).toBe(true);
  });

  it('rejeita e-mail inválido', () => {
    expect(forgotPasswordBodySchema.safeParse({ email: 'invalido' }).success).toBe(false);
  });
});

describe('resetPasswordBodySchema', () => {
  it('aceita token e senha válidos', () => {
    const result = resetPasswordBodySchema.safeParse({
      token: 'a'.repeat(64),
      password: 'NovaSenha123',
    });
    expect(result.success).toBe(true);
  });

  it('rejeita token curto', () => {
    expect(
      resetPasswordBodySchema.safeParse({ token: 'curto', password: 'NovaSenha123' }).success
    ).toBe(false);
  });

  it('rejeita senha curta', () => {
    expect(
      resetPasswordBodySchema.safeParse({ token: 'a'.repeat(64), password: '123' }).success
    ).toBe(false);
  });
});

describe('changePasswordBodySchema', () => {
  it('aceita senha atual e nova senha válidas', () => {
    expect(
      changePasswordBodySchema.safeParse({
        currentPassword: 'SenhaAtual123',
        newPassword: 'NovaSenha456',
      }).success
    ).toBe(true);
  });

  it('rejeita nova senha igual à atual', () => {
    expect(
      changePasswordBodySchema.safeParse({
        currentPassword: 'SenhaAtual123',
        newPassword: 'SenhaAtual123',
      }).success
    ).toBe(false);
  });

  it('rejeita nova senha curta e senha atual vazia', () => {
    expect(
      changePasswordBodySchema.safeParse({ currentPassword: 'x', newPassword: '123' }).success
    ).toBe(false);
    expect(
      changePasswordBodySchema.safeParse({ currentPassword: '', newPassword: 'NovaSenha456' })
        .success
    ).toBe(false);
  });
});
