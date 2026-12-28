import argon2 from 'argon2';

export type AppRole = 'SUPER_ADMIN' | 'TENANT_ADMIN' | 'MANAGER' | 'USER';

export interface JWTPayload {
  sub: string;
  email: string;
  name: string;
  tenantId: string;
  tenantSlug: string;
  role: AppRole;
  jti?: string;
}

export async function hashPassword(password: string): Promise<string> {
  return argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 2 ** 16,
    timeCost: 3,
    parallelism: 1,
  });
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  try {
    return await argon2.verify(hash, password);
  } catch {
    return false;
  }
}
