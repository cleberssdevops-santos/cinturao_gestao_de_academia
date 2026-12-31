import { FastifyInstance } from 'fastify';
import { Prisma } from '@prisma/client';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { prisma } from '../../utils/prisma';
import { uuidParamsSchema } from '../../utils/schemas';
import { recordAudit } from '../../utils/audit';
import { toCsv } from '../../utils/csv';
import { formatLocalDate, toDateOnly } from '../../utils/date';
import { computeStreaks } from '../../utils/streak';
import {
  DOCUMENT_MIME_TYPES,
  IMAGE_MIME_TYPES,
  deleteUploadByUrl,
  saveDataUrl,
} from '../../utils/uploads';
import { buildImportTemplate, parseImportCsv } from './athletes.import';
import {
  archivedAthletesQuerySchema,
  createAthleteBodySchema,
  createDocumentBodySchema,
  deleteAthleteBodySchema,
  documentParamsSchema,
  importAthletesBodySchema,
  listAthletesQuerySchema,
  mergeAthletesBodySchema,
  updateAthleteBodySchema,
  uploadPhotoBodySchema,
} from './athletes.schemas';

function cleanOptional(value?: string): string | null | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizeCpf(value?: string): string | null | undefined {
  if (value === undefined) return undefined;
  const digits = value.replace(/\D/g, '');
  return digits.length > 0 ? digits : null;
}

function parseOptionalDate(value?: string): Date | null | undefined {
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return new Date(trimmed);
}

const athleteClassGroupsInclude = {
  classEnrollments: {
    where: { classGroup: { deletedAt: null } },
    include: { classGroup: { select: { id: true, name: true } } },
  },
  documents: {
    where: { type: 'MEDICAL_CERTIFICATE' },
    orderBy: { createdAt: 'desc' },
    select: { id: true, expiresAt: true },
  },
} satisfies Prisma.AthleteInclude;

type AthleteWithEnrollments = Prisma.AthleteGetPayload<{
  include: typeof athleteClassGroupsInclude;
}>;

type MedicalStatus = 'OK' | 'EXPIRING' | 'EXPIRED' | 'PENDING';

