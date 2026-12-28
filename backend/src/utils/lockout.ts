export interface LockoutStep {
  attempts: number;
  durationMs: number;
}

/**
 * Política de bloqueio progressivo por conta.
 * - 5 falhas consecutivas → bloqueio de 15 minutos
 * - 10 falhas consecutivas → bloqueio de 1 hora
 * O contador só é zerado em um login bem-sucedido.
 */
export const LOCKOUT_STEPS: LockoutStep[] = [
  { attempts: 5, durationMs: 15 * 60 * 1000 },
  { attempts: 10, durationMs: 60 * 60 * 1000 },
];

export function getLockoutDurationMs(attempts: number): number | null {
  let duration: number | null = null;
  for (const step of LOCKOUT_STEPS) {
    if (attempts >= step.attempts) {
      duration = step.durationMs;
    }
  }
  return duration;
}

export function isLocked(lockedUntil: Date | null | undefined, now: Date = new Date()): boolean {
  if (!lockedUntil) return false;
  return lockedUntil.getTime() > now.getTime();
}

export function retryAfterSeconds(lockedUntil: Date, now: Date = new Date()): number {
  return Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000));
}

export function formatRetryAfter(seconds: number): string {
  if (seconds < 60) return `${seconds} segundo(s)`;
  const minutes = Math.ceil(seconds / 60);
  if (minutes < 60) return `${minutes} minuto(s)`;
  const hours = Math.ceil(minutes / 60);
  return `${hours} hora(s)`;
}
