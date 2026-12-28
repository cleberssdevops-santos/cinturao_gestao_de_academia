import fp from 'fastify-plugin';
import cors from '@fastify/cors';
import { env } from '../config/env';

export default fp(async (app) => {
  const configuredOrigins = env.FRONTEND_URL.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const devOrigins =
    env.NODE_ENV === 'development'
      ? [
          'http://localhost:5174',
          'http://127.0.0.1:5174',
          'http://localhost:5173',
          'http://127.0.0.1:5173',
        ]
      : [];

  const allowedOrigins = Array.from(new Set([...configuredOrigins, ...devOrigins]));

  await app.register(cors, {
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });
});
