import { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import { prisma } from '../../utils/prisma';
import { AppRole, JWTPayload, hashPassword, verifyPassword } from '../../utils/auth';
import {
  changePasswordBodySchema,
  forgotPasswordBodySchema,
  loginBodySchema,
  resetPasswordBodySchema,
  switchTenantBodySchema,
} from '../../utils/schemas';
import { env } from '../../config/env';
import { recordAudit } from '../../utils/audit';
import { generateOpaqueToken, hashToken } from '../../utils/tokens';
import { parseDurationMs } from '../../utils/date';
import {
  formatRetryAfter,
  getLockoutDurationMs,
  isLocked,
  retryAfterSeconds,
} from '../../utils/lockout';
import { sendPasswordResetEmail } from '../../utils/mailer';
import {
  findActiveRefreshToken,
  issueRefreshToken,
  revokeAllRefreshTokensForUser,
  revokeRefreshTokenByJti,
} from './token.service';

function setRefreshTokenCookie(reply: FastifyReply, refreshToken: string) {
  reply.setCookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60,
  });
}

function clearRefreshTokenCookie(reply: FastifyReply) {
  reply.clearCookie('refreshToken', {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  });
}

function formatAvailableTenants(
  memberships: Array<{
    role: string;
    tenant: { id: string; name: string; slug: string };
  }>
) {
  return memberships.map((tu) => ({
    id: tu.tenant.id,
    name: tu.tenant.name,
    slug: tu.tenant.slug,
    role: tu.role,
  }));
}

function formatActiveTenant(tenant: {
  id: string;
  name: string;
  slug: string;
  brandLogoData: string | null;
  brandPrimaryColor: string | null;
  brandSidebarColor: string | null;
  brandName: string | null;
  brandTagline: string | null;
  brandDescription: string | null;
}) {
  return {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    branding: {
      logoData: tenant.brandLogoData,
      primaryColor: tenant.brandPrimaryColor,
      sidebarColor: tenant.brandSidebarColor,
      brandName: tenant.brandName,
      brandTagline: tenant.brandTagline,
      brandDescription: tenant.brandDescription,
    },
  };
}

function refreshMeta(request: FastifyRequest) {
  return {
    userAgent: request.headers['user-agent'] ?? null,
    ipAddress: request.ip ?? null,
  };
}

async function issueSession(
  app: FastifyInstance,
  reply: FastifyReply,
  request: FastifyRequest,
  payload: JWTPayload
) {
  const accessToken = app.generateAccessToken(payload);
  const { token: refreshToken } = await issueRefreshToken(app, payload, refreshMeta(request));
  setRefreshTokenCookie(reply, refreshToken);
  return accessToken;
}

async function revokeCookieToken(app: FastifyInstance, request: FastifyRequest) {
  const token = request.cookies.refreshToken;
  if (!token) return;
  const decoded = app.verifyRefreshToken(token);
  if (decoded?.jti) {
    await revokeRefreshTokenByJti(decoded.jti);
  }
}

