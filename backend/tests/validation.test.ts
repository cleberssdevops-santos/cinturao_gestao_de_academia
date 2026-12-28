import { describe, expect, it } from 'vitest';
import {
  isValidBrazilianPhone,
  isValidCpf,
  normalizeCpf,
  normalizePhone,
} from '../src/utils/validation';

describe('isValidCpf', () => {
  it('aceita CPFs com dígitos verificadores corretos (com ou sem máscara)', () => {
    expect(isValidCpf('52998224725')).toBe(true);
    expect(isValidCpf('111.444.777-35')).toBe(true);
  });

  it('rejeita CPFs com dígito verificador inválido', () => {
    expect(isValidCpf('52998224726')).toBe(false);
    expect(isValidCpf('12345678900')).toBe(false);
  });

  it('rejeita tamanho inválido e sequências repetidas', () => {
    expect(isValidCpf('123')).toBe(false);
    expect(isValidCpf('11111111111')).toBe(false);
    expect(isValidCpf('00000000000')).toBe(false);
  });
});

describe('isValidBrazilianPhone', () => {
  it('aceita celular com 11 dígitos e fixo com 10 dígitos', () => {
    expect(isValidBrazilianPhone('(85) 99999-9999')).toBe(true);
    expect(isValidBrazilianPhone('85 3333-4444')).toBe(true);
  });

  it('rejeita DDD inválido, tamanho inválido e celular sem o 9', () => {
    expect(isValidBrazilianPhone('(00) 99999-9999')).toBe(false);
    expect(isValidBrazilianPhone('12345')).toBe(false);
    expect(isValidBrazilianPhone('85333344444')).toBe(false);
  });
});

describe('normalização', () => {
  it('remove máscara de CPF e telefone', () => {
    expect(normalizeCpf('111.444.777-35')).toBe('11144477735');
    expect(normalizePhone('(85) 99999-9999')).toBe('85999999999');
  });
});
