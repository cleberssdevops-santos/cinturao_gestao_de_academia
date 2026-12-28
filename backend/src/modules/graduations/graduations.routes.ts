import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { prisma } from '../../utils/prisma';
import { uuidParamsSchema } from '../../utils/schemas';
import { beltEnum } from '../athletes/athletes.schemas';
import { startOfUtcDay } from '../../utils/date';
import { recordAudit } from '../../utils/audit';
import { buildCandidates, getEligibilityAggregates } from './graduations.service';

const promoteBodySchema = z.object({
  athleteId: z.string().uuid('ID do atleta inválido'),
  belt: beltEnum,
  stripes: z.coerce.number().int().min(0).max(4),
  promotedAt: z
    .string()
    .trim()
    .refine((val) => val === '' || !Number.isNaN(Date.parse(val)), 'Data inválida')
    .optional(),
  notes: z.string().trim().optional().or(z.literal('')),
});

const settingsBodySchema = z.object({
  classesPerStripe: z.coerce.number().int().min(1).max(500),
});

export async function graduationRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // GET /api/graduations/eligible
  typedApp.get(
    '/eligible',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
    },
    async (request, reply) => {
      const { tenantId } = request.user;

      const [tenant, athletes, aggregates] = await Promise.all([
        prisma.tenant.findUnique({
          where: { id: tenantId },
          select: { classesPerStripe: true },
        }),
        prisma.athlete.findMany({
          where: { tenantId, status: 'ACTIVE', deletedAt: null },
          select: {
            id: true,
            fullName: true,
            nickname: true,
            photoUrl: true,
            belt: true,
            stripes: true,
            enrollmentDate: true,
          },
          orderBy: { fullName: 'asc' },
        }),
        getEligibilityAggregates(tenantId),
      ]);

      const classesPerStripe = tenant?.classesPerStripe ?? 30;
      const candidates = buildCandidates(athletes, classesPerStripe, aggregates);

      const eligibleCount = candidates.filter((c) => c.isEligible).length;
      const nearCount = candidates.filter(
        (c) => !c.isEligible && c.progressPercent >= 70
      ).length;

      return reply.send({
        classesPerStripe,
        summary: {
          totalActive: candidates.length,
          eligibleCount,
          nearCount,
        },
        candidates,
      });
    }
  );

  // GET /api/graduations/athletes/:id/history
  typedApp.get(
    '/athletes/:id/history',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: { params: uuidParamsSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;

      const [athlete, tenant, history, totalClasses] = await Promise.all([
        prisma.athlete.findFirst({
          where: { id, tenantId, deletedAt: null },
        }),
        prisma.tenant.findUnique({
          where: { id: tenantId },
          select: { classesPerStripe: true },
        }),
        prisma.beltHistory.findMany({
          where: { tenantId, athleteId: id },
          orderBy: [{ promotedAt: 'desc' }, { createdAt: 'desc' }],
        }),
        prisma.attendance.count({
          where: { tenantId, athleteId: id },
        }),
      ]);

      if (!athlete) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta não encontrado nesta unidade',
        });
      }

      const lastPromo = history[0] ? startOfUtcDay(history[0].promotedAt) : undefined;
      const classesSincePromotion = lastPromo
        ? await prisma.attendance.count({
            where: {
              tenantId,
              athleteId: id,
              checkInDate: { gte: lastPromo },
            },
          })
        : totalClasses;

      const classesPerStripe = tenant?.classesPerStripe ?? 30;

      return reply.send({
        athlete,
        totalClasses,
        classesSincePromotion,
        classesPerStripe,
        progressPercent: Math.min(
          100,
          Math.round((classesSincePromotion / classesPerStripe) * 100)
        ),
        history,
      });
    }
  );

  // POST /api/graduations/promote
  typedApp.post(
    '/promote',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { body: promoteBodySchema },
    },
    async (request, reply) => {
      const { tenantId, name: promoterName } = request.user;
      const { athleteId, belt, stripes, promotedAt, notes } = request.body;

      const athlete = await prisma.athlete.findFirst({
        where: { id: athleteId, tenantId, deletedAt: null },
      });

      if (!athlete) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta não encontrado nesta unidade',
        });
      }

      const totalClasses = await prisma.attendance.count({
        where: { tenantId, athleteId },
      });

      const promotionDate = promotedAt ? new Date(promotedAt) : new Date();

      const [record, updatedAthlete] = await prisma.$transaction([
        prisma.beltHistory.create({
          data: {
            tenantId,
            athleteId,
            belt,
            stripes,
            promotedAt: promotionDate,
            classesCountAtPromotion: totalClasses,
            promotedBy: promoterName,
            notes: notes?.trim() || null,
          },
        }),
        prisma.athlete.update({
          where: { id: athleteId },
          data: { belt, stripes },
        }),
      ]);

      await recordAudit(request, {
        action: 'graduation.promote',
        entity: 'Athlete',
        entityId: athleteId,
        metadata: { belt, stripes, promotedAt: promotionDate.toISOString() },
      });

      return reply.status(201).send({
        message: 'Graduação registrada com sucesso',
        historyEntry: record,
        athlete: updatedAthlete,
      });
    }
  );

  // PATCH /api/graduations/settings
  typedApp.patch(
    '/settings',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN']),
      ],
      schema: { body: settingsBodySchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { classesPerStripe } = request.body;

      const updated = await prisma.tenant.update({
        where: { id: tenantId },
        data: { classesPerStripe },
        select: { classesPerStripe: true },
      });

      await recordAudit(request, {
        action: 'graduation.settings_update',
        entity: 'Tenant',
        entityId: tenantId,
        metadata: { classesPerStripe: updated.classesPerStripe },
      });

      return reply.send({
        message: 'Meta de aulas atualizada com sucesso',
        classesPerStripe: updated.classesPerStripe,
      });
    }
  );
}
