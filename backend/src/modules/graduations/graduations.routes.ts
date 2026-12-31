import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { prisma } from '../../utils/prisma';
import { uuidParamsSchema } from '../../utils/schemas';
import { beltEnum } from '../athletes/athletes.schemas';
import { startOfUtcDay } from '../../utils/date';
import { recordAudit } from '../../utils/audit';
import {
  BELT_AGE_GROUPS,
  ageGroupForBirthDate,
  buildCandidates,
  defaultRule,
  evaluateCriteria,
  getEligibilityAggregates,
  loadTenantRules,
  resolveRule,
} from './graduations.service';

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

const ruleItemSchema = z.object({
  belt: beltEnum,
  ageGroup: z.enum(['CHILD', 'ADULT']),
  classesPerStripe: z.coerce.number().int().min(1).max(500),
  minMonthsInBelt: z.coerce.number().int().min(0).max(240).default(0),
  minTechnicalScore: z.coerce.number().int().min(0).max(10).nullable().optional(),
  minBehaviorScore: z.coerce.number().int().min(0).max(10).nullable().optional(),
  requireCompetition: z.boolean().default(false),
});

const rulesBodySchema = z.object({
  rules: z.array(ruleItemSchema).min(1, 'Informe pelo menos uma regra'),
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

      const [tenant, athletes, aggregates, rules] = await Promise.all([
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
            birthDate: true,
            technicalEvaluation: true,
            behaviorEvaluation: true,
            competitionResults: true,
          },
          orderBy: { fullName: 'asc' },
        }),
        getEligibilityAggregates(tenantId),
        loadTenantRules(tenantId),
      ]);

      const classesPerStripe = tenant?.classesPerStripe ?? 30;
      const candidates = buildCandidates(athletes, rules, classesPerStripe, aggregates);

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

      const [athlete, tenant, history, totalClasses, rules] = await Promise.all([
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
          include: { promotedByUser: { select: { id: true, name: true } } },
        }),
        prisma.attendance.count({
          where: { tenantId, athleteId: id },
        }),
        loadTenantRules(tenantId),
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

      const defaultClassesPerStripe = tenant?.classesPerStripe ?? 30;
      const ageGroup = ageGroupForBirthDate(athlete.birthDate);
      const rule = resolveRule(athlete.belt, ageGroup, rules, defaultClassesPerStripe);
      const aggregates = {
        totalClasses: new Map([[id, totalClasses]]),
        classesSincePromotion: new Map([[id, classesSincePromotion]]),
        lastCheckIn: new Map<string, Date>(),
        lastPromotion: new Map(lastPromo ? [[id, lastPromo]] : []),
      };
      const criteria = evaluateCriteria(athlete, rule, aggregates);
      const pendingCriteria = criteria.filter((c) => c.required && !c.met).map((c) => c.label);

      return reply.send({
        athlete,
        totalClasses,
        classesSincePromotion,
        classesPerStripe: rule.classesPerStripe,
        progressPercent: Math.min(
          100,
          Math.round((classesSincePromotion / rule.classesPerStripe) * 100)
        ),
        ageGroup,
        rule,
        criteria,
        isEligible: pendingCriteria.length === 0,
        pendingCriteria,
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
      const { tenantId, name: promoterName, sub: promoterId } = request.user;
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
            promotedById: promoterId,
            notes: notes?.trim() || null,
          },
          include: { promotedByUser: { select: { id: true, name: true } } },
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

  // GET /api/graduations/rules - Regras efetivas por faixa e faixa etária
  typedApp.get(
    '/rules',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
    },
    async (request, reply) => {
      const { tenantId } = request.user;

      const [tenant, stored] = await Promise.all([
        prisma.tenant.findUnique({
          where: { id: tenantId },
          select: { classesPerStripe: true },
        }),
        loadTenantRules(tenantId),
      ]);

      const defaultClassesPerStripe = tenant?.classesPerStripe ?? 30;
      const rules = BELT_AGE_GROUPS.map(({ belt, ageGroup }) => {
        const configured = stored.find((r) => r.belt === belt && r.ageGroup === ageGroup);
        return {
          ...(configured ?? defaultRule(belt, ageGroup, defaultClassesPerStripe)),
          configured: Boolean(configured),
        };
      });

      return reply.send({ defaultClassesPerStripe, rules });
    }
  );

  // PUT /api/graduations/rules - Salva as regras por faixa e faixa etária
  typedApp.put(
    '/rules',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN']),
      ],
      schema: { body: rulesBodySchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { rules } = request.body;

      await prisma.$transaction(
        rules.map((rule) =>
          prisma.graduationRule.upsert({
            where: {
              tenantId_belt_ageGroup: {
                tenantId,
                belt: rule.belt,
                ageGroup: rule.ageGroup,
              },
            },
            create: {
              tenantId,
              belt: rule.belt,
              ageGroup: rule.ageGroup,
              classesPerStripe: rule.classesPerStripe,
              minMonthsInBelt: rule.minMonthsInBelt,
              minTechnicalScore: rule.minTechnicalScore ?? null,
              minBehaviorScore: rule.minBehaviorScore ?? null,
              requireCompetition: rule.requireCompetition,
            },
            update: {
              classesPerStripe: rule.classesPerStripe,
              minMonthsInBelt: rule.minMonthsInBelt,
              minTechnicalScore: rule.minTechnicalScore ?? null,
              minBehaviorScore: rule.minBehaviorScore ?? null,
              requireCompetition: rule.requireCompetition,
            },
          })
        )
      );

      await recordAudit(request, {
        action: 'graduation.rules_update',
        entity: 'GraduationRule',
        entityId: tenantId,
        metadata: { rules },
      });

      return reply.send({
        message: 'Regras de graduação atualizadas com sucesso',
        rules,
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
