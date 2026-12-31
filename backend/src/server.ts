import 'dotenv/config';
import { randomUUID } from 'crypto';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import { env } from './config/env';
import { buildHealthPayload, checkDatabase } from './utils/health';
import { authRoutes } from './modules/auth/auth.routes';
import { userRoutes } from './modules/users/users.routes';
import { tenantRoutes } from './modules/tenants/tenants.routes';
import { athleteRoutes } from './modules/athletes/athletes.routes';
import { classRoutes } from './modules/classes/classes.routes';
import { attendanceRoutes } from './modules/attendance/attendance.routes';
import { graduationRoutes } from './modules/graduations/graduations.routes';
import { trialRoutes } from './modules/trials/trials.routes';
import { reportRoutes } from './modules/reports/reports.routes';
import { auditRoutes } from './modules/audit/audit.routes';
import corsPlugin from './plugins/cors';
import cookiePlugin from './plugins/cookie';
import authPlugin from './plugins/auth';
import rateLimitPlugin from './plugins/rate-limit';
import swaggerPlugin from './plugins/swagger';
import fastifyStatic from '@fastify/static';
import { UPLOADS_ROOT, ensureUploadDir } from './utils/uploads';

async function main() {
  const app = Fastify({
    logger: {
      level: env.LOG_LEVEL,
      transport:
        env.NODE_ENV === 'development'
          ? {
              target: 'pino-pretty',
              options: {
                colorize: true,
                translateTime: 'HH:MM:ss Z',
                ignore: 'pid,hostname',
              },
            }
          : undefined,
    },
    genReqId: (request) => {
      const header = request.headers['x-request-id'];
      if (typeof header === 'string' && header.trim().length > 0 && header.length <= 128) {
        return header.trim();
      }
      return randomUUID();
    },
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  // Propaga o requestId na resposta e coleta métricas básicas em memória
  const metrics = {
    startedAt: new Date().toISOString(),
    requestsTotal: 0,
    errorsTotal: 0,
    byStatus: {} as Record<string, number>,
    totalDurationMs: 0,
  };

  app.addHook('onSend', async (request, reply, payload) => {
    reply.header('x-request-id', request.id);
    return payload;
  });

  app.addHook('onResponse', async (_request, reply) => {
    metrics.requestsTotal += 1;
    if (reply.statusCode >= 500) metrics.errorsTotal += 1;
    const statusClass = `${Math.floor(reply.statusCode / 100)}xx`;
    metrics.byStatus[statusClass] = (metrics.byStatus[statusClass] || 0) + 1;
    metrics.totalDurationMs += reply.elapsedTime;
  });

  await app.register(corsPlugin);
  await app.register(cookiePlugin);
  await app.register(authPlugin);
  await app.register(rateLimitPlugin);
  await app.register(swaggerPlugin);

  // Arquivos enviados (fotos de atletas e documentos) servidos pelo próprio servidor
  ensureUploadDir('athletes');
  ensureUploadDir('documents');
  await app.register(fastifyStatic, {
    root: UPLOADS_ROOT,
    prefix: '/uploads/',
    decorateReply: false,
    index: false,
    list: false,
  });

  // Liveness: processo está de pé (não consulta o banco)
  app.get('/health/live', async () => buildHealthPayload(null, process.uptime()));

  // Health/readiness: valida conectividade com o banco (SELECT 1)
  app.get('/health', async (_request, reply) => {
    const dbUp = await checkDatabase();
    return reply.status(dbUp ? 200 : 503).send(buildHealthPayload(dbUp, process.uptime()));
  });
  app.get('/health/ready', async (_request, reply) => {
    const dbUp = await checkDatabase();
    return reply.status(dbUp ? 200 : 503).send(buildHealthPayload(dbUp, process.uptime()));
  });

  // Métricas básicas em JSON (contadores agregados, sem dados sensíveis)
  app.get('/metrics', async () => ({
    ...metrics,
    avgDurationMs:
      metrics.requestsTotal > 0
        ? Number((metrics.totalDurationMs / metrics.requestsTotal).toFixed(2))
        : 0,
  }));

  await app.register(authRoutes, { prefix: '/auth' });
  await app.register(userRoutes, { prefix: '/api/users' });
  await app.register(tenantRoutes, { prefix: '/api/tenants' });
  await app.register(athleteRoutes, { prefix: '/api/athletes' });
  await app.register(classRoutes, { prefix: '/api/classes' });
  await app.register(attendanceRoutes, { prefix: '/api/attendance' });
  await app.register(graduationRoutes, { prefix: '/api/graduations' });
  await app.register(trialRoutes, { prefix: '/api/trials' });
  await app.register(reportRoutes, { prefix: '/api/reports' });
  await app.register(auditRoutes, { prefix: '/api/audit' });

  app.setNotFoundHandler((request, reply) => {
    reply.status(404).send({
      statusCode: 404,
      error: 'Not Found',
      message: `Rota ${request.method} ${request.url} não encontrada`,
    });
  });

  app.setErrorHandler((error, request, reply) => {
    request.log.error({ err: error }, 'Erro na requisição');

    if (error.validation && error.validation.length > 0) {
      const firstValidation = error.validation[0];
      return reply.status(400).send({
        statusCode: 400,
        error: 'Bad Request',
        message: firstValidation.message || 'Erro de validação',
        details: error.validation,
      });
    }

    const statusCode = error.statusCode || 500;
    reply.status(statusCode).send({
      statusCode,
      error: error.name || 'Internal Server Error',
      message: error.message || 'Erro interno do servidor',
    });
  });

  try {
    await app.listen({ port: env.PORT, host: env.HOST });
    console.log(`🥋 KeyBJJ API rodando em http://${env.HOST}:${env.PORT}`);
    console.log(`📚 Documentação Swagger: http://${env.HOST}:${env.PORT}/docs`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

main();
