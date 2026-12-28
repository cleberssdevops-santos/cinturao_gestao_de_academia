import { FastifyInstance } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { prisma } from '../../utils/prisma';
import { hashPassword } from '../../utils/auth';
import { recordAudit } from '../../utils/audit';
import { revokeAllRefreshTokensForUser } from '../auth/token.service';
import {
  createUserBodySchema,
  updateUserBodySchema,
  uuidParamsSchema,
} from '../../utils/schemas';

export async function userRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // GET /api/users
  typedApp.get(
    '/',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER']),
      ],
    },
    async (request, reply) => {
      const currentUser = request.user;
      const memberships = await prisma.tenantUser.findMany({
        where: { tenantId: currentUser.tenantId, user: { deletedAt: null } },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              isActive: true,
              createdAt: true,
            },
          },
          createdBy: {
            select: {
              id: true,
              name: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      });

      return reply.send({
        users: memberships.map((m) => ({
          id: m.user.id,
          name: m.user.name,
          email: m.user.email,
          isActive: m.user.isActive,
          role: m.role,
          createdById: m.createdById,
          createdByName: m.createdBy?.name ?? null,
          canDelete:
            currentUser.role === 'SUPER_ADMIN' &&
            m.createdById === currentUser.sub &&
            m.user.id !== currentUser.sub,
          joinedAt: m.createdAt,
          createdAt: m.user.createdAt,
        })),
      });
    }
  );

  // POST /api/users (apenas SUPER_ADMIN)
  typedApp.post(
    '/',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN']),
      ],
      schema: {
        body: createUserBodySchema,
      },
    },
    async (request, reply) => {
      const currentUser = request.user;
      const { name, role, password, tenantId: requestedTenantId } = request.body;
      const normalizedEmail = request.body.email.trim().toLowerCase();

      const targetTenantId = requestedTenantId || currentUser.tenantId;
      const targetTenant = await prisma.tenant.findUnique({
        where: { id: targetTenantId },
        select: { id: true, name: true, isActive: true },
      });

      if (!targetTenant || !targetTenant.isActive) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Unidade selecionada não encontrada ou inativa',
        });
      }

      if (role === 'SUPER_ADMIN' && currentUser.role !== 'SUPER_ADMIN') {
        return reply.status(403).send({
          statusCode: 403,
          error: 'Forbidden',
          message: 'Apenas SUPER_ADMIN pode atribuir o nível Super Admin',
        });
      }

      const existingUser = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        include: {
          tenantUsers: {
            where: { tenantId: targetTenantId },
          },
        },
      });

      if (existingUser) {
        if (existingUser.deletedAt) {
          return reply.status(409).send({
            statusCode: 409,
            error: 'Conflict',
            message: 'Este e-mail pertence a um usuário removido e não pode ser reutilizado',
          });
        }

        if (existingUser.tenantUsers.length > 0) {
          return reply.status(409).send({
            statusCode: 409,
            error: 'Conflict',
            message: `Este usuário já está vinculado à unidade ${targetTenant.name}`,
          });
        }

        const membership = await prisma.tenantUser.create({
          data: {
            userId: existingUser.id,
            tenantId: targetTenantId,
            role,
            createdById: currentUser.sub,
          },
        });

        await recordAudit(request, {
          action: 'user.link_existing',
          entity: 'User',
          entityId: existingUser.id,
          metadata: { role, tenantId: targetTenantId },
        });

        return reply.status(201).send({
          linkedExisting: true,
          message: `Usuário existente vinculado à unidade ${targetTenant.name}`,
          tenantId: targetTenantId,
          user: {
            id: existingUser.id,
            name: existingUser.name,
            email: existingUser.email,
            isActive: existingUser.isActive,
            role: membership.role,
            createdById: membership.createdById,
            createdByName: currentUser.name,
            canDelete: true,
            joinedAt: membership.createdAt,
            createdAt: existingUser.createdAt,
          },
        });
      }

      const trimmedPassword = password?.trim() || '';
      if (trimmedPassword.length < 6) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Senha com pelo menos 6 caracteres é obrigatória para novos usuários',
        });
      }

      const passwordHash = await hashPassword(trimmedPassword);
      const created = await prisma.$transaction(async (tx) => {
        const newUser = await tx.user.create({
          data: {
            name: name.trim(),
            email: normalizedEmail,
            passwordHash,
            isActive: true,
          },
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
            createdAt: true,
          },
        });

        const membership = await tx.tenantUser.create({
          data: {
            userId: newUser.id,
            tenantId: targetTenantId,
            role,
            createdById: currentUser.sub,
          },
        });

        return { newUser, membership };
      });

      await recordAudit(request, {
        action: 'user.create',
        entity: 'User',
        entityId: created.newUser.id,
        metadata: { role, tenantId: targetTenantId, email: normalizedEmail },
      });

      return reply.status(201).send({
        linkedExisting: false,
        message: `Usuário criado e alocado na unidade ${targetTenant.name}`,
        tenantId: targetTenantId,
        user: {
          id: created.newUser.id,
          name: created.newUser.name,
          email: created.newUser.email,
          isActive: created.newUser.isActive,
          role: created.membership.role,
          createdById: created.membership.createdById,
          createdByName: currentUser.name,
          canDelete: true,
          joinedAt: created.membership.createdAt,
          createdAt: created.newUser.createdAt,
        },
      });
    }
  );

  // PATCH /api/users/:id
  typedApp.patch(
    '/:id',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN', 'TENANT_ADMIN']),
      ],
      schema: {
        params: uuidParamsSchema,
        body: updateUserBodySchema,
      },
    },
    async (request, reply) => {
      const currentUser = request.user;
      const { id } = request.params;
      const { name, role, isActive, password } = request.body;

      const membership = await prisma.tenantUser.findUnique({
        where: {
          userId_tenantId: {
            userId: id,
            tenantId: currentUser.tenantId,
          },
        },
        include: {
          user: {
            include: {
              _count: { select: { tenantUsers: true } },
            },
          },
        },
      });

      if (!membership || membership.user.deletedAt) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Usuário não encontrado nesta unidade',
        });
      }

      if (
        (membership.role === 'SUPER_ADMIN' || role === 'SUPER_ADMIN') &&
        currentUser.role !== 'SUPER_ADMIN'
      ) {
        return reply.status(403).send({
          statusCode: 403,
          error: 'Forbidden',
          message: 'Apenas SUPER_ADMIN pode gerenciar usuários com nível Super Admin',
        });
      }

      if (id === currentUser.sub && isActive === false) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Você não pode desativar sua própria conta',
        });
      }

      if (id === currentUser.sub && role && role !== currentUser.role) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Você não pode alterar seu próprio nível de acesso',
        });
      }

      if (
        isActive !== undefined &&
        membership.user._count.tenantUsers > 1 &&
        currentUser.role !== 'SUPER_ADMIN'
      ) {
        return reply.status(403).send({
          statusCode: 403,
          error: 'Forbidden',
          message:
            'Usuário pertence a múltiplas unidades; remova o vínculo desta unidade em vez de desativar globalmente',
        });
      }

      const trimmedPassword = password?.trim();
      const passwordHash =
        trimmedPassword && trimmedPassword.length > 0
          ? await hashPassword(trimmedPassword)
          : undefined;

      const updated = await prisma.$transaction(async (tx) => {
        const updatedUser = await tx.user.update({
          where: { id },
          data: {
            ...(name !== undefined ? { name: name.trim() } : {}),
            ...(isActive !== undefined ? { isActive } : {}),
            ...(passwordHash ? { passwordHash } : {}),
          },
          select: {
            id: true,
            name: true,
            email: true,
            isActive: true,
            createdAt: true,
          },
        });

        const updatedMembership = await tx.tenantUser.update({
          where: {
            userId_tenantId: {
              userId: id,
              tenantId: currentUser.tenantId,
            },
          },
          data: {
            ...(role !== undefined ? { role } : {}),
          },
        });

        return { updatedUser, updatedMembership };
      });

      await recordAudit(request, {
        action: 'user.update',
        entity: 'User',
        entityId: id,
        metadata: {
          ...(role !== undefined ? { role } : {}),
          ...(isActive !== undefined ? { isActive } : {}),
          passwordChanged: Boolean(passwordHash),
        },
      });

      return reply.send({
        user: {
          id: updated.updatedUser.id,
          name: updated.updatedUser.name,
          email: updated.updatedUser.email,
          isActive: updated.updatedUser.isActive,
          role: updated.updatedMembership.role,
          joinedAt: updated.updatedMembership.createdAt,
          createdAt: updated.updatedUser.createdAt,
        },
      });
    }
  );

  // DELETE /api/users/:id - apenas SUPER_ADMIN e somente usuários adicionados por ele
  typedApp.delete(
    '/:id',
    {
      preHandler: [
        app.authenticate,
        app.verifyTenantAccess,
        app.requireRoles(['SUPER_ADMIN']),
      ],
      schema: {
        params: uuidParamsSchema,
      },
    },
    async (request, reply) => {
      const currentUser = request.user;
      const { id } = request.params;

      if (id === currentUser.sub) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Você não pode remover a si mesmo da unidade',
        });
      }

      const membership = await prisma.tenantUser.findUnique({
        where: {
          userId_tenantId: {
            userId: id,
            tenantId: currentUser.tenantId,
          },
        },
        include: {
          user: { select: { email: true, deletedAt: true } },
        },
      });

      if (!membership || membership.user.deletedAt) {
        return reply.status(404).send({
          statusCode: 404,
          error: 'Not Found',
          message: 'Usuário não encontrado nesta unidade',
        });
      }

      if (membership.createdById !== currentUser.sub) {
        return reply.status(403).send({
          statusCode: 403,
          error: 'Forbidden',
          message: 'Você só pode excluir usuários adicionados por você',
        });
      }

      await prisma.$transaction(async (tx) => {
        await tx.tenantUser.delete({
          where: {
            userId_tenantId: {
              userId: id,
              tenantId: currentUser.tenantId,
            },
          },
        });

        const remainingLinks = await tx.tenantUser.count({
          where: { userId: id },
        });

        if (remainingLinks === 0) {
          await tx.user.update({
            where: { id },
            data: { deletedAt: new Date(), isActive: false },
          });
        }
      });

      await revokeAllRefreshTokensForUser(id);

      await recordAudit(request, {
        action: 'user.delete',
        entity: 'User',
        entityId: id,
        metadata: { email: membership.user.email },
      });

      return reply.send({
        message: 'Usuário removido da unidade com sucesso',
      });
    }
  );
}
