import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { prisma } from '../../utils/prisma';
import { uuidParamsSchema } from '../../utils/schemas';
import { recordAudit } from '../../utils/audit';

const createClassSchema = z.object({
  name: z.string().trim().min(2, 'Nome da turma deve ter pelo menos 2 caracteres'),
  instructorName: z.string().trim().optional().or(z.literal('')),
  daysOfWeek: z.string().trim().min(2, 'Informe os dias da semana'),
  startTime: z.string().trim().min(4, 'Informe o horário de início'),
  endTime: z.string().trim().min(4, 'Informe o horário de término'),
  isActive: z.boolean().default(true),
});

const updateClassSchema = createClassSchema.partial();

const enrollAthletesBodySchema = z.object({
  athleteIds: z.array(z.string().uuid('ID de atleta inválido')).min(1, 'Selecione pelo menos um atleta'),
});

const classAthleteParamsSchema = z.object({
  id: z.string().uuid('ID inválido'),
  athleteId: z.string().uuid('ID de atleta inválido'),
});

export async function classRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // GET /api/classes
  typedApp.get(
    '/',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const classes = await prisma.classGroup.findMany({
        where: { tenantId, deletedAt: null },
        include: {
          _count: { select: { attendances: true } },
          classEnrollments: {
            where: { athlete: { deletedAt: null } },
            select: { id: true },
          },
        },
        orderBy: [{ isActive: 'desc' }, { startTime: 'asc' }, { name: 'asc' }],
      });

      return reply.send({
        classes: classes.map((c) => ({
          id: c.id,
          name: c.name,
          instructorName: c.instructorName,
          daysOfWeek: c.daysOfWeek,
          startTime: c.startTime,
          endTime: c.endTime,
          isActive: c.isActive,
          attendancesCount: c._count.attendances,
          studentsCount: c.classEnrollments.length,
          createdAt: c.createdAt,
        })),
      });
    }
  );

  // POST /api/classes
  typedApp.post(
    '/',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { body: createClassSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const body = request.body;

      const created = await prisma.classGroup.create({
        data: {
          tenantId,
          name: body.name,
          instructorName: body.instructorName?.trim() || null,
          daysOfWeek: body.daysOfWeek,
          startTime: body.startTime,
          endTime: body.endTime,
          isActive: body.isActive,
        },
      });

      await recordAudit(request, {
        action: 'class.create',
        entity: 'ClassGroup',
        entityId: created.id,
        metadata: { name: created.name },
      });

      return reply.status(201).send({
        message: 'Turma criada com sucesso',
        classGroup: {
          ...created,
          attendancesCount: 0,
        },
      });
    }
  );

  // PATCH /api/classes/:id
  typedApp.patch(
    '/:id',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: {
        params: uuidParamsSchema,
        body: updateClassSchema,
      },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;
      const body = request.body;

      const existing = await prisma.classGroup.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!existing) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Turma não encontrada nesta unidade',
        });
      }

      const updated = await prisma.classGroup.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.instructorName !== undefined
            ? { instructorName: body.instructorName.trim() || null }
            : {}),
          ...(body.daysOfWeek !== undefined ? { daysOfWeek: body.daysOfWeek } : {}),
          ...(body.startTime !== undefined ? { startTime: body.startTime } : {}),
          ...(body.endTime !== undefined ? { endTime: body.endTime } : {}),
          ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
        },
        include: {
          _count: { select: { attendances: true } },
          classEnrollments: {
            where: { athlete: { deletedAt: null } },
            select: { id: true },
          },
        },
      });

      await recordAudit(request, {
        action: 'class.update',
        entity: 'ClassGroup',
        entityId: updated.id,
        metadata: { name: updated.name },
      });

      return reply.send({
        message: 'Turma atualizada com sucesso',
        classGroup: {
          id: updated.id,
          name: updated.name,
          instructorName: updated.instructorName,
          daysOfWeek: updated.daysOfWeek,
          startTime: updated.startTime,
          endTime: updated.endTime,
          isActive: updated.isActive,
          attendancesCount: updated._count.attendances,
          studentsCount: updated.classEnrollments.length,
          createdAt: updated.createdAt,
        },
      });
    }
  );

  // GET /api/classes/:id/athletes - Alunos vinculados à turma
  typedApp.get(
    '/:id/athletes',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: { params: uuidParamsSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;

      const classGroup = await prisma.classGroup.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!classGroup) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Turma não encontrada nesta unidade',
        });
      }

      const enrollments = await prisma.classEnrollment.findMany({
        where: {
          tenantId,
          classGroupId: id,
          athlete: { deletedAt: null },
        },
        include: {
          athlete: {
            select: {
              id: true,
              fullName: true,
              nickname: true,
              photoUrl: true,
              belt: true,
              stripes: true,
              status: true,
              phone: true,
            },
          },
        },
        orderBy: { athlete: { fullName: 'asc' } },
      });

      return reply.send({
        athletes: enrollments.map((e) => e.athlete),
      });
    }
  );

  // POST /api/classes/:id/athletes - Vincula atletas à turma
  typedApp.post(
    '/:id/athletes',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: {
        params: uuidParamsSchema,
        body: enrollAthletesBodySchema,
      },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;
      const { athleteIds } = request.body;

      const classGroup = await prisma.classGroup.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!classGroup) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Turma não encontrada nesta unidade',
        });
      }

      const validAthletes = await prisma.athlete.findMany({
        where: { tenantId, deletedAt: null, id: { in: athleteIds } },
        select: { id: true },
      });

      if (validAthletes.length === 0) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Nenhum atleta válido encontrado nesta unidade',
        });
      }

      const result = await prisma.classEnrollment.createMany({
        data: validAthletes.map((a) => ({
          tenantId,
          athleteId: a.id,
          classGroupId: id,
        })),
        skipDuplicates: true,
      });

      await recordAudit(request, {
        action: 'class.enroll_athletes',
        entity: 'ClassGroup',
        entityId: id,
        metadata: {
          classGroupId: id,
          athleteIds: validAthletes.map((a) => a.id),
          createdCount: result.count,
        },
      });

      return reply.status(201).send({
        message:
          result.count === 1
            ? 'Aluno vinculado à turma com sucesso'
            : `${result.count} aluno(s) vinculado(s) à turma com sucesso`,
        createdCount: result.count,
      });
    }
  );

  // DELETE /api/classes/:id/athletes/:athleteId - Desvincula atleta da turma
  typedApp.delete(
    '/:id/athletes/:athleteId',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { params: classAthleteParamsSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id, athleteId } = request.params;

      const classGroup = await prisma.classGroup.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!classGroup) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Turma não encontrada nesta unidade',
        });
      }

      const enrollment = await prisma.classEnrollment.findUnique({
        where: {
          athleteId_classGroupId: { athleteId, classGroupId: id },
        },
      });
      if (!enrollment || enrollment.tenantId !== tenantId) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Aluno não está vinculado a esta turma',
        });
      }

      await prisma.classEnrollment.delete({ where: { id: enrollment.id } });

      await recordAudit(request, {
        action: 'class.unenroll_athlete',
        entity: 'ClassGroup',
        entityId: id,
        metadata: { classGroupId: id, athleteId },
      });

      return reply.send({ message: 'Aluno desvinculado da turma com sucesso' });
    }
  );

  // DELETE /api/classes/:id
  typedApp.delete(
    '/:id',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN']),
      ],
      schema: { params: uuidParamsSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;

      const existing = await prisma.classGroup.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!existing) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Turma não encontrada nesta unidade',
        });
      }

      await prisma.classGroup.update({
        where: { id },
        data: { deletedAt: new Date() },
      });

      await recordAudit(request, {
        action: 'class.delete',
        entity: 'ClassGroup',
        entityId: id,
        metadata: { name: existing.name },
      });

      return reply.send({ message: 'Turma removida com sucesso' });
    }
  );

  // POST /api/classes/:id/restore
  typedApp.post(
    '/:id/restore',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN']),
      ],
      schema: { params: uuidParamsSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;

      const existing = await prisma.classGroup.findFirst({
        where: { id, tenantId, deletedAt: { not: null } },
      });
      if (!existing) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Turma removida não encontrada nesta unidade',
        });
      }

      const classGroup = await prisma.classGroup.update({
        where: { id },
        data: { deletedAt: null },
      });

      await recordAudit(request, {
        action: 'class.restore',
        entity: 'ClassGroup',
        entityId: id,
        metadata: { name: existing.name },
      });

      return reply.send({
        message: 'Turma restaurada com sucesso',
        classGroup,
      });
    }
  );
}
