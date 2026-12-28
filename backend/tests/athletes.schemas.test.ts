import { describe, expect, it } from 'vitest';
import {
  createAthleteBodySchema,
  updateAthleteBodySchema,
} from '../src/modules/athletes/athletes.schemas';

describe('createAthleteBodySchema — validação BR', () => {
  it('aceita atleta mínimo com defaults', () => {
    const result = createAthleteBodySchema.safeParse({ fullName: 'João Silva' });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.belt).toBe('WHITE');
      expect(result.data.status).toBe('ACTIVE');
    }
  });

  it('aceita CPF e telefone válidos (com máscara)', () => {
    const result = createAthleteBodySchema.safeParse({
      fullName: 'João Silva',
      cpf: '111.444.777-35',
      phone: '(85) 99999-9999',
      guardianPhone: '85 3333-4444',
    });
    expect(result.success).toBe(true);
  });

  it('aceita CPF e telefone vazios (campos opcionais)', () => {
    const result = createAthleteBodySchema.safeParse({
      fullName: 'João Silva',
      cpf: '',
      phone: '',
    });
    expect(result.success).toBe(true);
  });

  it('rejeita CPF inválido', () => {
    const result = createAthleteBodySchema.safeParse({
      fullName: 'João Silva',
      cpf: '123.456.789-00',
    });
    expect(result.success).toBe(false);
  });

  it('rejeita telefone inválido', () => {
    const result = createAthleteBodySchema.safeParse({
      fullName: 'João Silva',
      phone: '12345',
    });
    expect(result.success).toBe(false);
  });

  it('rejeita e-mail inválido', () => {
    const result = createAthleteBodySchema.safeParse({
      fullName: 'João Silva',
      email: 'invalido',
    });
    expect(result.success).toBe(false);
  });
});

describe('updateAthleteBodySchema — validação BR', () => {
  it('rejeita CPF inválido na atualização', () => {
    expect(updateAthleteBodySchema.safeParse({ cpf: '111.111.111-11' }).success).toBe(false);
  });

  it('aceita atualização parcial válida', () => {
    expect(
      updateAthleteBodySchema.safeParse({ cpf: '529.982.247-25', phone: '(85) 99999-9999' })
        .success
    ).toBe(true);
  });
});
