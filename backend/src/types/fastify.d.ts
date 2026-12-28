import { FastifyReply, FastifyRequest } from 'fastify';
import { AppRole, JWTPayload } from '../utils/auth';

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: JWTPayload;
    user: JWTPayload;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    generateAccessToken: (payload: JWTPayload) => string;
    generateRefreshToken: (payload: JWTPayload) => string;
    verifyRefreshToken: (token: string) => JWTPayload | null;
    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    verifyTenantAccess: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
    requireRoles: (
      allowedRoles: AppRole[]
    ) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}
