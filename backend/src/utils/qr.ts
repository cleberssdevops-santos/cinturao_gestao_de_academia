const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Extrai o ID do atleta a partir do conteúdo do QR Code do cartão.
 * Aceita o formato gravado no cartão ("athlete:<uuid>") e também o UUID puro.
 */
export function extractAthleteIdFromQr(raw: string): string | null {
  const value = (raw || '').trim();
  if (!value) return null;
  const match = /^athlete:(.+)$/i.exec(value);
  const candidate = (match ? match[1] : value).trim();
  return UUID_REGEX.test(candidate) ? candidate.toLowerCase() : null;
}