function computeMedicalStatus(
  medicalClearance: boolean,
  certificates: { expiresAt: Date | null }[]
): { medicalStatus: MedicalStatus; medicalExpiresAt: string | null } {
  const withExpiry = certificates
    .filter((c) => c.expiresAt)
    .sort((a, b) => (b.expiresAt as Date).getTime() - (a.expiresAt as Date).getTime());
  const latest = withExpiry[0]?.expiresAt ?? null;

  if (latest) {
    const today = toDateOnly();
    const expires = new Date(Date.UTC(latest.getUTCFullYear(), latest.getUTCMonth(), latest.getUTCDate()));
    const diffDays = Math.floor((expires.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
    const expiresAt = expires.toISOString().slice(0, 10);
    if (diffDays < 0) return { medicalStatus: 'EXPIRED', medicalExpiresAt: expiresAt };
    if (diffDays <= 30) return { medicalStatus: 'EXPIRING', medicalExpiresAt: expiresAt };
    return { medicalStatus: 'OK', medicalExpiresAt: expiresAt };
  }

  if (certificates.length > 0) {
    return { medicalStatus: 'OK', medicalExpiresAt: null };
  }

  return {
    medicalStatus: medicalClearance ? 'OK' : 'PENDING',
    medicalExpiresAt: null,
  };
}

function withClassGroups(athlete: AthleteWithEnrollments) {
  const { classEnrollments, documents, ...rest } = athlete;
  const { medicalStatus, medicalExpiresAt } = computeMedicalStatus(
    athlete.medicalClearance,
    documents
  );
  return {
    ...rest,
    classGroups: classEnrollments.map((e) => e.classGroup),
    medicalStatus,
    medicalExpiresAt,
  };
}

const HEALTH_ROLES = new Set(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']);

function canViewHealth(role: string) {
  return HEALTH_ROLES.has(role);
}

function maskHealth<T extends object>(athlete: T, canSee: boolean): T {
  if (canSee || !('healthNotes' in athlete)) return athlete;
  return { ...athlete, healthNotes: null } as T;
}

function serializeDocument(doc: {
  id: string;
  athleteId: string;
  type: string;
  title: string;
  fileName: string;
  mimeType: string;
  size: number;
  filePath: string;
  issuedAt: Date | null;
  expiresAt: Date | null;
  createdAt: Date;
}) {
  const today = toDateOnly();
  const expired = doc.expiresAt ? doc.expiresAt.getTime() < today.getTime() : false;
  return {
    id: doc.id,
    athleteId: doc.athleteId,
    type: doc.type,
    title: doc.title,
    fileName: doc.fileName,
    mimeType: doc.mimeType,
    size: doc.size,
    url: `/uploads/${doc.filePath}`,
    issuedAt: doc.issuedAt,
    expiresAt: doc.expiresAt,
    expired,
    createdAt: doc.createdAt,
  };
}

async function resolveClassGroupIds(tenantId: string, classGroupIds: string[]): Promise<string[]> {
  const unique = Array.from(new Set(classGroupIds));
  if (unique.length === 0) return [];
  const classes = await prisma.classGroup.findMany({
    where: { tenantId, deletedAt: null, id: { in: unique } },
    select: { id: true },
  });
  return classes.map((c) => c.id);
}

export async function athleteRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // GET /api/athletes - Listagem com busca, filtros, paginação e resumo
  typedApp.get(
    '/',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: {
        querystring: listAthletesQuerySchema,
      },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { search, belt, status, page, pageSize } = request.query;

      const where: Prisma.AthleteWhereInput = {
        tenantId,
        deletedAt: null,
        ...(belt ? { belt } : {}),
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { nickname: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search, mode: 'insensitive' } },
                { cpf: { contains: search.replace(/\D/g, '') || search } },
              ],
            }
          : {}),
      };

      const skip = (page - 1) * pageSize;

      const [athletes, total, statusCounts, beltCounts] = await Promise.all([
        prisma.athlete.findMany({
          where,
          include: athleteClassGroupsInclude,
          orderBy: [{ status: 'asc' }, { fullName: 'asc' }],
          skip,
          take: pageSize,
        }),
        prisma.athlete.count({ where }),
        prisma.athlete.groupBy({
          by: ['status'],
          where: { tenantId, deletedAt: null },
          _count: { _all: true },
        }),
        prisma.athlete.groupBy({
          by: ['belt'],
          where: { tenantId, status: 'ACTIVE', deletedAt: null },
          _count: { _all: true },
        }),
      ]);

      const summary = {
        total: 0,
        active: 0,
        inactive: 0,
        frozen: 0,
        byBelt: {} as Record<string, number>,
      };

      for (const row of statusCounts) {
        const count = row._count._all;
        summary.total += count;
        if (row.status === 'ACTIVE') summary.active = count;
        if (row.status === 'INACTIVE') summary.inactive = count;
        if (row.status === 'FROZEN') summary.frozen = count;
      }

      for (const row of beltCounts) {
        summary.byBelt[row.belt] = row._count._all;
      }

      return reply.send({
        athletes: athletes.map((athlete) =>
          maskHealth(withClassGroups(athlete), canViewHealth(request.user.role))
        ),
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
        summary,
      });
    }
  );

    // GET /api/athletes/export - Exporta CSV respeitando os filtros da listagem
  typedApp.get(
    '/export',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: {
        querystring: listAthletesQuerySchema.omit({ page: true, pageSize: true }),
      },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { search, belt, status } = request.query;

      const where: Prisma.AthleteWhereInput = {
        tenantId,
        deletedAt: null,
        ...(belt ? { belt } : {}),
        ...(status ? { status } : {}),
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { nickname: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search, mode: 'insensitive' } },
                { cpf: { contains: search.replace(/\D/g, '') || search } },
              ],
            }
          : {}),
      };

      const athletes = await prisma.athlete.findMany({
        where,
        orderBy: [{ status: 'asc' }, { fullName: 'asc' }],
      });

      const csv = toCsv(
        [
          'Nome',
          'Apelido',
          'CPF',
          'Nascimento',
          'Faixa',
          'Graus',
          'Status',
          'E-mail',
          'Telefone',
          'Responsável',
          'Telefone do responsável',
          'Matrícula',
          'Atestado médico',
        ],
        athletes.map((a) => [
          a.fullName,
          a.nickname,
          a.cpf,
          a.birthDate ? a.birthDate.toISOString().slice(0, 10) : '',
          a.belt,
          a.stripes,
          a.status,
          a.email,
          a.phone,
          a.guardianName,
          a.guardianPhone,
          formatLocalDate(a.enrollmentDate),
          a.medicalClearance ? 'Sim' : 'Não',
        ])
      );

      await recordAudit(request, {
        action: 'athlete.export',
        entity: 'Athlete',
        metadata: {
          count: athletes.length,
          filters: { search: search ?? null, belt: belt ?? null, status: status ?? null },
        },
      });

      reply.header('Content-Type', 'text/csv; charset=utf-8');
      reply.header(
        'Content-Disposition',
        `attachment; filename="atletas-${formatLocalDate()}.csv"`
      );
      return reply.send(csv);
    }
  );

  // GET /api/athletes/archived - Lixeira (atletas arquivados)
  typedApp.get(
    '/archived',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: { querystring: archivedAthletesQuerySchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { search, page, pageSize } = request.query;

      const where: Prisma.AthleteWhereInput = {
        tenantId,
        deletedAt: { not: null },
        ...(search
          ? {
              OR: [
                { fullName: { contains: search, mode: 'insensitive' } },
                { nickname: { contains: search, mode: 'insensitive' } },
                { email: { contains: search, mode: 'insensitive' } },
                { phone: { contains: search, mode: 'insensitive' } },
                { cpf: { contains: search.replace(/\D/g, '') || search } },
              ],
            }
          : {}),
      };

      const [athletes, total] = await Promise.all([
        prisma.athlete.findMany({
          where,
          include: athleteClassGroupsInclude,
          orderBy: [{ deletedAt: 'desc' }, { fullName: 'asc' }],
          skip: (page - 1) * pageSize,
          take: pageSize,
        }),
        prisma.athlete.count({ where }),
      ]);

      return reply.send({
        athletes: athletes.map((athlete) =>
          maskHealth(withClassGroups(athlete), canViewHealth(request.user.role))
        ),
        pagination: {
          page,
          pageSize,
          total,
          totalPages: Math.max(1, Math.ceil(total / pageSize)),
        },
      });
    }
  );

  // GET /api/athletes/duplicates - Possíveis cadastros duplicados
  typedApp.get(
    '/duplicates',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const athletes = await prisma.athlete.findMany({
        where: { tenantId, deletedAt: null },
        select: {
          id: true,
          fullName: true,
          nickname: true,
          cpf: true,
          email: true,
          phone: true,
          belt: true,
          stripes: true,
          status: true,
          photoUrl: true,
          enrollmentDate: true,
          createdAt: true,
        },
        orderBy: { fullName: 'asc' },
      });

      const groups = new Map<string, { key: string; field: 'cpf' | 'email' | 'phone'; value: string; athletes: typeof athletes }>();

      const addToGroup = (field: 'cpf' | 'email' | 'phone', rawValue: string | null, athlete: (typeof athletes)[number]) => {
        if (!rawValue) return;
        const value = field === 'phone' ? rawValue.replace(/\D/g, '') : rawValue.trim().toLowerCase();
        if (value.length < 8) return;
        const key = `${field}:${value}`;
        const existing = groups.get(key);
        if (existing) {
          existing.athletes.push(athlete);
        } else {
          groups.set(key, { key, field, value, athletes: [athlete] });
        }
      };

      for (const athlete of athletes) {
        addToGroup('cpf', athlete.cpf, athlete);
        addToGroup('email', athlete.email, athlete);
        addToGroup('phone', athlete.phone, athlete);
      }

      const duplicateGroups = Array.from(groups.values())
        .filter((group) => group.athletes.length > 1)
        .map((group) => ({
          key: group.key,
          field: group.field,
          value: group.value,
          athletes: group.athletes.map((athlete) =>
            maskHealth(athlete, canViewHealth(request.user.role))
          ),
        }));

      return reply.send({ groups: duplicateGroups });
    }
  );

  // POST /api/athletes/merge - Mescla dois cadastros (move histórico para o principal)
  typedApp.post(
    '/merge',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { body: mergeAthletesBodySchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { primaryId, secondaryId } = request.body;

      if (primaryId === secondaryId) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Selecione dois cadastros diferentes para mesclar',
        });
      }

      const [primary, secondary] = await Promise.all([
        prisma.athlete.findFirst({ where: { id: primaryId, tenantId, deletedAt: null } }),
        prisma.athlete.findFirst({ where: { id: secondaryId, tenantId, deletedAt: null } }),
      ]);

      if (!primary || !secondary) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta principal ou secundário não encontrado nesta unidade',
        });
      }

      const moved = await prisma.$transaction(async (tx) => {
        const [primaryAttendances, secondaryAttendances, primaryEnrollments, secondaryEnrollments] =
          await Promise.all([
            tx.attendance.findMany({ where: { athleteId: primaryId }, select: { classGroupId: true, checkInDate: true } }),
            tx.attendance.findMany({ where: { athleteId: secondaryId } }),
            tx.classEnrollment.findMany({ where: { athleteId: primaryId }, select: { classGroupId: true } }),
            tx.classEnrollment.findMany({ where: { athleteId: secondaryId } }),
          ]);

        const primaryAttendanceKeys = new Set(
          primaryAttendances.map((a) => `${a.classGroupId}|${a.checkInDate.toISOString().slice(0, 10)}`)
        );
        const primaryClassIds = new Set(primaryEnrollments.map((e) => e.classGroupId));

        let attendancesMoved = 0;
        let attendancesRemoved = 0;
        for (const attendance of secondaryAttendances) {
          const key = `${attendance.classGroupId}|${attendance.checkInDate.toISOString().slice(0, 10)}`;
          if (primaryAttendanceKeys.has(key)) {
            await tx.attendance.delete({ where: { id: attendance.id } });
            attendancesRemoved += 1;
          } else {
            await tx.attendance.update({ where: { id: attendance.id }, data: { athleteId: primaryId } });
            attendancesMoved += 1;
          }
        }

        let enrollmentsMoved = 0;
        for (const enrollment of secondaryEnrollments) {
          if (primaryClassIds.has(enrollment.classGroupId)) {
            await tx.classEnrollment.delete({ where: { id: enrollment.id } });
          } else {
            await tx.classEnrollment.update({ where: { id: enrollment.id }, data: { athleteId: primaryId } });
            enrollmentsMoved += 1;
          }
        }

        const beltHistory = await tx.beltHistory.updateMany({
          where: { athleteId: secondaryId },
          data: { athleteId: primaryId },
        });
        const documents = await tx.athleteDocument.updateMany({
          where: { athleteId: secondaryId },
          data: { athleteId: primaryId },
        });

        await tx.athlete.delete({ where: { id: secondaryId } });

        return {
          attendancesMoved,
          attendancesRemoved,
          enrollmentsMoved,
          beltHistoryMoved: beltHistory.count,
          documentsMoved: documents.count,
        };
      });

      await recordAudit(request, {
        action: 'athlete.merge',
        entity: 'Athlete',
        entityId: primaryId,
        metadata: {
          primaryId,
          primaryName: primary.fullName,
          secondaryId,
          secondaryName: secondary.fullName,
          ...moved,
        },
      });

      return reply.send({
        message: `Cadastro "${secondary.fullName}" mesclado em "${primary.fullName}" com sucesso`,
        moved,
      });
    }
  );

  // GET /api/athletes/import/template - Modelo de planilha para importação
  typedApp.get(
    '/import/template',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
    },
    async (_request, reply) => {
      reply.header('Content-Type', 'text/csv; charset=utf-8');
      reply.header('Content-Disposition', 'attachment; filename="modelo-importacao-atletas.csv"');
      return reply.send(buildImportTemplate());
    }
  );

  // POST /api/athletes/import/preview - Pré-visualiza a importação
  typedApp.post(
    '/import/preview',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { body: importAthletesBodySchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const preview = await parseImportCsv(tenantId, request.body.csv);
      return reply.send(preview);
    }
  );

  // POST /api/athletes/import - Importa os atletas válidos da planilha
  typedApp.post(
    '/import',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { body: importAthletesBodySchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { csv, skipDuplicates } = request.body;
      const preview = await parseImportCsv(tenantId, csv);

      const toImport = preview.rows.filter(
        (row) => row.status === 'valid' || (row.status === 'duplicate' && !skipDuplicates && row.errors.length === 0)
      );

      let imported = 0;
      let skipped = 0;
      const failures: { line: number; name: string; reason: string }[] = [];

      for (const row of toImport) {
        try {
          await prisma.athlete.create({
            data: {
              tenantId,
              fullName: row.fullName,
              nickname: row.nickname,
              cpf: row.cpf,
              birthDate: row.birthDate ? toDateOnly(row.birthDate) : null,
              phone: row.phone,
              email: row.email,
              belt: row.belt,
              stripes: row.stripes,
              enrollmentDate: row.enrollmentDate ? toDateOnly(row.enrollmentDate) : new Date(),
              guardianName: row.guardianName,
              guardianPhone: row.guardianPhone,
              notes: row.notes,
              ...(row.classGroupId
                ? {
                    classEnrollments: {
                      create: [{ tenantId, classGroupId: row.classGroupId }],
                    },
                  }
                : {}),
            },
          });
          imported += 1;
        } catch (error) {
          if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
            skipped += 1;
            failures.push({ line: row.line, name: row.fullName, reason: 'CPF já cadastrado' });
          } else {
            failures.push({ line: row.line, name: row.fullName, reason: 'Erro ao salvar o registro' });
          }
        }
      }

      skipped += preview.invalidCount + (skipDuplicates ? preview.duplicateCount : 0);

      await recordAudit(request, {
        action: 'athlete.import',
        entity: 'Athlete',
        metadata: {
          totalRows: preview.totalRows,
          imported,
          skipped,
          invalidCount: preview.invalidCount,
          duplicateCount: preview.duplicateCount,
          skipDuplicates,
        },
      });

      return reply.status(201).send({
        message: `${imported} atleta(s) importado(s) com sucesso`,
        imported,
        skipped,
        invalidCount: preview.invalidCount,
        duplicateCount: preview.duplicateCount,
        failures,
      });
    }
  );

  // GET /api/athletes/:id
  typedApp.get(
    '/:id',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: {
        params: uuidParamsSchema,
      },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;

      const athlete = await prisma.athlete.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: athleteClassGroupsInclude,
      });

      if (!athlete) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta não encontrado nesta unidade',
        });
      }

      return reply.send({
        athlete: maskHealth(withClassGroups(athlete), canViewHealth(request.user.role)),
      });
    }
  );

  // GET /api/athletes/:id/overview - Ficha completa do atleta
  typedApp.get(
    '/:id/overview',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: { params: uuidParamsSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;

      const athlete = await prisma.athlete.findFirst({
        where: { id, tenantId, deletedAt: null },
        include: {
          ...athleteClassGroupsInclude,
          documents: { orderBy: { createdAt: 'desc' } },
        },
      });

      if (!athlete) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta não encontrado nesta unidade',
        });
      }

      const [attendances, totalClasses, beltHistory, last30, recentAttendances, attendanceByClassGroups] = await Promise.all([
        prisma.attendance.findMany({
          where: { tenantId, athleteId: id },
          select: { checkInDate: true },
          orderBy: { checkInDate: 'desc' },
        }),
        prisma.attendance.count({ where: { tenantId, athleteId: id } }),
        prisma.beltHistory.findMany({
          where: { tenantId, athleteId: id },
          orderBy: { promotedAt: 'desc' },
          include: { promotedByUser: { select: { id: true, name: true } } },
        }),
        prisma.attendance.count({
          where: {
            tenantId,
            athleteId: id,
            checkInDate: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
          },
        }),
        prisma.attendance.findMany({
          where: { tenantId, athleteId: id },
          include: {
            classGroup: { select: { id: true, name: true, startTime: true, endTime: true } },
          },
          orderBy: [{ checkInDate: 'desc' }, { createdAt: 'desc' }],
          take: 10,
        }),
        prisma.attendance.groupBy({
          by: ['classGroupId'],
          where: { tenantId, athleteId: id },
          _count: { _all: true },
        }),
      ]);

      // Dias distintos treinados (ordem decrescente) para calendário e sequência
      const distinctDays = Array.from(
        new Set(attendances.map((a) => a.checkInDate.toISOString().slice(0, 10)))
      ).sort((a, b) => (a < b ? 1 : -1));

      const { current: streak, best: bestStreak } = computeStreaks(
        distinctDays,
        formatLocalDate()
      );

      const classNames = await prisma.classGroup.findMany({
        where: { tenantId, id: { in: attendanceByClassGroups.map((g) => g.classGroupId) } },
        select: { id: true, name: true },
      });
      const classNameMap = new Map(classNames.map((c) => [c.id, c.name]));
      const attendanceByClass = attendanceByClassGroups
        .map((g) => ({
          classGroupId: g.classGroupId,
          name: classNameMap.get(g.classGroupId) || 'Turma removida',
          count: g._count._all,
        }))
        .sort((a, b) => b.count - a.count);

      const { classEnrollments, documents, ...rest } = athlete;
      const { medicalStatus, medicalExpiresAt } = computeMedicalStatus(
        athlete.medicalClearance,
        documents.filter((d) => d.type === 'MEDICAL_CERTIFICATE')
      );

      return reply.send({
        athlete: {
          ...maskHealth(rest, canViewHealth(request.user.role)),
          classGroups: classEnrollments.map((e) => e.classGroup),
          medicalStatus,
          medicalExpiresAt,
        },
        stats: {
          totalClasses,
          classesLast30Days: last30,
          streak,
          bestStreak,
          lastCheckInAt: recentAttendances[0]?.checkInDate ?? null,
        },
        attendanceDays: [...distinctDays].reverse(),
        attendanceByClass,
        recentAttendances: recentAttendances.map((a) => ({
          id: a.id,
          checkInDate: a.checkInDate,
          classGroup: a.classGroup,
        })),
        beltHistory,
        documents: documents.map(serializeDocument),
      });
    }
  );

  // POST /api/athletes/:id/photo - Envia a foto do atleta para o próprio servidor
  typedApp.post(
    '/:id/photo',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { params: uuidParamsSchema, body: uploadPhotoBodySchema },
      bodyLimit: 10 * 1024 * 1024,
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;

      const athlete = await prisma.athlete.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!athlete) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta não encontrado nesta unidade',
        });
      }

      const saved = saveDataUrl(request.body.dataUrl, 'athletes', IMAGE_MIME_TYPES);
      if (!saved.ok) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: saved.error,
        });
      }

      const previousUrl = athlete.photoUrl;
      const updated = await prisma.athlete.update({
        where: { id },
        data: { photoUrl: saved.file.url },
        include: athleteClassGroupsInclude,
      });

      if (previousUrl && previousUrl !== saved.file.url) {
        deleteUploadByUrl(previousUrl);
      }

      await recordAudit(request, {
        action: 'athlete.photo_upload',
        entity: 'Athlete',
        entityId: id,
        metadata: { size: saved.file.size, mimeType: saved.file.mimeType },
      });

      return reply.status(201).send({
        message: 'Foto atualizada com sucesso',
        photoUrl: saved.file.url,
        athlete: withClassGroups(updated),
      });
    }
  );

  // DELETE /api/athletes/:id/photo - Remove a foto do atleta
  typedApp.delete(
    '/:id/photo',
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

      const athlete = await prisma.athlete.findFirst({
        where: { id, tenantId, deletedAt: null },
      });
      if (!athlete) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta não encontrado nesta unidade',
        });
      }

      const previousUrl = athlete.photoUrl;
      const updated = await prisma.athlete.update({
        where: { id },
        data: { photoUrl: null },
        include: athleteClassGroupsInclude,
      });
      deleteUploadByUrl(previousUrl);

      await recordAudit(request, {
        action: 'athlete.photo_delete',
        entity: 'Athlete',
        entityId: id,
      });

      return reply.send({
        message: 'Foto removida com sucesso',
        athlete: withClassGroups(updated),
      });
    }
  );

  // GET /api/athletes/:id/documents - Documentos do atleta
  typedApp.get(
    '/:id/documents',
    {
      preHandler: [app.authenticate, app.verifyTenantAccess],
      schema: { params: uuidParamsSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;

      const athlete = await prisma.athlete.findFirst({
        where: { id, tenantId, deletedAt: null },
        select: { id: true },
      });
      if (!athlete) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta não encontrado nesta unidade',
        });
      }

      const documents = await prisma.athleteDocument.findMany({
        where: { tenantId, athleteId: id },
        orderBy: { createdAt: 'desc' },
      });

      return reply.send({ documents: documents.map(serializeDocument) });
    }
  );

  // POST /api/athletes/:id/documents - Anexa um documento ao atleta
  typedApp.post(
    '/:id/documents',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { params: uuidParamsSchema, body: createDocumentBodySchema },
      bodyLimit: 12 * 1024 * 1024,
    },
    async (request, reply) => {
      const { tenantId, sub: userId } = request.user;
      const { id } = request.params;
      const body = request.body;

      const athlete = await prisma.athlete.findFirst({
        where: { id, tenantId, deletedAt: null },
        select: { id: true },
      });
      if (!athlete) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta não encontrado nesta unidade',
        });
      }

      const saved = saveDataUrl(body.dataUrl, 'documents', DOCUMENT_MIME_TYPES);
      if (!saved.ok) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: saved.error,
        });
      }

      const document = await prisma.athleteDocument.create({
        data: {
          tenantId,
          athleteId: id,
          type: body.type,
          title: body.title.trim(),
          fileName: body.fileName?.trim() || saved.file.fileName,
          mimeType: saved.file.mimeType,
          size: saved.file.size,
          filePath: saved.file.filePath,
          issuedAt: body.issuedAt ? toDateOnly(body.issuedAt) : null,
          expiresAt: body.expiresAt ? toDateOnly(body.expiresAt) : null,
          uploadedById: userId,
        },
      });

      await recordAudit(request, {
        action: 'athlete.document_upload',
        entity: 'AthleteDocument',
        entityId: document.id,
        metadata: { athleteId: id, type: document.type, title: document.title },
      });

      return reply.status(201).send({
        message: 'Documento anexado com sucesso',
        document: serializeDocument(document),
      });
    }
  );

  // DELETE /api/athletes/:id/documents/:documentId - Remove um documento do atleta
  typedApp.delete(
    '/:id/documents/:documentId',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: { params: documentParamsSchema },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id, documentId } = request.params;

      const document = await prisma.athleteDocument.findFirst({
        where: { id: documentId, athleteId: id, tenantId },
      });
      if (!document) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Documento não encontrado para este atleta',
        });
      }

      await prisma.athleteDocument.delete({ where: { id: documentId } });
      deleteUploadByUrl(`/uploads/${document.filePath}`);

      await recordAudit(request, {
        action: 'athlete.document_delete',
        entity: 'AthleteDocument',
        entityId: documentId,
        metadata: { athleteId: id, type: document.type, title: document.title },
      });

      return reply.send({ message: 'Documento removido com sucesso' });
    }
  );

  // POST /api/athletes
  typedApp.post(
    '/',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
      schema: {
        body: createAthleteBodySchema,
      },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const body = request.body;
      const cpf = normalizeCpf(body.cpf);

      if (cpf) {
        const existing = await prisma.athlete.findUnique({
          where: { tenantId_cpf: { tenantId, cpf } },
        });
        if (existing) {
          return reply.status(409).send({
            statusCode: 409,
            error: 'Conflict',
            message: existing.deletedAt
              ? 'Existe um atleta removido com este CPF nesta unidade. Restaure o cadastro em vez de criar um novo.'
              : 'Já existe um atleta cadastrado com este CPF nesta unidade',
          });
        }
      }

      const classGroupIds = body.classGroupIds
        ? await resolveClassGroupIds(tenantId, body.classGroupIds)
        : [];

      const athlete = await prisma.athlete.create({
        data: {
          tenantId,
          fullName: body.fullName.trim(),
          nickname: cleanOptional(body.nickname),
          photoUrl: body.photoUrl ? body.photoUrl.trim() || null : null,
          cpf,
          birthDate: parseOptionalDate(body.birthDate),
          gender: cleanOptional(body.gender),
          email: cleanOptional(body.email)?.toLowerCase() ?? null,
          phone: cleanOptional(body.phone),
          emergencyContactName: cleanOptional(body.emergencyContactName),
          emergencyContactPhone: cleanOptional(body.emergencyContactPhone),
          guardianName: cleanOptional(body.guardianName),
          guardianPhone: cleanOptional(body.guardianPhone),
          guardianEmail: cleanOptional(body.guardianEmail)?.toLowerCase() ?? null,
          belt: body.belt,
          stripes: body.stripes,
          weightCategory: cleanOptional(body.weightCategory),
          enrollmentDate: parseOptionalDate(body.enrollmentDate) ?? new Date(),
          status: body.status,
          medicalClearance: body.medicalClearance,
          healthNotes: cleanOptional(body.healthNotes),
          technicalEvaluation: body.technicalEvaluation ?? null,
          behaviorEvaluation: body.behaviorEvaluation ?? null,
          competitionResults: cleanOptional(body.competitionResults),
          notes: cleanOptional(body.notes),
          ...(classGroupIds.length > 0
            ? {
                classEnrollments: {
                  create: classGroupIds.map((classGroupId) => ({ tenantId, classGroupId })),
                },
              }
            : {}),
        },
        include: athleteClassGroupsInclude,
      });

      await recordAudit(request, {
        action: 'athlete.create',
        entity: 'Athlete',
        entityId: athlete.id,
        metadata: { fullName: athlete.fullName, classGroupIds },
      });

      return reply.status(201).send({
        message: 'Atleta cadastrado com sucesso',
        athlete: withClassGroups(athlete),
      });
    }
  );

  // PATCH /api/athletes/:id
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
        body: updateAthleteBodySchema,
      },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;
      const body = request.body;

      const existing = await prisma.athlete.findFirst({
        where: { id, tenantId, deletedAt: null },
      });

      if (!existing) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta não encontrado nesta unidade',
        });
      }

      const cpf = normalizeCpf(body.cpf);
      if (cpf && cpf !== existing.cpf) {
        const conflict = await prisma.athlete.findUnique({
          where: { tenantId_cpf: { tenantId, cpf } },
        });
        if (conflict) {
          return reply.status(409).send({
            statusCode: 409,
            error: 'Conflict',
            message: 'Já existe outro atleta com este CPF nesta unidade',
          });
        }
      }

      if (body.classGroupIds !== undefined) {
        const classGroupIds = await resolveClassGroupIds(tenantId, body.classGroupIds);
        await prisma.$transaction([
          prisma.classEnrollment.deleteMany({
            where: { tenantId, athleteId: id, classGroupId: { notIn: classGroupIds } },
          }),
          ...(classGroupIds.length > 0
            ? [
                prisma.classEnrollment.createMany({
                  data: classGroupIds.map((classGroupId) => ({
                    tenantId,
                    athleteId: id,
                    classGroupId,
                  })),
                  skipDuplicates: true,
                }),
              ]
            : []),
        ]);
      }

      const athlete = await prisma.athlete.update({
        where: { id },
        include: athleteClassGroupsInclude,
        data: {
          ...(body.fullName !== undefined ? { fullName: body.fullName.trim() } : {}),
          ...(body.nickname !== undefined ? { nickname: cleanOptional(body.nickname) } : {}),
          ...(body.photoUrl !== undefined
            ? { photoUrl: body.photoUrl ? body.photoUrl.trim() || null : null }
            : {}),
          ...(body.cpf !== undefined ? { cpf } : {}),
          ...(body.birthDate !== undefined ? { birthDate: parseOptionalDate(body.birthDate) } : {}),
          ...(body.gender !== undefined ? { gender: cleanOptional(body.gender) } : {}),
          ...(body.email !== undefined
            ? { email: cleanOptional(body.email)?.toLowerCase() ?? null }
            : {}),
          ...(body.phone !== undefined ? { phone: cleanOptional(body.phone) } : {}),
          ...(body.emergencyContactName !== undefined
            ? { emergencyContactName: cleanOptional(body.emergencyContactName) }
            : {}),
          ...(body.emergencyContactPhone !== undefined
            ? { emergencyContactPhone: cleanOptional(body.emergencyContactPhone) }
            : {}),
          ...(body.guardianName !== undefined
            ? { guardianName: cleanOptional(body.guardianName) }
            : {}),
          ...(body.guardianPhone !== undefined
            ? { guardianPhone: cleanOptional(body.guardianPhone) }
            : {}),
          ...(body.guardianEmail !== undefined
            ? { guardianEmail: cleanOptional(body.guardianEmail)?.toLowerCase() ?? null }
            : {}),
          ...(body.belt !== undefined ? { belt: body.belt } : {}),
          ...(body.stripes !== undefined ? { stripes: body.stripes } : {}),
          ...(body.weightCategory !== undefined
            ? { weightCategory: cleanOptional(body.weightCategory) }
            : {}),
          ...(body.enrollmentDate !== undefined && body.enrollmentDate.trim() !== ''
            ? { enrollmentDate: parseOptionalDate(body.enrollmentDate) ?? existing.enrollmentDate }
            : {}),
          ...(body.status !== undefined ? { status: body.status } : {}),
          ...(body.medicalClearance !== undefined
            ? { medicalClearance: body.medicalClearance }
            : {}),
          ...(body.healthNotes !== undefined
            ? { healthNotes: cleanOptional(body.healthNotes) }
            : {}),
          ...(body.technicalEvaluation !== undefined
            ? { technicalEvaluation: body.technicalEvaluation }
            : {}),
          ...(body.behaviorEvaluation !== undefined
            ? { behaviorEvaluation: body.behaviorEvaluation }
            : {}),
          ...(body.competitionResults !== undefined
            ? { competitionResults: cleanOptional(body.competitionResults) }
            : {}),
          ...(body.notes !== undefined ? { notes: cleanOptional(body.notes) } : {}),
        },
      });

      await recordAudit(request, {
        action: 'athlete.update',
        entity: 'Athlete',
        entityId: athlete.id,
        metadata: { fullName: athlete.fullName },
      });

      return reply.send({
        message: 'Atleta atualizado com sucesso',
        athlete: withClassGroups(athlete),
      });
    }
  );

  // DELETE /api/athletes/:id
  typedApp.delete(
    '/:id',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN']),
      ],
      schema: {
        params: uuidParamsSchema,
        body: deleteAthleteBodySchema,
      },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;
      const exitReason = cleanOptional(request.body?.exitReason) ?? null;

      const existing = await prisma.athlete.findFirst({
        where: { id, tenantId, deletedAt: null },
      });

      if (!existing) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta não encontrado nesta unidade',
        });
      }

      await prisma.athlete.update({
        where: { id },
        data: { deletedAt: new Date(), exitReason },
      });

      await recordAudit(request, {
        action: 'athlete.delete',
        entity: 'Athlete',
        entityId: id,
        metadata: { fullName: existing.fullName, exitReason },
      });

      return reply.send({
        message: 'Atleta removido com sucesso',
      });
    }
  );

  // POST /api/athletes/:id/restore
  typedApp.post(
    '/:id/restore',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN']),
      ],
      schema: {
        params: uuidParamsSchema,
      },
    },
    async (request, reply) => {
      const { tenantId } = request.user;
      const { id } = request.params;

      const existing = await prisma.athlete.findFirst({
        where: { id, tenantId, deletedAt: { not: null } },
      });

      if (!existing) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Atleta removido não encontrado nesta unidade',
        });
      }

      const athlete = await prisma.athlete.update({
        where: { id },
        data: { deletedAt: null, exitReason: null },
      });

      await recordAudit(request, {
        action: 'athlete.restore',
        entity: 'Athlete',
        entityId: id,
        metadata: { fullName: existing.fullName },
      });

      return reply.send({
        message: 'Atleta restaurado com sucesso',
        athlete,
      });
    }
  );
}
