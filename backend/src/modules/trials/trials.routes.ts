import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { prisma } from '../../utils/prisma';
import { uuidParamsSchema } from '../../utils/schemas';
import { recordAudit } from '../../utils/audit';
import { formatLocalDate, toDateOnly } from '../../utils/date';
import { beltEnum } from '../athletes/athletes.schemas';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const TRIAL_STATUSES = ['SCHEDULED', 'ATTENDED', 'ENROLLED', 'DECLINED'] as const;

const listTrialsQuerySchema = z.object({
  status: z.enum(TRIAL_STATUSES).optional(),
  from: z.string().regex(dateRegex, 'Data deve estar no formato YYYY-MM-DD').optional(),
  to: z.string().regex(dateRegex, 'Data deve estar no formato YYYY-MM-DD').optional(),
});

const createTrialSchema = z.object({
  fullName: z.string().trim().min(2, 'Informe o nome do interessado'),
  phone: z.string().trim().min(8, 'Informe um telefone válido'),
  email: z
    .string()
    .trim()
    .email('E-mail inválido')
    .optional()
    .or(z.literal('')),
  source: z.string().trim().optional().or(z.literal('')),
  classGroupId: z.string().uuid('ID de turma inválido').optional().or(z.literal('')),
  scheduledDate: z.string().regex(dateRegex, 'Data deve estar no formato YYYY-MM-DD'),
  notes: z.string().trim().optional().or(z.literal('')),
});

const updateTrialSchema = z.object({
  fullName: z.string().trim().min(2, 'Informe o nome do interessado').optional(),
  phone: z.string().trim().min(8, 'Informe um telefone válido').optional(),
  email: z
    .string()
    .trim()
    .email('E-mail inválido')
    .optional()
    .or(z.literal('')),
  source: z.string().trim().optional().or(z.literal('')),
  classGroupId: z.string().uuid('ID de turma inválido').optional().or(z.literal('')),
  scheduledDate: z.string().regex(dateRegex, 'Data deve estar no formato YYYY-MM-DD').optional(),
  status: z.enum(TRIAL_STATUSES).optional(),
  notes: z.string().trim().optional().or(z.literal('')),
});

const convertTrialSchema = z.object({
  classGroupId: z.string().uuid('ID de turma inválido').optional().or(z.literal('')),
  belt: beltEnum.optional(),
  enrollmentDate: z.string().regex(dateRegex, 'Data deve estar no formato YYYY-MM-DD').optional(),
});

function cleanOptional(value: string | null | undefined): string | null {
  const trimmed = (value || '').trim();
  return trimmed.length > 0 ? trimmed : null;
}

