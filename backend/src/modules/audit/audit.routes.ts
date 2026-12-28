import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { prisma } from '../../utils/prisma';

const listAuditQuerySchema = z.object({
  action: z.string().trim().optional(),
  entity: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export async function auditRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // GET /api/audit
  typedApp.get(
    '/',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN']),
      ],
      schema: { querystring: listAuditQuerySchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { action, entity, page, pageSize } = request.query;

      const where = {
        tenantId,
        ...(action ? { action: { contains: action, mode: 'insensitive' as const } } : {}),
        ...(entity ? { entity } : {}),
      };

      const [logs, total] = await Promise.all([
        prisma.auditLog.findMany({
          where,
          include: {
            user: { select: { id: true, name: true, email: true } },
          },
          orderBy: { createdAt: 'desc' },
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.auditLog.count({ where }),
      ]);

      return reply.send({
        logs,
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
      });
    }
  );
}
