import { FastifyRequest } from 'fastify';
import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export interface AuditEntry {
  action: string;
  entity: string;
  entityId?: string | null;
  tenantId?: string | null;
  userId?: string | null;
  metadata?: Prisma.InputJsonValue;
}

export async function recordAudit(request: FastifyRequest, entry: AuditEntry): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        tenantId: entry.tenantId ?? request.user?.tenantId ?? null,
        userId: entry.userId ?? request.user?.sub ?? null,
        metadata: entry.metadata,
        ipAddress: request.ip ?? null,
        userAgent: request.headers['user-agent'] ?? null,
      },
    });
  } catch (error) {
    request.log.warn({ err: error }, 'Falha ao registrar auditoria');
  }
}
