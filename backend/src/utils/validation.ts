export function onlyDigits(value: string): string {
  return value.replace(/\D/g, '');
}

export function normalizeCpf(value: string): string {
  return onlyDigits(value);
}

/**
 * Valida CPF brasileiro com dígitos verificadores.
 * Rejeita tamanho diferente de 11 e sequências repetidas (000..., 111..., etc.).
 */
export function isValidCpf(value: string): boolean {
  const cpf = onlyDigits(value);
  if (cpf.length !== 11) return false;
  if (/^(\d)\1{10}$/.test(cpf)) return false;

  const calcDigit = (length: number): number => {
    let sum = 0;
    for (let i = 0; i < length; i += 1) {
      sum += Number(cpf[i]) * (length + 1 - i);
    }
    const remainder = (sum * 10) % 11;
    return remainder === 10 ? 0 : remainder;
  };

  const firstDigit = calcDigit(9);
  if (firstDigit !== Number(cpf[9])) return false;

  const secondDigit = calcDigit(10);
  return secondDigit === Number(cpf[10]);
}

export function normalizePhone(value: string): string {
  return onlyDigits(value);
}

/**
 * Valida telefone brasileiro: DDD (11–99) + 8 dígitos (fixo) ou 9 dígitos (celular, iniciando em 9).
 * Aceita entrada com máscara; valida apenas os dígitos.
 */
export function isValidBrazilianPhone(value: string): boolean {
  const digits = onlyDigits(value);
  if (digits.length !== 10 && digits.length !== 11) return false;

  const ddd = Number(digits.slice(0, 2));
  if (ddd < 11 || ddd > 99) return false;

  const subscriber = digits.slice(2);
  if (digits.length === 11) {
    return subscriber.startsWith('9');
  }
  // Fixo: primeiro dígito do assinante não pode ser 0
  return !subscriber.startsWith('0');
}
