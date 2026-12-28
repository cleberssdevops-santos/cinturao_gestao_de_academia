import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';
import jsonwebtoken, { SignOptions } from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../utils/prisma';
import { AppRole, JWTPayload } from '../utils/auth';

export default fp(async (app) => {
  await app.register(jwt, {
    secret: env.JWT_SECRET,
    sign: {
      expiresIn: env.JWT_EXPIRES_IN,
    },
    verify: {
      algorithms: ['HS256'],
    },
  });

  app.decorate('generateAccessToken', function (payload: JWTPayload) {
    return app.jwt.sign(payload);
  });

  app.decorate('generateRefreshToken', function (payload: JWTPayload) {
    return jsonwebtoken.sign(payload, env.JWT_REFRESH_SECRET, {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
    });
  });

  app.decorate('verifyRefreshToken', function (token: string): JWTPayload | null {
    try {
      return jsonwebtoken.verify(token, env.JWT_REFRESH_SECRET) as JWTPayload;
    } catch {
      return null;
    }
  });

  app.decorate('authenticate', async function (request, reply) {
    try {
      await request.jwtVerify();
      // Enriquece os logs da requisição com o contexto do usuário/tenant
      request.log = request.log.child({
        userId: request.user.sub,
        tenantId: request.user.tenantId,
      });
    } catch {
      return reply.status(401).send({
        statusCode: 401,
        error: 'Unauthorized',
        message: 'Token inválido ou expirado',
      });
    }
  });

  app.decorate('verifyTenantAccess', async function (request, reply) {
    const user = request.user;
    if (!user?.sub || !user?.tenantId) {
      return reply.status(403).send({
        statusCode: 403,
        error: 'Forbidden',
        message: 'Unidade não selecionada',
      });
    }

    const membership = await prisma.tenantUser.findUnique({
      where: {
        userId_tenantId: {
          userId: user.sub,
          tenantId: user.tenantId,
        },
      },
      include: {
        user: { select: { isActive: true, deletedAt: true } },
        tenant: { select: { isActive: true } },
      },
    });

    if (
      !membership ||
      !membership.user.isActive ||
      membership.user.deletedAt ||
      !membership.tenant.isActive
    ) {
      return reply.status(403).send({
        statusCode: 403,
        error: 'Forbidden',
        message: 'Acesso à unidade negado ou inativo',
      });
    }

    request.user.role = membership.role as AppRole;
  });

  app.decorate('requireRoles', function (allowedRoles: AppRole[]) {
    return async function (request, reply) {
      const user = request.user;
      if (!user || !allowedRoles.includes(user.role)) {
        return reply.status(403).send({
          statusCode: 403,
          error: 'Forbidden',
          message: 'Você não tem permissão para acessar este recurso',
        });
      }
    };
  });
});
