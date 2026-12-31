import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { prisma } from '../../utils/prisma';
import { uuidParamsSchema } from '../../utils/schemas';
import { formatLocalDate, toDateOnly } from '../../utils/date';
import { recordAudit } from '../../utils/audit';
import { toCsv } from '../../utils/csv';
import {
  WEEKDAY_LONG,
  classRunsOnDate,
  formatWeekDays,
  parseTimeToMinutes,
  resolveClassWeekDays,
  weekdayOfDate,
} from '../../utils/weekdays';
import { extractAthleteIdFromQr } from '../../utils/qr';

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
  force: z.boolean().optional(),
});

const qrCheckInBodySchema = z.object({
  code: z.string().trim().min(1, 'Informe o código do QR Code'),
  classGroupId: z.string().uuid('ID da turma inválido').optional(),
  date: z.string().regex(dateRegex, 'Data inválida').optional(),
  force: z.boolean().optional(),
});

function dayMismatchMessage(
  classGroup: { name: string; weekDays: number[]; daysOfWeek: string },
  dateStr: string
): string {
  const days = resolveClassWeekDays(classGroup);
  const weekday = WEEKDAY_LONG[weekdayOfDate(dateStr)];
  return `A turma "${classGroup.name}" não acontece em ${weekday} (dias: ${formatWeekDays(days)}).`;
}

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
      const { classGroupId, athleteIds, checkInDate, force } = request.body;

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

      const dateObj = toDateOnly(checkInDate);
      const dateStr = dateObj.toISOString().slice(0, 10);

      if (!force && !classRunsOnDate(classGroup, dateStr)) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          code: 'CLASS_DAY_MISMATCH',
          message: dayMismatchMessage(classGroup, dateStr),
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
          checkInDate: dateStr,
          athleteIds: validAthletes.map((a) => a.id),
          createdCount: result.count,
          forced: Boolean(force),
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

  // POST /api/attendance/qr-check-in - Check-in pelo QR Code do cartão do aluno (quiosque)
  typedApp.post(
    '/qr-check-in',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { body: qrCheckInBodySchema },
    },
    async (request, reply) => {
      const { tenantId, sub: userId } = request.user;
      const { code, classGroupId, date, force } = request.body;

      const athleteId = extractAthleteIdFromQr(code);
      if (!athleteId) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          code: 'INVALID_QR_CODE',
          message: 'QR Code inválido. Use o cartão do aluno gerado pelo sistema.',
        });
      }

      const athlete = await prisma.athlete.findFirst({
        where: { id: athleteId, tenantId, deletedAt: null },
        select: {
          id: true,
          fullName: true,
          nickname: true,
          photoUrl: true,
          belt: true,
          stripes: true,
          status: true,
          healthNotes: true,
        },
      });
      if (!athlete) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          code: 'ATHLETE_NOT_FOUND',
          message: 'Aluno não encontrado nesta unidade.',
        });
      }
      if (athlete.status !== 'ACTIVE') {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          code: 'ATHLETE_INACTIVE',
          message: `${athlete.fullName} não está ativo (situação: ${athlete.status}).`,
        });
      }

      const dateObj = toDateOnly(date);
      const dateStr = dateObj.toISOString().slice(0, 10);

      let classGroup: {
        id: string;
        name: string;
        startTime: string;
        endTime: string;
        instructorName: string | null;
        weekDays: number[];
        daysOfWeek: string;
      } | null = null;

      if (classGroupId) {
        classGroup = await prisma.classGroup.findFirst({
          where: { id: classGroupId, tenantId, isActive: true, deletedAt: null },
          select: {
            id: true,
            name: true,
            startTime: true,
            endTime: true,
            instructorName: true,
            weekDays: true,
            daysOfWeek: true,
          },
        });
        if (!classGroup) {
          return reply.status(404).send({
            statusCode: 404,
            error: 'Not Found',
            code: 'CLASS_NOT_FOUND',
            message: 'Turma não encontrada ou inativa nesta unidade.',
          });
        }

        const enrollment = await prisma.classEnrollment.findUnique({
          where: { athleteId_classGroupId: { athleteId, classGroupId } },
          select: { id: true },
        });
        if (!enrollment) {
          return reply.status(400).send({
            statusCode: 400,
            error: 'Bad Request',
            code: 'NOT_ENROLLED',
            message: `${athlete.fullName} não está vinculado à turma "${classGroup.name}".`,
          });
        }

        if (!force && !classRunsOnDate(classGroup, dateStr)) {
          return reply.status(400).send({
            statusCode: 400,
            error: 'Bad Request',
            code: 'CLASS_DAY_MISMATCH',
            message: dayMismatchMessage(classGroup, dateStr),
          });
        }
      } else {
        const enrollments = await prisma.classEnrollment.findMany({
          where: {
            tenantId,
            athleteId,
            classGroup: { isActive: true, deletedAt: null },
          },
          select: {
            classGroup: {
              select: {
                id: true,
                name: true,
                startTime: true,
                endTime: true,
                instructorName: true,
                weekDays: true,
                daysOfWeek: true,
              },
            },
          },
        });

        const todayClasses = enrollments
          .map((e) => e.classGroup)
          .filter((c) => classRunsOnDate(c, dateStr));

        if (todayClasses.length === 0) {
          return reply.status(400).send({
            statusCode: 400,
            error: 'Bad Request',
            code: 'NO_CLASS_TODAY',
            message: `${athlete.fullName} não está vinculado a nenhuma turma que acontece em ${WEEKDAY_LONG[weekdayOfDate(dateStr)]}.`,
          });
        }

        if (todayClasses.length === 1) {
          classGroup = todayClasses[0];
        } else {
          // Mais de uma turma hoje: escolhe a mais próxima do horário atual
          const now = new Date();
          const nowMinutes = now.getHours() * 60 + now.getMinutes();
          classGroup = [...todayClasses].sort(
            (a, b) =>
              Math.abs(parseTimeToMinutes(a.startTime) - nowMinutes) -
              Math.abs(parseTimeToMinutes(b.startTime) - nowMinutes)
          )[0];
        }
      }

      const existing = await prisma.attendance.findUnique({
        where: {
          athleteId_classGroupId_checkInDate: {
            athleteId,
            classGroupId: classGroup.id,
            checkInDate: dateObj,
          },
        },
        select: { id: true },
      });
      if (existing) {
        return reply.status(409).send({
          statusCode: 409,
          error: 'Conflict',
          code: 'ALREADY_CHECKED_IN',
          message: `Presença de ${athlete.fullName} já registrada em "${classGroup.name}" nesta data.`,
        });
      }

      const attendance = await prisma.attendance.create({
        data: {
          tenantId,
          athleteId,
          classGroupId: classGroup.id,
          checkInDate: dateObj,
          registeredById: userId,
        },
        select: { id: true, checkInDate: true, createdAt: true },
      });

      await recordAudit(request, {
        action: 'attendance.qr_check_in',
        entity: 'Attendance',
        entityId: attendance.id,
        metadata: {
          athleteId,
          classGroupId: classGroup.id,
          checkInDate: dateStr,
          forced: Boolean(force),
        },
      });

      const healthWarnings =
        athlete.healthNotes && athlete.healthNotes.trim().length > 0
          ? [{ athleteId: athlete.id, fullName: athlete.fullName, healthNotes: athlete.healthNotes }]
          : [];

      return reply.status(201).send({
        message: `Presença registrada: ${athlete.fullName}`,
        athlete: {
          id: athlete.id,
          fullName: athlete.fullName,
          nickname: athlete.nickname,
          photoUrl: athlete.photoUrl,
          belt: athlete.belt,
          stripes: athlete.stripes,
        },
        classGroup: {
          id: classGroup.id,
          name: classGroup.name,
          startTime: classGroup.startTime,
          endTime: classGroup.endTime,
          instructorName: classGroup.instructorName,
        },
        attendance: {
          id: attendance.id,
          checkInDate: attendance.checkInDate,
          createdAt: attendance.createdAt,
        },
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
