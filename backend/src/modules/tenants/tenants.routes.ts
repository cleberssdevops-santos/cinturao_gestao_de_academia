import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { prisma } from '../../utils/prisma';
import { recordAudit } from '../../utils/audit';
import {
  createTenantBodySchema,
  tenantBrandingBodySchema,
  tenantSlugParamsSchema,
  updateTenantBodySchema,
  uuidParamsSchema,
} from '../../utils/schemas';

const MAX_LOGO_BYTES = 512 * 1024;

function generateSlug(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function isValidLogoData(data: string): boolean {
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(data);
  if (!match) return false;

  const [, mime, encoded] = match;
  const bytes = Buffer.from(encoded, 'base64');
  if (
    bytes.length === 0 ||
    bytes.length > MAX_LOGO_BYTES ||
    bytes.toString('base64') !== encoded
  ) {
    return false;
  }

  if (mime === 'png') {
    return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (mime === 'jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  return (
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP'
  );
}

export async function tenantRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // GET /api/tenants/public-units
  typedApp.get(
    '/public-units',
    {
      config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
    },
    async (_request, reply) => {
      const units = await prisma.tenant.findMany({
        where: { isActive: true },
        select: { name: true, slug: true },
        orderBy: { name: 'asc' },
      });

      return reply.send({ units });
    }
  );

  // GET /api/tenants/public-branding/:slug
  typedApp.get(
    '/public-branding/:slug',
    {
      schema: {
        params: tenantSlugParamsSchema,
      },
    },
    async (request, reply) => {
      const tenant = await prisma.tenant.findFirst({
        where: { slug: request.params.slug, isActive: true },
        select: {
          name: true,
          slug: true,
          brandLogoData: true,
          brandPrimaryColor: true,
          brandSidebarColor: true,
          brandName: true,
          brandTagline: true,
          brandDescription: true,
        },
      });

      if (!tenant) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Unidade não encontrada',
        });
      }

      return reply.send({
        tenant: { name: tenant.name, slug: tenant.slug },
        branding: {
          logoData: tenant.brandLogoData,
          primaryColor: tenant.brandPrimaryColor,
          sidebarColor: tenant.brandSidebarColor,
          brandName: tenant.brandName,
          brandTagline: tenant.brandTagline,
          brandDescription: tenant.brandDescription,
        },
      });
    }
  );

  // GET /api/tenants/branding
  typedApp.get(
    '/branding',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN']),
      ],
    },
    async (request, reply) => {
      const tenant = await prisma.tenant.findUnique({
        where: { id: request.user.tenantId },
      });

      if (!tenant) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Unidade não encontrada',
        });
      }

      return reply.send({
        branding: {
          logoData: tenant.brandLogoData,
          primaryColor: tenant.brandPrimaryColor,
          sidebarColor: tenant.brandSidebarColor,
          brandName: tenant.brandName,
          brandTagline: tenant.brandTagline,
          brandDescription: tenant.brandDescription,
        },
      });
    }
  );

  // PUT /api/tenants/branding
  typedApp.put(
    '/branding',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN']),
      ],
      schema: {
        body: tenantBrandingBodySchema,
      },
    },
    async (request, reply) => {
      const {
        logoData,
        primaryColor,
        sidebarColor,
        brandName,
        brandTagline,
        brandDescription,
      } = request.body;

      if (logoData !== null && !isValidLogoData(logoData)) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Envie uma imagem PNG, JPEG ou WebP válida de até 512 KB',
        });
      }

      const tenant = await prisma.tenant.update({
        where: { id: request.user.tenantId },
        data: {
          brandLogoData: logoData,
          brandPrimaryColor: primaryColor,
          brandSidebarColor: sidebarColor,
          brandName: brandName.trim(),
          brandTagline: brandTagline?.trim() || null,
          brandDescription: brandDescription?.trim() || null,
        },
      });

      await recordAudit(request, {
        action: 'tenant.branding_update',
        entity: 'Tenant',
        entityId: tenant.id,
        metadata: { brandName: tenant.brandName, primaryColor: tenant.brandPrimaryColor },
      });

      return reply.send({
        branding: {
          logoData: tenant.brandLogoData,
          primaryColor: tenant.brandPrimaryColor,
          sidebarColor: tenant.brandSidebarColor,
          brandName: tenant.brandName,
          brandTagline: tenant.brandTagline,
          brandDescription: tenant.brandDescription,
        },
      });
    }
  );

  // GET /api/tenants
  typedApp.get(
    '/',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN']),
      ],
    },
    async (_request, reply) => {
      const tenants = await prisma.tenant.findMany({
        include: {
          _count: {
            select: { tenantUsers: true, athletes: true },
          },
        },
        orderBy: { createdAt: 'asc' },
      });

      return reply.send({
        tenants: tenants.map((t) => ({
          id: t.id,
          name: t.name,
          slug: t.slug,
          isActive: t.isActive,
          usersCount: t._count.tenantUsers,
          athletesCount: t._count.athletes,
          createdAt: t.createdAt,
        })),
      });
    }
  );

  // POST /api/tenants
  typedApp.post(
    '/',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN']),
      ],
      schema: {
        body: createTenantBodySchema,
      },
    },
    async (request, reply) => {
      const currentUser = request.user;
      const name = request.body.name.trim();
      const rawSlug = request.body.slug?.trim();
      const slug = rawSlug && rawSlug.length > 0 ? rawSlug : generateSlug(name);

      if (!slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Não foi possível gerar um slug válido para a unidade',
        });
      }

      const existing = await prisma.tenant.findUnique({ where: { slug } });
      if (existing) {
        return reply.status(409).send({
          statusCode: 409,
          error: 'Conflict',
          message: 'Já existe uma unidade com este slug',
        });
      }

      const tenant = await prisma.$transaction(async (tx) => {
        const createdTenant = await tx.tenant.create({
          data: { name, slug, isActive: true },
        });

        await tx.tenantUser.create({
          data: {
            userId: currentUser.sub,
            tenantId: createdTenant.id,
            role: 'SUPER_ADMIN',
          },
        });

        return createdTenant;
      });

      await recordAudit(request, {
        action: 'tenant.create',
        entity: 'Tenant',
        entityId: tenant.id,
        metadata: { name: tenant.name, slug: tenant.slug },
      });

      return reply.status(201).send({
        tenant: {
          id: tenant.id,
          name: tenant.name,
          slug: tenant.slug,
          isActive: tenant.isActive,
          usersCount: 1,
          athletesCount: 0,
          createdAt: tenant.createdAt,
        },
      });
    }
  );

  // PATCH /api/tenants/:id
  typedApp.patch(
    '/:id',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN']),
      ],
      schema: {
        params: uuidParamsSchema,
        body: updateTenantBodySchema,
      },
    },
    async (request, reply) => {
      const currentUser = request.user;
      const { id } = request.params;
      const { name, slug, isActive } = request.body;

      const existing = await prisma.tenant.findUnique({
        where: { id },
        include: {
          _count: {
            select: { tenantUsers: true, athletes: true },
          },
        },
      });

      if (!existing) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Unidade não encontrada',
        });
      }

      if (id === currentUser.tenantId && isActive === false) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Não é possível desativar a unidade ativa na sessão atual',
        });
      }

      if (slug && slug !== existing.slug) {
        const slugConflict = await prisma.tenant.findUnique({ where: { slug } });
        if (slugConflict) {
          return reply.status(409).send({
            statusCode: 409,
            error: 'Conflict',
            message: 'Já existe uma unidade com este slug',
          });
        }
      }

      const updated = await prisma.tenant.update({
        where: { id },
        data: {
          ...(name !== undefined ? { name: name.trim() } : {}),
          ...(slug !== undefined ? { slug } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
        },
        include: {
          _count: {
            select: { tenantUsers: true, athletes: true },
          },
        },
      });

      await recordAudit(request, {
        action: 'tenant.update',
        entity: 'Tenant',
        entityId: updated.id,
        metadata: {
          ...(name !== undefined ? { name: updated.name } : {}),
          ...(slug !== undefined ? { slug: updated.slug } : {}),
          ...(isActive !== undefined ? { isActive: updated.isActive } : {}),
        },
      });

      return reply.send({
        tenant: {
          id: updated.id,
          name: updated.name,
          slug: updated.slug,
          isActive: updated.isActive,
          usersCount: updated._count.tenantUsers,
          athletesCount: updated._count.athletes,
          createdAt: updated.createdAt,
        },
      });
    }
  );
}
