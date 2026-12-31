import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { prisma } from '../../utils/prisma';
import { uuidParamsSchema } from '../../utils/schemas';
import { recordAudit } from '../../utils/audit';
import {
  formatWeekDays,
  normalizeWeekDays,
  parseLegacyDaysOfWeek,
} from '../../utils/weekdays';

const weekDaysSchema = z
  .array(z.coerce.number().int().min(0, 'Dia inválido').max(6, 'Dia inválido'))
  .min(1, 'Selecione pelo menos um dia da semana');

const optionalCapacity = z
  .preprocess(
    (value) => (value === '' || value === null ? null : value),
    z.union([
      z.null(),
      z.coerce.number().int().min(1, 'Vagas deve ser no mínimo 1').max(500, 'Vagas deve ser no máximo 500'),
    ])
  )
  .optional();

const createClassSchema = z
  .object({
    name: z.string().trim().min(2, 'Nome da turma deve ter pelo menos 2 caracteres'),
    instructorName: z.string().trim().optional().or(z.literal('')),
    weekDays: weekDaysSchema.optional(),
    daysOfWeek: z.string().trim().optional().or(z.literal('')),
    room: z.string().trim().optional().or(z.literal('')),
    capacity: optionalCapacity,
    startTime: z.string().trim().min(4, 'Informe o horário de início'),
    endTime: z.string().trim().min(4, 'Informe o horário de término'),
    isActive: z.boolean().default(true),
  })
  .refine(
    (data) =>
      (data.weekDays && data.weekDays.length > 0) ||
      (data.daysOfWeek && data.daysOfWeek.trim().length >= 2),
    { message: 'Selecione pelo menos um dia da semana', path: ['weekDays'] }
  );

const updateClassSchema = z.object({
  name: z.string().trim().min(2, 'Nome da turma deve ter pelo menos 2 caracteres').optional(),
  instructorName: z.string().trim().optional().or(z.literal('')),
  weekDays: weekDaysSchema.optional(),
  daysOfWeek: z.string().trim().optional().or(z.literal('')),
  room: z.string().trim().optional().or(z.literal('')),
  capacity: optionalCapacity,
  startTime: z.string().trim().min(4, 'Informe o horário de início').optional(),
  endTime: z.string().trim().min(4, 'Informe o horário de término').optional(),
  isActive: z.boolean().optional(),
});

/** Resolve os dias a partir da lista estruturada ou do texto legado. */
function resolveDaysInput(input: { weekDays?: number[]; daysOfWeek?: string }): number[] {
  if (input.weekDays && input.weekDays.length > 0) {
    return normalizeWeekDays(input.weekDays);
  }
  if (input.daysOfWeek) {
    return parseLegacyDaysOfWeek(input.daysOfWeek);
  }
  return [];
}

function serializeClass(c: {
  id: string;
  name: string;
  instructorName: string | null;
  daysOfWeek: string;
  weekDays: number[];
  room: string | null;
  capacity?: number | null;
  startTime: string;
  endTime: string;
  isActive: boolean;
  createdAt: Date;
  attendancesCount: number;
  studentsCount: number;
  waitlistCount?: number;
  waitlistNotifiedCount?: number;
}) {
  const weekDays = resolveClassWeekDaysSafe(c.weekDays, c.daysOfWeek);
  return {
    id: c.id,
    name: c.name,
    instructorName: c.instructorName,
    daysOfWeek: weekDays.length > 0 ? formatWeekDays(weekDays) : c.daysOfWeek,
    weekDays,
    room: c.room,
    capacity: c.capacity ?? null,
    startTime: c.startTime,
    endTime: c.endTime,
    isActive: c.isActive,
    attendancesCount: c.attendancesCount,
    studentsCount: c.studentsCount,
    waitlistCount: c.waitlistCount ?? 0,
    waitlistNotifiedCount: c.waitlistNotifiedCount ?? 0,
    createdAt: c.createdAt,
  };
}

function resolveClassWeekDaysSafe(weekDays: number[] | null | undefined, daysOfWeek: string): number[] {
  if (weekDays && weekDays.length > 0) return normalizeWeekDays(weekDays);
  return parseLegacyDaysOfWeek(daysOfWeek);
}

const enrollAthletesBodySchema = z.object({
  athleteIds: z.array(z.string().uuid('ID de atleta inválido')).min(1, 'Selecione pelo menos um atleta'),
  waitlist: z.boolean().optional(),
});

