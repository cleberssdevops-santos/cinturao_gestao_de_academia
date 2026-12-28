import { describe, expect, it, vi } from 'vitest';
import Fastify from 'fastify';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';

const findMany = vi.hoisted(() => vi.fn());

vi.mock('../src/utils/prisma', () => ({
  prisma: { tenant: { findMany } },
}));

import { tenantRoutes } from '../src/modules/tenants/tenants.routes';

describe('GET /api/tenants/public-units', () => {
  it('lista nome e slug apenas das unidades ativas', async () => {
    findMany.mockResolvedValue([{ name: 'Centro', slug: 'centro' }]);

    const app = Fastify();
    app.setValidatorCompiler(validatorCompiler);
    app.setSerializerCompiler(serializerCompiler);
    app.decorate('authenticate', async () => {});
    app.decorate('verifyTenantAccess', async () => {});
    app.decorate('requireRoles', () => async () => {});

    await app.register(tenantRoutes, { prefix: '/api/tenants' });

    const response = await app.inject({
      method: 'GET',
      url: '/api/tenants/public-units',
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ units: [{ name: 'Centro', slug: 'centro' }] });
    expect(findMany).toHaveBeenCalledWith({
      where: { isActive: true },
      select: { name: true, slug: true },
      orderBy: { name: 'asc' },
    });

    await app.close();
  });
});
