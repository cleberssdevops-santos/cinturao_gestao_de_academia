import { z } from 'zod';

export const roleEnum = z.enum(['SUPER_ADMIN', 'TENANT_ADMIN', 'MANAGER', 'USER']);

export const loginBodySchema = z.object({
  email: z.string().trim().email('E-mail inválido'),
  password: z.string().min(1, 'Senha é obrigatória'),
  tenantSlug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Identificador da unidade inválido')
    .optional()
    .or(z.literal('')),
});

export const tenantSlugParamsSchema = z.object({
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Identificador da unidade inválido'),
});

export const switchTenantBodySchema = z.object({
  tenantId: z.string().uuid('ID do tenant inválido'),
});

export const forgotPasswordBodySchema = z.object({
  email: z.string().trim().email('E-mail inválido'),
});

export const resetPasswordBodySchema = z.object({
  token: z.string().trim().min(32, 'Token inválido'),
  password: z.string().min(6, 'Senha deve ter pelo menos 6 caracteres'),
});

export const changePasswordBodySchema = z
  .object({
    currentPassword: z.string().min(1, 'Senha atual é obrigatória'),
    newPassword: z.string().min(6, 'Nova senha deve ter pelo menos 6 caracteres'),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'A nova senha deve ser diferente da senha atual',
    path: ['newPassword'],
  });

export const createUserBodySchema = z.object({
  name: z.string().trim().min(2, 'Nome deve ter pelo menos 2 caracteres'),
  email: z.string().trim().email('E-mail inválido'),
  password: z
    .string()
    .min(6, 'Senha deve ter pelo menos 6 caracteres')
    .optional()
    .or(z.literal('')),
  role: roleEnum.default('USER'),
  tenantId: z.string().uuid('ID da unidade inválido').optional(),
});

export const updateUserBodySchema = z.object({
  name: z.string().trim().min(2, 'Nome deve ter pelo menos 2 caracteres').optional(),
  role: roleEnum.optional(),
  isActive: z.boolean().optional(),
  password: z
    .string()
    .min(6, 'Senha deve ter pelo menos 6 caracteres')
    .optional()
    .or(z.literal('')),
});

export const uuidParamsSchema = z.object({
  id: z.string().uuid('ID inválido'),
});

export const createTenantBodySchema = z.object({
  name: z.string().trim().min(2, 'Nome da organização é obrigatório'),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug deve conter apenas letras minúsculas, números e hífens')
    .optional()
    .or(z.literal('')),
});

export const updateTenantBodySchema = z.object({
  name: z.string().trim().min(2, 'Nome da organização deve ter pelo menos 2 caracteres').optional(),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug deve conter apenas letras minúsculas, números e hífens')
    .optional(),
  isActive: z.boolean().optional(),
});

export const tenantBrandingBodySchema = z.object({
  logoData: z.string().max(700_000).nullable(),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Cor principal inválida'),
  sidebarColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Cor lateral inválida').nullable(),
  brandName: z.string().trim().min(2).max(80),
  brandTagline: z.string().trim().max(100).nullable(),
  brandDescription: z.string().trim().max(300).nullable(),
});

export type LoginInput = z.infer<typeof loginBodySchema>;
export type SwitchTenantInput = z.infer<typeof switchTenantBodySchema>;
export type CreateUserInput = z.infer<typeof createUserBodySchema>;
export type UpdateUserInput = z.infer<typeof updateUserBodySchema>;
export type CreateTenantInput = z.infer<typeof createTenantBodySchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantBodySchema>;
export type TenantBrandingInput = z.infer<typeof tenantBrandingBodySchema>;