const classAthleteParamsSchema = z.object({
  id: z.string().uuid('ID inválido'),
  athleteId: z.string().uuid('ID de atleta inválido'),
});

const waitlistBodySchema = z.object({
  athleteId: z.string().uuid('ID de atleta inválido'),
});

interface NotifiedWaitlistEntry {
  id: string;
  athleteId: string;
  fullName: string;
  phone: string | null;
  position: number;
}

/**
 * Quando há vaga livre (turma sem capacidade ou com alunos abaixo das vagas),
 * marca o próximo da lista de espera como avisado e devolve os dados para a tela.
 */
async function notifyNextWaitlist(
  tenantId: string,
  classGroupId: string
): Promise<NotifiedWaitlistEntry | null> {
  const classGroup = await prisma.classGroup.findFirst({
    where: { id: classGroupId, tenantId, deletedAt: null },
    select: { capacity: true },
  });
  if (!classGroup) return null;

  const [enrolled, waitlist] = await Promise.all([
    prisma.classEnrollment.count({
      where: { tenantId, classGroupId, athlete: { deletedAt: null } },
    }),
    prisma.classWaitlist.findMany({
      where: { tenantId, classGroupId },
      orderBy: { createdAt: 'asc' },
      include: { athlete: { select: { id: true, fullName: true, phone: true } } },
    }),
  ]);

  if (waitlist.length === 0) return null;
  if (classGroup.capacity !== null && enrolled >= classGroup.capacity) return null;

  const next = waitlist.find((entry) => !entry.notifiedAt) ?? waitlist[0];
  if (!next.notifiedAt) {
    await prisma.classWaitlist.update({
      where: { id: next.id },
      data: { notifiedAt: new Date() },
    });
  }

  return {
    id: next.id,
    athleteId: next.athleteId,
    fullName: next.athlete.fullName,
    phone: next.athlete.phone,
    position: waitlist.findIndex((entry) => entry.id === next.id) + 1,
  };
}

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
          waitlist: {
            select: { id: true, notifiedAt: true },
          },
        },
        orderBy: [{ isActive: 'desc' }, { startTime: 'asc' }, { name: 'asc' }],
      });

      return reply.send({
        classes: classes.map((c) =>
          serializeClass({
            id: c.id,
            name: c.name,
            instructorName: c.instructorName,
            daysOfWeek: c.daysOfWeek,
            weekDays: c.weekDays,
            room: c.room,
            capacity: c.capacity,
            startTime: c.startTime,
            endTime: c.endTime,
            isActive: c.isActive,
            createdAt: c.createdAt,
            attendancesCount: c._count.attendances,
            studentsCount: c.classEnrollments.length,
            waitlistCount: c.waitlist.length,
            waitlistNotifiedCount: c.waitlist.filter((w) => w.notifiedAt).length,
          })
        ),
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

      const weekDays = resolveDaysInput(body);
      if (weekDays.length === 0) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Selecione pelo menos um dia da semana',
        });
      }

      const created = await prisma.classGroup.create({
        data: {
          tenantId,
          name: body.name,
          instructorName: body.instructorName?.trim() || null,
          daysOfWeek: formatWeekDays(weekDays),
          weekDays,
          room: body.room?.trim() || null,
          capacity: body.capacity ?? null,
          startTime: body.startTime,
          endTime: body.endTime,
          isActive: body.isActive,
        },
      });

      await recordAudit(request, {
        action: 'class.create',
        entity: 'ClassGroup',
        entityId: created.id,
        metadata: { name: created.name, weekDays, capacity: created.capacity },
      });

      return reply.status(201).send({
        message: 'Turma criada com sucesso',
        classGroup: serializeClass({
          id: created.id,
          name: created.name,
          instructorName: created.instructorName,
          daysOfWeek: created.daysOfWeek,
          weekDays: created.weekDays,
          room: created.room,
          capacity: created.capacity,
          startTime: created.startTime,
          endTime: created.endTime,
          isActive: created.isActive,
          createdAt: created.createdAt,
          attendancesCount: 0,
          studentsCount: 0,
        }),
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

      const daysProvided = body.weekDays !== undefined || body.daysOfWeek !== undefined;
      const weekDays = daysProvided ? resolveDaysInput(body) : undefined;
      if (daysProvided && (!weekDays || weekDays.length === 0)) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Selecione pelo menos um dia da semana',
        });
      }

      const updated = await prisma.classGroup.update({
        where: { id },
        data: {
          ...(body.name !== undefined ? { name: body.name } : {}),
          ...(body.instructorName !== undefined
            ? { instructorName: body.instructorName.trim() || null }
            : {}),
          ...(weekDays !== undefined
            ? { weekDays, daysOfWeek: formatWeekDays(weekDays) }
            : {}),
          ...(body.room !== undefined ? { room: body.room.trim() || null } : {}),
          ...(body.capacity !== undefined ? { capacity: body.capacity } : {}),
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
          waitlist: { select: { id: true, notifiedAt: true } },
        },
      });

      // Aumentou a capacidade e há fila? Avisa o próximo da lista de espera.
      const waitlistNotified =
        body.capacity !== undefined ? await notifyNextWaitlist(tenantId, updated.id) : null;

      await recordAudit(request, {
        action: 'class.update',
        entity: 'ClassGroup',
        entityId: updated.id,
        metadata: { name: updated.name, weekDays: updated.weekDays, capacity: updated.capacity },
      });

      return reply.send({
        message: 'Turma atualizada com sucesso',
        classGroup: serializeClass({
          id: updated.id,
          name: updated.name,
          instructorName: updated.instructorName,
          daysOfWeek: updated.daysOfWeek,
          weekDays: updated.weekDays,
          room: updated.room,
          capacity: updated.capacity,
          startTime: updated.startTime,
          endTime: updated.endTime,
          isActive: updated.isActive,
          createdAt: updated.createdAt,
          attendancesCount: updated._count.attendances,
          studentsCount: updated.classEnrollments.length,
          waitlistCount: updated.waitlist.length,
          waitlistNotifiedCount: updated.waitlist.filter((w) => w.notifiedAt).length,
        }),
        waitlistNotified,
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
      const { athleteIds, waitlist } = request.body;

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

      // Capacidade: só conta quem ainda não está vinculado
      const alreadyEnrolled = await prisma.classEnrollment.findMany({
        where: { tenantId, classGroupId: id, athleteId: { in: validAthletes.map((a) => a.id) } },
        select: { athleteId: true },
      });
      const alreadyIds = new Set(alreadyEnrolled.map((e) => e.athleteId));
      const newAthletes = validAthletes.filter((a) => !alreadyIds.has(a.id));

      if (classGroup.capacity !== null) {
        const enrolledCount = await prisma.classEnrollment.count({
          where: { tenantId, classGroupId: id, athlete: { deletedAt: null } },
        });
        if (enrolledCount + newAthletes.length > classGroup.capacity) {
          if (!waitlist) {
            return reply.status(409).send({
              statusCode: 409,
              error: 'Conflict',
              code: 'CLASS_FULL',
              message: `Turma cheia: ${enrolledCount}/${classGroup.capacity} vagas ocupadas. Coloque o aluno na lista de espera ou aumente as vagas.`,
              details: { capacity: classGroup.capacity, enrolled: enrolledCount },
            });
          }

          const waitlisted = await prisma.classWaitlist.createMany({
            data: newAthletes.map((a) => ({
              tenantId,
              athleteId: a.id,
              classGroupId: id,
            })),
            skipDuplicates: true,
          });

          await recordAudit(request, {
            action: 'class.waitlist_add',
            entity: 'ClassGroup',
            entityId: id,
            metadata: {
              classGroupId: id,
              athleteIds: newAthletes.map((a) => a.id),
              createdCount: waitlisted.count,
            },
          });

          return reply.status(201).send({
            message:
              waitlisted.count === 1
                ? 'Turma cheia: aluno adicionado à lista de espera'
                : `Turma cheia: ${waitlisted.count} aluno(s) adicionado(s) à lista de espera`,
            createdCount: 0,
            waitlistedCount: waitlisted.count,
          });
        }
      }

      const result = await prisma.classEnrollment.createMany({
        data: validAthletes.map((a) => ({
          tenantId,
          athleteId: a.id,
          classGroupId: id,
        })),
        skipDuplicates: true,
      });

      // Quem estava na lista de espera e entrou na turma sai da fila
      if (newAthletes.length > 0) {
        await prisma.classWaitlist.deleteMany({
          where: { tenantId, classGroupId: id, athleteId: { in: newAthletes.map((a) => a.id) } },
        });
      }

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
        waitlistedCount: 0,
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

      // Abriu vaga: avisa o próximo da lista de espera
      const waitlistNotified = await notifyNextWaitlist(tenantId, id);

      await recordAudit(request, {
        action: 'class.unenroll_athlete',
        entity: 'ClassGroup',
        entityId: id,
        metadata: { classGroupId: id, athleteId, waitlistNotified: waitlistNotified?.athleteId ?? null },
      });

      return reply.send({
        message: 'Aluno desvinculado da turma com sucesso',
        waitlistNotified,
      });
    }
  );

  // GET /api/classes/:id/waitlist - Lista de espera da turma (com posição)
  typedApp.get(
    '/:id/waitlist',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: { params: uuidParamsSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;

      const classGroup = await prisma.classGroup.findFirst({
        where: { id, tenantId, deletedAt: null },
        select: { id: true, capacity: true },
      });
      if (!classGroup) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Turma não encontrada nesta unidade',
        });
      }

      const [entries, enrolledCount] = await Promise.all([
        prisma.classWaitlist.findMany({
          where: { tenantId, classGroupId: id },
          orderBy: { createdAt: 'asc' },
          include: {
            athlete: {
              select: {
                id: true,
                fullName: true,
                nickname: true,
                photoUrl: true,
                belt: true,
                stripes: true,
                phone: true,
              },
            },
          },
        }),
        prisma.classEnrollment.count({
          where: { tenantId, classGroupId: id, athlete: { deletedAt: null } },
        }),
      ]);

      return reply.send({
        capacity: classGroup.capacity,
        enrolledCount,
        waitlist: entries.map((entry, index) => ({
          id: entry.id,
          position: index + 1,
          notifiedAt: entry.notifiedAt,
          createdAt: entry.createdAt,
          athlete: entry.athlete,
        })),
      });
    }
  );

  // POST /api/classes/:id/waitlist - Adiciona um aluno à lista de espera
  typedApp.post(
    '/:id/waitlist',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { params: uuidParamsSchema, body: waitlistBodySchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;
      const { athleteId } = request.body;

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

      const athlete = await prisma.athlete.findFirst({
        where: { id: athleteId, tenantId, deletedAt: null },
        select: { id: true, fullName: true },
      });
      if (!athlete) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta não encontrado nesta unidade',
        });
      }

      const enrollment = await prisma.classEnrollment.findUnique({
        where: { athleteId_classGroupId: { athleteId, classGroupId: id } },
        select: { id: true },
      });
      if (enrollment) {
        return reply.status(409).send({
          statusCode: 409,
          error: 'Conflict',
          code: 'ALREADY_ENROLLED',
          message: `${athlete.fullName} já está vinculado a esta turma.`,
        });
      }

      const existing = await prisma.classWaitlist.findUnique({
        where: { athleteId_classGroupId: { athleteId, classGroupId: id } },
        select: { id: true },
      });
      if (existing) {
        return reply.status(409).send({
          statusCode: 409,
          error: 'Conflict',
          code: 'ALREADY_WAITLISTED',
          message: `${athlete.fullName} já está na lista de espera desta turma.`,
        });
      }

      const entry = await prisma.classWaitlist.create({
        data: { tenantId, athleteId, classGroupId: id },
      });

      const position =
        (await prisma.classWaitlist.count({
          where: { tenantId, classGroupId: id, createdAt: { lte: entry.createdAt } },
        })) || 1;

      await recordAudit(request, {
        action: 'class.waitlist_add',
        entity: 'ClassGroup',
        entityId: id,
        metadata: { classGroupId: id, athleteId, position },
      });

      return reply.status(201).send({
        message: `${athlete.fullName} entrou na lista de espera (posição ${position}).`,
        position,
      });
    }
  );

  // DELETE /api/classes/:id/waitlist/:athleteId - Remove da lista de espera
  typedApp.delete(
    '/:id/waitlist/:athleteId',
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

      const entry = await prisma.classWaitlist.findUnique({
        where: { athleteId_classGroupId: { athleteId, classGroupId: id } },
      });
      if (!entry || entry.tenantId !== tenantId) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Aluno não está na lista de espera desta turma',
        });
      }

      await prisma.classWaitlist.delete({ where: { id: entry.id } });

      await recordAudit(request, {
        action: 'class.waitlist_remove',
        entity: 'ClassGroup',
        entityId: id,
        metadata: { classGroupId: id, athleteId },
      });

      return reply.send({ message: 'Aluno removido da lista de espera' });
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
