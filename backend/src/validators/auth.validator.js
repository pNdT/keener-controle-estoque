const { z } = require('zod');
const { isSafeText, UNSAFE_TEXT_MESSAGE } = require('./sanitize');

const registerSchema = z.object({
  name: z
    .string({ required_error: 'Nome é obrigatório.' })
    .trim()
    .min(2, 'Nome deve ter no mínimo 2 caracteres.')
    .max(120, 'Nome deve ter no máximo 120 caracteres.')
    .refine(isSafeText, UNSAFE_TEXT_MESSAGE),
  email: z
    .string({ required_error: 'E-mail é obrigatório.' })
    .trim()
    .toLowerCase()
    .email('Informe um e-mail válido.')
    .max(255, 'E-mail deve ter no máximo 255 caracteres.'),
  password: z
    .string({ required_error: 'Senha é obrigatória.' })
    .min(6, 'A senha deve ter no mínimo 6 caracteres.')
    .max(128, 'A senha deve ter no máximo 128 caracteres.'),
  // Campo honeypot anti-spam: bots que preenchem todos os campos são bloqueados
  website: z
    .string()
    .max(0, 'Requisição inválida.')
    .optional(),
});

const loginSchema = z.object({
  email: z
    .string({ required_error: 'E-mail é obrigatório.' })
    .trim()
    .toLowerCase()
    .email('Informe um e-mail válido.'),
  password: z
    .string({ required_error: 'Senha é obrigatória.' })
    .min(1, 'Senha é obrigatória.'),
});

module.exports = { registerSchema, loginSchema };