export async function authRoutes(app: FastifyInstance) {
  const typedApp = app.withTypeProvider<ZodTypeProvider>();

  // POST /auth/login
  typedApp.post(
    '/login',
    {
      config: { rateLimit: { max: 10, timeWindow: '1 minute' } },
      schema: {
        body: loginBodySchema,
      },
    },
    async (request, reply) => {
      const normalizedEmail = request.body.email.trim().toLowerCase();
      const { password } = request.body;

      const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        include: {
          tenantUsers: {
            include: { tenant: true },
            where: { tenant: { isActive: true } },
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!user || !user.isActive || user.deletedAt) {
        await recordAudit(request, {
          action: 'auth.login_failed',
          entity: 'User',
          metadata: { email: normalizedEmail, reason: 'invalid_credentials' },
        });
        return reply.status(401).send({
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Credenciais inválidas',
        });
      }

      if (isLocked(user.lockedUntil)) {
        const retryAfter = retryAfterSeconds(user.lockedUntil as Date);
        reply.header('Retry-After', String(retryAfter));
        await recordAudit(request, {
          action: 'auth.login_blocked',
          entity: 'User',
          entityId: user.id,
          userId: user.id,
          metadata: { email: normalizedEmail, retryAfterSeconds: retryAfter },
        });
        return reply.status(429).send({
          statusCode: 429,
          error: 'Too Many Requests',
          message: `Conta temporariamente bloqueada por excesso de tentativas. Tente novamente em ${formatRetryAfter(retryAfter)}.`,
        });
      }

      const isValidPassword = await verifyPassword(password, user.passwordHash);
      if (!isValidPassword) {
        const attempts = user.failedLoginAttempts + 1;
        const lockDurationMs = getLockoutDurationMs(attempts);
        const lockedUntil = lockDurationMs ? new Date(Date.now() + lockDurationMs) : null;

        await prisma.user.update({
          where: { id: user.id },
          data: { failedLoginAttempts: attempts, lockedUntil },
        });

        await recordAudit(request, {
          action: 'auth.login_failed',
          entity: 'User',
          userId: user.id,
          metadata: {
            email: normalizedEmail,
            reason: 'invalid_credentials',
            attempts,
            locked: Boolean(lockDurationMs),
          },
        });

        if (lockedUntil) {
          const retryAfter = retryAfterSeconds(lockedUntil);
          reply.header('Retry-After', String(retryAfter));
          return reply.status(429).send({
            statusCode: 429,
            error: 'Too Many Requests',
            message: `Muitas tentativas de login. Conta bloqueada temporariamente por ${formatRetryAfter(retryAfter)}.`,
          });
        }

        return reply.status(401).send({
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Credenciais inválidas',
        });
      }

      if (user.failedLoginAttempts > 0 || user.lockedUntil) {
        await prisma.user.update({
          where: { id: user.id },
          data: { failedLoginAttempts: 0, lockedUntil: null },
        });
      }

      if (user.tenantUsers.length === 0) {
        return reply.status(403).send({
          statusCode: 403,
          error: 'Forbidden',
          message: 'Usuário não possui acesso a nenhuma unidade ativa',
        });
      }

      const defaultTenantUser = request.body.tenantSlug
        ? user.tenantUsers.find((membership) => membership.tenant.slug === request.body.tenantSlug)
        : user.tenantUsers[0];

      if (!defaultTenantUser) {
        return reply.status(401).send({
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Credenciais inválidas ou sem acesso à unidade informada',
        });
      }
      const payload: JWTPayload = {
        sub: user.id,
        email: user.email,
        name: user.name,
        tenantId: defaultTenantUser.tenantId,
        tenantSlug: defaultTenantUser.tenant.slug,
        role: defaultTenantUser.role as AppRole,
      };

      const accessToken = await issueSession(app, reply, request, payload);

      await recordAudit(request, {
        action: 'auth.login',
        entity: 'User',
        entityId: user.id,
        userId: user.id,
        tenantId: defaultTenantUser.tenantId,
      });

      return reply.send({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
        },
        tenant: formatActiveTenant(defaultTenantUser.tenant),
        role: defaultTenantUser.role,
        availableTenants: formatAvailableTenants(user.tenantUsers),
        accessToken,
      });
    }
  );

  // GET /auth/me
  typedApp.get(
    '/me',
    {
      preHandler: [app.authenticate],
    },
    async (request, reply) => {
      const user = request.user;
      const dbUser = await prisma.user.findUnique({
        where: { id: user.sub },
        include: {
          tenantUsers: {
            include: { tenant: true },
            where: { tenant: { isActive: true } },
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
        return reply.status(401).send({
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Usuário não encontrado ou inativo',
        });
      }

      const currentTenantUser = dbUser.tenantUsers.find((tu) => tu.tenantId === user.tenantId);
      if (!currentTenantUser) {
        return reply.status(403).send({
          statusCode: 403,
          error: 'Forbidden',
          message: 'Usuário não possui acesso à unidade selecionada',
        });
      }

      return reply.send({
        user: {
          id: dbUser.id,
          name: dbUser.name,
          email: dbUser.email,
        },
        tenant: formatActiveTenant(currentTenantUser.tenant),
        role: currentTenantUser.role,
        availableTenants: formatAvailableTenants(dbUser.tenantUsers),
      });
    }
  );

  // POST /auth/refresh
  typedApp.post(
    '/refresh',
    {
      config: { rateLimit: { max: 60, timeWindow: '1 minute' } },
    },
    async (request, reply) => {
      const refreshToken = request.cookies.refreshToken;
      if (!refreshToken) {
        return reply.status(401).send({
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Refresh token não fornecido',
        });
      }

      const decoded = app.verifyRefreshToken(refreshToken);
      if (!decoded || !decoded.jti) {
        clearRefreshTokenCookie(reply);
        return reply.status(401).send({
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Refresh token inválido ou expirado',
        });
      }

      const record = await findActiveRefreshToken(decoded.jti);
      if (!record || record.userId !== decoded.sub) {
        clearRefreshTokenCookie(reply);
        return reply.status(401).send({
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Sessão expirada ou revogada',
        });
      }

      const dbUser = await prisma.user.findUnique({
        where: { id: decoded.sub },
        include: {
          tenantUsers: {
            include: { tenant: true },
            where: { tenant: { isActive: true } },
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
        await revokeRefreshTokenByJti(decoded.jti);
        clearRefreshTokenCookie(reply);
        return reply.status(401).send({
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Usuário não encontrado ou inativo',
        });
      }

      const tenantUser =
        dbUser.tenantUsers.find((tu) => tu.tenantId === decoded.tenantId) ?? dbUser.tenantUsers[0];

      if (!tenantUser) {
        await revokeRefreshTokenByJti(decoded.jti);
        clearRefreshTokenCookie(reply);
        return reply.status(403).send({
          statusCode: 403,
          error: 'Forbidden',
          message: 'Acesso à unidade negado',
        });
      }

      const payload: JWTPayload = {
        sub: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
        tenantId: tenantUser.tenantId,
        tenantSlug: tenantUser.tenant.slug,
        role: tenantUser.role as AppRole,
      };

      const accessToken = app.generateAccessToken(payload);
      const { token: newRefreshToken, jti: newJti } = await issueRefreshToken(
        app,
        payload,
        refreshMeta(request)
      );
      await revokeRefreshTokenByJti(decoded.jti, newJti);
      setRefreshTokenCookie(reply, newRefreshToken);

      return reply.send({
        accessToken,
        user: {
          id: dbUser.id,
          name: dbUser.name,
          email: dbUser.email,
        },
        tenant: formatActiveTenant(tenantUser.tenant),
        role: tenantUser.role,
        availableTenants: formatAvailableTenants(dbUser.tenantUsers),
      });
    }
  );

  // POST /auth/switch-tenant
  typedApp.post(
    '/switch-tenant',
    {
      preHandler: [app.authenticate],
      schema: {
        body: switchTenantBodySchema,
      },
    },
    async (request, reply) => {
      const user = request.user;
      const { tenantId } = request.body;

      const dbUser = await prisma.user.findUnique({
        where: { id: user.sub },
        include: {
          tenantUsers: {
            include: { tenant: true },
            where: { tenant: { isActive: true } },
            orderBy: { createdAt: 'asc' },
          },
        },
      });

      if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
        return reply.status(401).send({
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Usuário não encontrado ou inativo',
        });
      }

      const tenantUser = dbUser.tenantUsers.find((tu) => tu.tenantId === tenantId);
      if (!tenantUser) {
        return reply.status(403).send({
          statusCode: 403,
          error: 'Forbidden',
          message: 'Usuário não possui acesso a esta unidade',
        });
      }

      const payload: JWTPayload = {
        sub: dbUser.id,
        email: dbUser.email,
        name: dbUser.name,
        tenantId: tenantUser.tenantId,
        tenantSlug: tenantUser.tenant.slug,
        role: tenantUser.role as AppRole,
      };

      await revokeCookieToken(app, request);
      const accessToken = await issueSession(app, reply, request, payload);

      await recordAudit(request, {
        action: 'auth.switch_tenant',
        entity: 'Tenant',
        entityId: tenantUser.tenantId,
        tenantId: tenantUser.tenantId,
      });

      return reply.send({
        accessToken,
        user: {
          id: dbUser.id,
          name: dbUser.name,
          email: dbUser.email,
        },
        tenant: formatActiveTenant(tenantUser.tenant),
        role: tenantUser.role,
        availableTenants: formatAvailableTenants(dbUser.tenantUsers),
      });
    }
  );

  // POST /auth/logout
  typedApp.post('/logout', async (request, reply) => {
    const token = request.cookies.refreshToken;
    const decoded = token ? app.verifyRefreshToken(token) : null;
    await revokeCookieToken(app, request);
    clearRefreshTokenCookie(reply);

    if (decoded) {
      await recordAudit(request, {
        action: 'auth.logout',
        entity: 'User',
        entityId: decoded.sub,
        userId: decoded.sub,
        tenantId: decoded.tenantId,
      });
    }

    return reply.send({ message: 'Logout realizado com sucesso' });
  });

  // POST /auth/logout-all
  typedApp.post(
    '/logout-all',
    {
      preHandler: [app.authenticate],
    },
    async (request, reply) => {
      await revokeAllRefreshTokensForUser(request.user.sub);
      clearRefreshTokenCookie(reply);

      await recordAudit(request, {
        action: 'auth.logout_all',
        entity: 'User',
        entityId: request.user.sub,
      });

      return reply.send({ message: 'Todas as sessões foram encerradas' });
    }
  );

  // POST /auth/change-password
  typedApp.post(
    '/change-password',
    {
      preHandler: [app.authenticate],
      config: { rateLimit: { max: 5, timeWindow: '15 minutes' } },
      schema: { body: changePasswordBodySchema },
    },
    async (request, reply) => {
      const dbUser = await prisma.user.findUnique({ where: { id: request.user.sub } });

      if (!dbUser || !dbUser.isActive || dbUser.deletedAt) {
        return reply.status(401).send({
          statusCode: 401,
          error: 'Unauthorized',
          message: 'Usuário não encontrado ou inativo',
        });
      }

      const isValidPassword = await verifyPassword(
        request.body.currentPassword,
        dbUser.passwordHash
      );

      if (!isValidPassword) {
        await recordAudit(request, {
          action: 'auth.change_password_failed',
          entity: 'User',
          entityId: dbUser.id,
          metadata: { reason: 'invalid_current_password' },
        });
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Senha atual incorreta',
        });
      }

      const passwordHash = await hashPassword(request.body.newPassword);

      await prisma.user.update({
        where: { id: dbUser.id },
        data: { passwordHash },
      });

      await revokeAllRefreshTokensForUser(dbUser.id);
      clearRefreshTokenCookie(reply);

      await recordAudit(request, {
        action: 'auth.change_password',
        entity: 'User',
        entityId: dbUser.id,
      });

      return reply.send({
        message: 'Senha alterada com sucesso. Faça login novamente.',
      });
    }
  );

  // POST /auth/forgot-password
  typedApp.post(
    '/forgot-password',
    {
      config: { rateLimit: { max: 5, timeWindow: '15 minutes' } },
      schema: { body: forgotPasswordBodySchema },
    },
    async (request, reply) => {
      const normalizedEmail = request.body.email.trim().toLowerCase();
      const user = await prisma.user.findUnique({ where: { email: normalizedEmail } });

      let devResetUrl: string | undefined;

      if (user && user.isActive && !user.deletedAt) {
        await prisma.passwordResetToken.updateMany({
          where: { userId: user.id, usedAt: null },
          data: { usedAt: new Date() },
        });

        const token = generateOpaqueToken(32);
        const expiresAt = new Date(Date.now() + parseDurationMs(env.PASSWORD_RESET_EXPIRES_IN));

        await prisma.passwordResetToken.create({
          data: {
            userId: user.id,
            tokenHash: hashToken(token),
            expiresAt,
          },
        });

        const resetUrl = `${env.FRONTEND_URL.replace(/\/$/, '')}/reset-password?token=${token}`;
        const { delivered } = await sendPasswordResetEmail({
          to: user.email,
          name: user.name,
          resetUrl,
        });

        if (!delivered && env.NODE_ENV !== 'production') {
          devResetUrl = resetUrl;
        }

        await recordAudit(request, {
          action: 'auth.password_reset_requested',
          entity: 'User',
          entityId: user.id,
          userId: user.id,
          tenantId: null,
          metadata: { email: normalizedEmail },
        });
      }

      return reply.send({
        message:
          'Se o e-mail estiver cadastrado, enviaremos as instruções para redefinir a senha.',
        ...(devResetUrl ? { devResetUrl } : {}),
      });
    }
  );

  // POST /auth/reset-password
  typedApp.post(
    '/reset-password',
    {
      config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
      schema: { body: resetPasswordBodySchema },
    },
    async (request, reply) => {
      const tokenHash = hashToken(request.body.token);
      const record = await prisma.passwordResetToken.findUnique({
        where: { tokenHash },
        include: { user: true },
      });

      if (
        !record ||
        record.usedAt ||
        record.expiresAt.getTime() <= Date.now() ||
        !record.user.isActive ||
        record.user.deletedAt
      ) {
        return reply.status(400).send({
          statusCode: 400,
          error: 'Bad Request',
          message: 'Token inválido ou expirado. Solicite uma nova redefinição.',
        });
      }

      const passwordHash = await hashPassword(request.body.password);

      await prisma.$transaction([
        prisma.user.update({
          where: { id: record.userId },
          data: { passwordHash },
        }),
        prisma.passwordResetToken.update({
          where: { id: record.id },
          data: { usedAt: new Date() },
        }),
        prisma.passwordResetToken.updateMany({
          where: { userId: record.userId, usedAt: null },
          data: { usedAt: new Date() },
        }),
      ]);

      await revokeAllRefreshTokensForUser(record.userId);
      clearRefreshTokenCookie(reply);

      await recordAudit(request, {
        action: 'auth.password_reset',
        entity: 'User',
        entityId: record.userId,
        userId: record.userId,
        tenantId: null,
      });

      return reply.send({
        message: 'Senha redefinida com sucesso. Faça login novamente.',
      });
    }
  );
}
