import { createHash, randomBytes, randomUUID } from 'crypto';

export function generateOpaqueToken(bytes = 32): string {
  return randomBytes(bytes).toString('hex');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function generateJti(): string {
  return randomUUID();
}
