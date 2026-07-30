import { z } from 'zod';

// Apenas dígitos: CPF (11) ou CNPJ (14). A máscara é responsabilidade do front.
const documentSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .refine((value) => value.length === 11 || value.length === 14, {
    message: 'Documento deve ser um CPF (11 dígitos) ou CNPJ (14 dígitos).',
  });

// E.164 sem o "+": DDI + DDN + número.
const phoneSchema = z
  .string()
  .transform((value) => value.replace(/\D/g, ''))
  .refine((value) => value.length >= 10 && value.length <= 15, {
    message: 'Telefone deve ter entre 10 e 15 dígitos.',
  });

export const createAccountSchema = z.object({
  email: z.email('E-mail inválido.').toLowerCase().trim(),
  password: z.string().min(8, 'Senha deve ter no mínimo 8 caracteres.').max(72),
  ownerName: z.string().min(2, 'Nome do responsável é obrigatório.').trim(),
  tradeName: z.string().min(2, 'Nome fantasia é obrigatório.').trim(),
  document: documentSchema,
  phone: phoneSchema,
  addressLine: z.string().trim().min(1).optional(),
});

export type CreateAccountInput = z.infer<typeof createAccountSchema>;

// Resposta pública: nunca inclui passwordHash nem os campos de custo de IA.
export const accountPublicSchema = z.object({
  id: z.uuid(),
  email: z.string(),
  ownerName: z.string(),
  tradeName: z.string(),
  phone: z.string(),
  planCode: z.enum(['TRIAL', 'BASICO', 'PRO', 'PREMIUM']),
  status: z.enum(['ONBOARDING', 'ACTIVE', 'BLOCKED']),
  onboardingDone: z.boolean(),
  createdAt: z.date(),
});

export type AccountPublic = z.infer<typeof accountPublicSchema>;

// ... imports existentes ...

// ✨ Adicione este schema
export const loginSchema = z.object({
  email: z.email('E-mail inválido.').toLowerCase().trim(),
  password: z.string().min(1, 'Senha é obrigatória.'),
});

export type LoginInput = z.infer<typeof loginSchema>;

// ✨ Adicione este schema para a resposta do login
export const loginResponseSchema = z.object({
  account: accountPublicSchema,
  token: z.string(),
});

export type LoginResponse = z.infer<typeof loginResponseSchema>;
