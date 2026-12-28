import { prisma } from './prisma';

export interface HealthPayload {
  status: 'ok' | 'error';
  service: string;
  database: 'up' | 'down' | 'not_checked';
  timestamp: string;
  uptimeSeconds: number;
}

export async function checkDatabase(): Promise<boolean> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return true;
  } catch {
    return false;
  }
}

export function buildHealthPayload(
  databaseUp: boolean | null,
  uptimeSeconds: number,
  now: Date = new Date()
): HealthPayload {
  const database = databaseUp === null ? 'not_checked' : databaseUp ? 'up' : 'down';
  const healthy = databaseUp === null ? true : databaseUp;
  return {
    status: healthy ? 'ok' : 'error',
    service: 'keybjj-api',
    database,
    timestamp: now.toISOString(),
    uptimeSeconds: Math.floor(uptimeSeconds),
  };
}
