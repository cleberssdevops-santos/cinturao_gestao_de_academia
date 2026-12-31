import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { prisma } from '../../utils/prisma';
import { recordAudit } from '../../utils/audit';
import { formatLocalDate, toDateOnly } from '../../utils/date';
import { toCsv } from '../../utils/csv';
import { formatWeekDays } from '../../utils/weekdays';
import {
  buildOccupancyReport,
  resolveWeekDaysForReport,
  type OccupancyClassInput,
} from './reports.service';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const occupancyQuerySchema = z.object({
  from: z.string().regex(dateRegex, 'Data inicial deve estar no formato YYYY-MM-DD').optional(),
  to: z.string().regex(dateRegex, 'Data final deve estar no formato YYYY-MM-DD').optional(),
});

function resolvePeriod(from?: string, to?: string): { from: string; to: string } {
  const today = formatLocalDate();
  const defaultFromDate = new Date();
  defaultFromDate.setDate(defaultFromDate.getDate() - 29);
  const resolvedFrom = from || formatLocalDate(defaultFromDate);
  const resolvedTo = to || today;
  return { from: resolvedFrom, to: resolvedTo };
}

async function loadOccupancy(tenantId: string, from: string, to: string) {
  const fromDate = toDateOnly(from);
  const toDate = toDateOnly(to);

  const [classes, attendanceGroups] = await Promise.all([
    prisma.classGroup.findMany({
      where: { tenantId, deletedAt: null },
      include: {
        classEnrollments: {
          where: { athlete: { deletedAt: null } },
          select: { id: true },
        },
      },
      orderBy: [{ startTime: 'asc' }, { name: 'asc' }],
    }),
    prisma.attendance.groupBy({
      by: ['classGroupId'],
      where: {
        tenantId,
        checkInDate: { gte: fromDate, lte: toDate },
      },
      _count: { _all: true },
    }),
  ]);

  const attendanceMap = new Map<string, number>();
  for (const row of attendanceGroups) {
    attendanceMap.set(row.classGroupId, row._count._all);
  }

  const inputs: OccupancyClassInput[] = classes.map((c) => {
    const weekDays = resolveWeekDaysForReport(c.weekDays, c.daysOfWeek);
    return {
      id: c.id,
      name: c.name,
      instructorName: c.instructorName,
      room: c.room,
      weekDays,
      daysOfWeek: weekDays.length > 0 ? formatWeekDays(weekDays) : c.daysOfWeek,
      startTime: c.startTime,
      endTime: c.endTime,
      capacity: c.capacity,
      enrolledCount: c.classEnrollments.length,
      attendancesCount: attendanceMap.get(c.id) || 0,
    };
  });

  return buildOccupancyReport(inputs, from, to);
}

export async function reportRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // GET /api/reports/occupancy
  typedApp.get(
    '/occupancy',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: { querystring: occupancyQuerySchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { from, to } = resolvePeriod(request.query.from, request.query.to);
      if (from > to) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'A data inicial não pode ser maior que a data final.',
        });
      }

      const report = await loadOccupancy(tenantId, from, to);
      return reply.send(report);
    }
  );

  // GET /api/reports/occupancy/export - CSV do relatório de ocupação
  typedApp.get(
    '/occupancy/export',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: { querystring: occupancyQuerySchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { from, to } = resolvePeriod(request.query.from, request.query.to);
      if (from > to) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'A data inicial não pode ser maior que a data final.',
        });
      }

      const report = await loadOccupancy(tenantId, from, to);

      const csv = toCsv(
        [
          'Turma',
          'Professor',
          'Dias',
          'Horário',
          'Espaço',
          'Alunos',
          'Vagas',
          'Aulas no período',
          'Presenças',
          'Média por aula',
          'Ocupação (%)',
          'Vínculos (%)',
        ],
        report.rows.map((r) => [
          r.name,
          r.instructorName,
          r.daysOfWeek,
          `${r.startTime}-${r.endTime}`,
          r.room,
          r.enrolledCount,
          r.capacity,
          r.sessions,
          r.attendances,
          r.averageAttendance,
          r.occupancyRate,
          r.enrollmentRate,
        ])
      );

      await recordAudit(request, {
        action: 'report.occupancy_export',
        entity: 'Report',
        metadata: { from, to, rows: report.rows.length },
      });

      reply.header('Content-Type', 'text/csv; charset=utf-8');
      reply.header(
        'Content-Disposition',
        `attachment; filename="ocupacao-${from}-a-${to}.csv"`
      );
      return reply.send(csv);
    }
  );
}
