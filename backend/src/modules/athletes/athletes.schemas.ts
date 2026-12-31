import { z } from 'zod';
import { isValidBrazilianPhone, isValidCpf } from '../../utils/validation';

export const beltEnum = z.enum([
  'WHITE',
  'GREY',
  'YELLOW',
  'ORANGE',
  'GREEN',
  'BLUE',
  'PURPLE',
  'BROWN',
  'BLACK',
]);

export const athleteStatusEnum = z.enum(['ACTIVE', 'INACTIVE', 'FROZEN']);

const optionalText = z.string().trim().optional().or(z.literal(''));
const optionalCpf = z
  .string()
  .trim()
  .refine((val) => val === '' || isValidCpf(val), 'CPF inválido')
  .optional()
  .or(z.literal(''));
const optionalPhone = z
  .string()
  .trim()
  .refine(
    (val) => val === '' || isValidBrazilianPhone(val),
    'Telefone inválido (informe DDD + número)'
  )
  .optional()
  .or(z.literal(''));
const optionalDate = z
  .string()
  .trim()
  .refine((val) => val === '' || !Number.isNaN(Date.parse(val)), 'Data inválida')
  .optional()
  .or(z.literal(''));
const optionalScore = z
  .preprocess(
    (value) => (value === '' || value === null ? null : value),
    z.union([
      z.null(),
      z.coerce.number().int().min(0, 'Nota mínima 0').max(10, 'Nota máxima 10'),
    ])
  )
  .optional();

export const listAthletesQuerySchema = z.object({
  search: z.string().trim().optional(),
  belt: beltEnum.optional(),
  status: athleteStatusEnum.optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const createAthleteBodySchema = z.object({
  fullName: z.string().trim().min(2, 'Nome completo deve ter pelo menos 2 caracteres'),
  nickname: optionalText,
  photoUrl: z.string().trim().nullable().optional(),
  cpf: optionalCpf,
  birthDate: optionalDate,
  gender: optionalText,
  email: z.string().trim().email('E-mail inválido').optional().or(z.literal('')),
  phone: optionalPhone,
  emergencyContactName: optionalText,
  emergencyContactPhone: optionalPhone,
  guardianName: optionalText,
  guardianPhone: optionalPhone,
  guardianEmail: z.string().trim().email('E-mail do responsável inválido').optional().or(z.literal('')),
  belt: beltEnum.default('WHITE'),
  stripes: z.coerce.number().int().min(0).max(4).default(0),
  weightCategory: optionalText,
  enrollmentDate: optionalDate,
  status: athleteStatusEnum.default('ACTIVE'),
  medicalClearance: z.boolean().default(false),
  healthNotes: optionalText,
  technicalEvaluation: optionalScore,
  behaviorEvaluation: optionalScore,
  competitionResults: optionalText,
  notes: optionalText,
  classGroupIds: z.array(z.string().uuid('ID de turma inválido')).optional(),
});

export const updateAthleteBodySchema = z.object({
  fullName: z.string().trim().min(2, 'Nome completo deve ter pelo menos 2 caracteres').optional(),
  nickname: optionalText,
  photoUrl: z.string().trim().nullable().optional(),
  cpf: optionalCpf,
  birthDate: optionalDate,
  gender: optionalText,
  email: z.string().trim().email('E-mail inválido').optional().or(z.literal('')),
  phone: optionalPhone,
  emergencyContactName: optionalText,
  emergencyContactPhone: optionalPhone,
  guardianName: optionalText,
  guardianPhone: optionalPhone,
  guardianEmail: z.string().trim().email('E-mail do responsável inválido').optional().or(z.literal('')),
  belt: beltEnum.optional(),
  stripes: z.coerce.number().int().min(0).max(4).optional(),
  weightCategory: optionalText,
  enrollmentDate: optionalDate,
  status: athleteStatusEnum.optional(),
  medicalClearance: z.boolean().optional(),
  healthNotes: optionalText,
  technicalEvaluation: optionalScore,
  behaviorEvaluation: optionalScore,
  competitionResults: optionalText,
  notes: optionalText,
  classGroupIds: z.array(z.string().uuid('ID de turma inválido')).optional(),
});

export const deleteAthleteBodySchema = z
  .object({
    exitReason: optionalText,
  })
  .optional();

export const archivedAthletesQuerySchema = z.object({
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});

export const uploadPhotoBodySchema = z.object({
  dataUrl: z.string().min(32, 'Imagem inválida'),
});

export const documentTypeEnum = z.enum([
  'MEDICAL_CERTIFICATE',
  'IMAGE_TERM',
  'REGISTRATION_FORM',
  'OTHER',
]);

export const createDocumentBodySchema = z.object({
  type: documentTypeEnum,
  title: z.string().trim().min(2, 'Informe um título para o documento').max(120),
  dataUrl: z.string().min(32, 'Arquivo inválido'),
  fileName: z.string().trim().max(160).optional(),
  issuedAt: optionalDate,
  expiresAt: optionalDate,
});

export const documentParamsSchema = z.object({
  id: z.string().uuid('ID inválido'),
  documentId: z.string().uuid('ID do documento inválido'),
});

export const importAthletesBodySchema = z.object({
  csv: z.string().min(1, 'Envie o conteúdo da planilha').max(2_000_000, 'Planilha muito grande'),
  skipDuplicates: z.boolean().default(true),
});

export const mergeAthletesBodySchema = z.object({
  primaryId: z.string().uuid('ID do atleta principal inválido'),
  secondaryId: z.string().uuid('ID do atleta secundário inválido'),
});

export type BeltType = z.infer<typeof beltEnum>;
export type AthleteStatusType = z.infer<typeof athleteStatusEnum>;
export type CreateAthleteInput = z.infer<typeof createAthleteBodySchema>;
export type UpdateAthleteInput = z.infer<typeof updateAthleteBodySchema>;
