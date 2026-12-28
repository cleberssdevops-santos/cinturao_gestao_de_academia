import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { prisma } from '../../utils/prisma';
import { uuidParamsSchema } from '../../utils/schemas';
import { formatLocalDate, toDateOnly } from '../../utils/date';
import { recordAudit } from '../../utils/audit';
import { toCsv } from '../../utils/csv';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const listAttendanceQuerySchema = z.object({
  date: z.string().regex(dateRegex, 'Data deve estar no formato YYYY-MM-DD').optional(),
  classGroupId: z.string().uuid('ID da turma inválido').optional(),
  athleteId: z.string().uuid('ID do atleta inválido').optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(200).default(50),
});

const checkInBodySchema = z.object({
  classGroupId: z.string().uuid('Selecione uma turma válida'),
  athleteIds: z.array(z.string().uuid()).min(1, 'Selecione pelo menos um atleta'),
  checkInDate: z.string().regex(dateRegex, 'Data inválida').optional(),
});

export async function attendanceRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // GET /api/attendance
  typedApp.get(
    '/',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: { querystring: listAttendanceQuerySchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { date, classGroupId, athleteId, page, pageSize } = request.query;

      const where = {
        tenantId,
        ...(date ? { checkInDate: toDateOnly(date) } : {}),
        ...(classGroupId ? { classGroupId } : {}),
        ...(athleteId ? { athleteId } : {}),
      };

      const [attendances, total] = await Promise.all([
        prisma.attendance.findMany({
          where,
          include: {
            athlete: {
              select: {
                id: true,
                fullName: true,
                nickname: true,
                photoUrl: true,
                belt: true,
                stripes: true,
              },
            },
            classGroup: {
              select: {
                id: true,
                name: true,
                startTime: true,
                endTime: true,
              },
            },
          },
          orderBy: [{ checkInDate: 'desc' }, { createdAt: 'desc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.attendance.count({ where }),
      ]);

      return reply.send({
        attendances,
        total,
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
      });
    }
  );

  // GET /api/attendance/export - Exporta CSV respeitando os filtros
  typedApp.get(
    '/export',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: {
        querystring: listAttendanceQuerySchema.omit({ page: true, pageSize: true }),
      },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { date, classGroupId, athleteId } = request.query;

      const where = {
        tenantId,
        ...(date ? { checkInDate: toDateOnly(date) } : {}),
        ...(classGroupId ? { classGroupId } : {}),
        ...(athleteId ? { athleteId } : {}),
      };

      const attendances = await prisma.attendance.findMany({
        where,
        include: {
          athlete: {
            select: { fullName: true, nickname: true, belt: true, stripes: true },
          },
          classGroup: {
            select: { name: true, startTime: true, endTime: true },
          },
        },
        orderBy: [{ checkInDate: 'desc' }, { createdAt: 'desc' }],
      });

      const csv = toCsv(
        ['Data', 'Turma', 'Horário', 'Atleta', 'Apelido', 'Faixa', 'Graus'],
        attendances.map((a) => [
          a.checkInDate.toISOString().slice(0, 10),
          a.classGroup.name,
          `${a.classGroup.startTime}-${a.classGroup.endTime}`,
          a.athlete.fullName,
          a.athlete.nickname,
          a.athlete.belt,
          a.athlete.stripes,
        ])
      );

      await recordAudit(request, {
        action: 'attendance.export',
        entity: 'Attendance',
        metadata: {
          count: attendances.length,
          filters: {
            date: date ?? null,
            classGroupId: classGroupId ?? null,
            athleteId: athleteId ?? null,
          },
        },
      });

      reply.header('Content-Type', 'text/csv; charset=utf-8');
      reply.header(
        'Content-Disposition',
        `attachment; filename="presencas-${formatLocalDate()}.csv"`
      );
      return reply.send(csv);
    }
  );

  // POST /api/attendance/check-in
  typedApp.post(
    '/check-in',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { body: checkInBodySchema },
    },
    async (request, reply) => {
      const { tenantId, sub: userId } = request.user;
      const { classGroupId, athleteIds, checkInDate } = request.body;

      const classGroup = await prisma.classGroup.findFirst({
        where: { id: classGroupId, tenantId, isActive: true, deletedAt: null },
      });
      if (!classGroup) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Turma não encontrada ou inativa nesta unidade',
        });
      }

      const validAthletes = await prisma.athlete.findMany({
        where: {
          tenantId,
          deletedAt: null,
          id: { in: athleteIds },
        },
        select: { id: true, fullName: true, healthNotes: true },
      });

      if (validAthletes.length === 0) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Nenhum atleta válido encontrado nesta unidade',
        });
      }

      const dateObj = toDateOnly(checkInDate);
      const result = await prisma.attendance.createMany({
        data: validAthletes.map((a) => ({
          tenantId,
          athleteId: a.id,
          classGroupId,
          checkInDate: dateObj,
          registeredById: userId,
        })),
        skipDuplicates: true,
      });

      await recordAudit(request, {
        action: 'attendance.check_in',
        entity: 'Attendance',
        entityId: classGroupId,
        metadata: {
          classGroupId,
          checkInDate: dateObj.toISOString().slice(0, 10),
          athleteIds: validAthletes.map((a) => a.id),
          createdCount: result.count,
        },
      });

      const healthWarnings = validAthletes
        .filter((a) => a.healthNotes && a.healthNotes.trim().length > 0)
        .map((a) => ({ athleteId: a.id, fullName: a.fullName, healthNotes: a.healthNotes }));

      return reply.status(201).send({
        message:
          result.count === 1
            ? 'Presença registrada com sucesso'
            : `${result.count} presença(s) registrada(s) com sucesso`,
        createdCount: result.count,
        healthWarnings,
      });
    }
  );

  // DELETE /api/attendance/:id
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

      const existing = await prisma.attendance.findFirst({
        where: { id, tenantId },
      });

      if (!existing) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Registro de presença não encontrado nesta unidade',
        });
      }

      await prisma.attendance.delete({ where: { id } });

      await recordAudit(request, {
        action: 'attendance.delete',
        entity: 'Attendance',
        entityId: id,
        metadata: {
          athleteId: existing.athleteId,
          classGroupId: existing.classGroupId,
          checkInDate: existing.checkInDate.toISOString().slice(0, 10),
        },
      });

      return reply.send({ message: 'Presença desfeita com sucesso' });
    }
  );
}