function serializeTrial(t: {
  id: string;
  fullName: string;
  phone: string;
  email: string | null;
  source: string | null;
  classGroupId: string | null;
  scheduledDate: Date;
  status: string;
  notes: string | null;
  athleteId: string | null;
  createdAt: Date;
  updatedAt: Date;
  classGroup?: { id: string; name: string; startTime: string; endTime: string } | null;
  athlete?: { id: string; fullName: string } | null;
}) {
  return {
    id: t.id,
    fullName: t.fullName,
    phone: t.phone,
    email: t.email,
    source: t.source,
    classGroupId: t.classGroupId,
    classGroup: t.classGroup ?? null,
    scheduledDate: t.scheduledDate,
    status: t.status,
    notes: t.notes,
    athleteId: t.athleteId,
    athlete: t.athlete ?? null,
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

export async function trialRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // GET /api/trials
  typedApp.get(
    '/',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: { querystring: listTrialsQuerySchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { status, from, to } = request.query;

      const trials = await prisma.trialClass.findMany({
        where: {
          tenantId,
          ...(status ? { status } : {}),
          ...(from || to
            ? {
                scheduledDate: {
                  ...(from ? { gte: toDateOnly(from) } : {}),
                  ...(to ? { lte: toDateOnly(to) } : {}),
                },
              }
            : {}),
        },
        include: {
          classGroup: { select: { id: true, name: true, startTime: true, endTime: true } },
          athlete: { select: { id: true, fullName: true } },
        },
        orderBy: [{ scheduledDate: 'desc' }, { createdAt: 'desc' }],
      });

      const counts = trials.reduce<Record<string, number>>((acc, t) => {
        acc[t.status] = (acc[t.status] || 0) + 1;
        return acc;
      }, {});

      return reply.send({
        trials: trials.map(serializeTrial),
        summary: {
          total: trials.length,
          scheduled: counts.SCHEDULED || 0,
          attended: counts.ATTENDED || 0,
          enrolled: counts.ENROLLED || 0,
          declined: counts.DECLINED || 0,
        },
      });
    }
  );

  // POST /api/trials
  typedApp.post(
    '/',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { body: createTrialSchema },
    },
    async (request, reply) => {
      const { tenantId, sub: userId } = request.user;
      const body = request.body;

      if (body.classGroupId) {
        const classGroup = await prisma.classGroup.findFirst({
          where: { id: body.classGroupId, tenantId, deletedAt: null },
          select: { id: true },
        });
        if (!classGroup) {
          return reply.status(404).send({
            statusCode: 404,
            error: 'Not Found',
            message: 'Turma não encontrada nesta unidade',
          });
        }
      }

      const created = await prisma.trialClass.create({
        data: {
          tenantId,
          fullName: body.fullName,
          phone: body.phone,
          email: cleanOptional(body.email),
          source: cleanOptional(body.source),
          classGroupId: body.classGroupId || null,
          scheduledDate: toDateOnly(body.scheduledDate),
          notes: cleanOptional(body.notes),
          createdById: userId,
        },
        include: {
          classGroup: { select: { id: true, name: true, startTime: true, endTime: true } },
          athlete: { select: { id: true, fullName: true } },
        },
      });

      await recordAudit(request, {
        action: 'trial.create',
        entity: 'TrialClass',
        entityId: created.id,
        metadata: { fullName: created.fullName, scheduledDate: body.scheduledDate },
      });

      return reply.status(201).send({
        message: 'Aula experimental agendada com sucesso',
        trial: serializeTrial(created),
      });
    }
  );

  // PATCH /api/trials/:id
  typedApp.patch(
    '/:id',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { params: uuidParamsSchema, body: updateTrialSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;
      const body = request.body;

      const existing = await prisma.trialClass.findFirst({
        where: { id, tenantId },
      });
      if (!existing) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Aula experimental não encontrada nesta unidade',
        });
      }

      if (body.classGroupId) {
        const classGroup = await prisma.classGroup.findFirst({
          where: { id: body.classGroupId, tenantId, deletedAt: null },
          select: { id: true },
        });
        if (!classGroup) {
          return reply.status(404).send({
            statusCode: 404,
            error: 'Not Found',
            message: 'Turma não encontrada nesta unidade',
          });
        }
      }

      const updated = await prisma.trialClass.update({
        where: { id },
        data: {
          ...(body.fullName !== undefined ? { fullName: body.fullName } : {}),
          ...(body.phone !== undefined ? { phone: body.phone } : {}),
          ...(body.email !== undefined ? { email: cleanOptional(body.email) } : {}),
          ...(body.source !== undefined ? { source: cleanOptional(body.source) } : {}),
          ...(body.classGroupId !== undefined
            ? { classGroupId: body.classGroupId || null }
            : {}),
          ...(body.scheduledDate !== undefined
            ? { scheduledDate: toDateOnly(body.scheduledDate) }
            : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.notes !== undefined ? { notes: cleanOptional(body.notes) } : {}),
        },
        include: {
          classGroup: { select: { id: true, name: true, startTime: true, endTime: true } },
          athlete: { select: { id: true, fullName: true } },
        },
      });

      await recordAudit(request, {
        action: 'trial.update',
        entity: 'TrialClass',
        entityId: updated.id,
        metadata: { status: updated.status },
      });

      return reply.send({
        message: 'Aula experimental atualizada com sucesso',
        trial: serializeTrial(updated),
      });
    }
  );

  // DELETE /api/trials/:id
  typedApp.delete(
    '/:id',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { params: uuidParamsSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;

      const existing = await prisma.trialClass.findFirst({
        where: { id, tenantId },
      });
      if (!existing) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Aula experimental não encontrada nesta unidade',
        });
      }

      await prisma.trialClass.delete({ where: { id } });

      await recordAudit(request, {
        action: 'trial.delete',
        entity: 'TrialClass',
        entityId: id,
        metadata: { fullName: existing.fullName },
      });

      return reply.send({ message: 'Aula experimental removida com sucesso' });
    }
  );

  // POST /api/trials/:id/convert - Converte o interessado em aluno
  typedApp.post(
    '/:id/convert',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { params: uuidParamsSchema, body: convertTrialSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;
      const body = request.body;

      const trial = await prisma.trialClass.findFirst({
        where: { id, tenantId },
      });
      if (!trial) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Aula experimental não encontrada nesta unidade',
        });
      }
      if (trial.athleteId) {
        return reply.status(409).send({
          statusCode: 409,
          error: 'Conflict',
          code: 'ALREADY_CONVERTED',
          message: 'Este interessado já foi convertido em aluno.',
          athleteId: trial.athleteId,
        });
      }

      const classGroupId = body.classGroupId || trial.classGroupId || null;
      let classGroup: { id: string; name: string; capacity: number | null } | null = null;
      if (classGroupId) {
        classGroup = await prisma.classGroup.findFirst({
          where: { id: classGroupId, tenantId, deletedAt: null },
          select: { id: true, name: true, capacity: true },
        });
        if (!classGroup) {
          return reply.status(404).send({
            statusCode: 404,
            error: 'Not Found',
            message: 'Turma não encontrada nesta unidade',
          });
        }
      }

      const enrollmentDate = body.enrollmentDate
        ? toDateOnly(body.enrollmentDate)
        : toDateOnly(formatLocalDate());
      const trialDateLabel = trial.scheduledDate.toISOString().slice(0, 10).split('-').reverse().join('/');
      const notesParts = [
        `Aula experimental em ${trialDateLabel}`,
        trial.source ? `Origem: ${trial.source}` : null,
        trial.notes ? trial.notes : null,
      ].filter(Boolean);

      const athlete = await prisma.$transaction(async (tx) => {
        const created = await tx.athlete.create({
          data: {
            tenantId,
            fullName: trial.fullName,
            phone: trial.phone,
            email: trial.email,
            belt: body.belt ?? 'WHITE',
            stripes: 0,
            enrollmentDate,
            status: 'ACTIVE',
            notes: notesParts.join(' · '),
          },
        });

        await tx.trialClass.update({
          where: { id: trial.id },
          data: { status: 'ENROLLED', athleteId: created.id },
        });

        return created;
      });

      let enrolled = false;
      let classFull = false;
      if (classGroup) {
        const enrolledCount = await prisma.classEnrollment.count({
          where: { tenantId, classGroupId: classGroup.id, athlete: { deletedAt: null } },
        });
        if (classGroup.capacity !== null && enrolledCount >= classGroup.capacity) {
          classFull = true;
        } else {
          await prisma.classEnrollment.create({
            data: { tenantId, athleteId: athlete.id, classGroupId: classGroup.id },
          });
          enrolled = true;
        }
      }

      await recordAudit(request, {
        action: 'trial.convert',
        entity: 'TrialClass',
        entityId: trial.id,
        metadata: { athleteId: athlete.id, classGroupId, enrolled, classFull },
      });

      return reply.status(201).send({
        message: classFull
          ? `Aluno criado, mas a turma "${classGroup?.name}" está cheia. Use a lista de espera ou aumente as vagas.`
          : 'Interessado convertido em aluno com sucesso',
        athlete,
        enrolled,
        classFull,
      });
    }
  );
}
