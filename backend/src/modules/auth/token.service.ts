import { FastifyInstance } from 'fastify';
import { prisma } from '../../utils/prisma';
import { JWTPayload } from '../../utils/auth';
import { generateJti } from '../../utils/tokens';
import { parseDurationMs } from '../../utils/date';
import { env } from '../../config/env';

export interface RefreshMeta {
  userAgent?: string | null;
  ipAddress?: string | null;
}

export async function issueRefreshToken(
  app: FastifyInstance,
  payload: JWTPayload,
  meta: RefreshMeta = {}
): Promise<{ token: string; jti: string }> {
  const jti = generateJti();
  const expiresAt = new Date(Date.now() + parseDurationMs(env.JWT_REFRESH_EXPIRES_IN));

  await prisma.refreshToken.create({
    data: {
      jti,
      userId: payload.sub,
      tenantId: payload.tenantId,
      expiresAt,
      userAgent: meta.userAgent ?? null,
      ipAddress: meta.ipAddress ?? null,
    },
  });

  const token = app.generateRefreshToken({ ...payload, jti });
  return { token, jti };
}

export async function findActiveRefreshToken(jti: string) {
  const record = await prisma.refreshToken.findUnique({ where: { jti } });
  if (!record) return null;
  if (record.revokedAt) return null;
  if (record.expiresAt.getTime() <= Date.now()) return null;
  return record;
}

export async function revokeRefreshTokenByJti(jti: string, replacedByJti?: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { jti, revokedAt: null },
    data: {
      revokedAt: new Date(),
      ...(replacedByJti ? { replacedByJti } : {}),
    },
  });
}

export async function revokeAllRefreshTokensForUser(userId: string): Promise<void> {
  await prisma.refreshToken.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
