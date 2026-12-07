const { z } = require('zod');
const { isSafeText, UNSAFE_TEXT_MESSAGE } = require('./sanitize');

const positiveIntIdSchema = z.coerce
  .number({ invalid_type_error: 'ID deve ser um número inteiro.' })
  .int('ID deve ser um número inteiro.')
  .positive('ID deve ser maior que zero.');

const createProductSchema = z.object({
  name: z
    .string({ required_error: 'Nome do produto é obrigatório.' })
    .trim()
    .min(2, 'Nome do produto deve ter no mínimo 2 caracteres.')
    .max(150, 'Nome do produto deve ter no máximo 150 caracteres.')
    .refine(isSafeText, UNSAFE_TEXT_MESSAGE),
  sku: z
    .string({ required_error: 'SKU é obrigatório.' })
    .trim()
    .min(2, 'SKU deve ter no mínimo 2 caracteres.')
    .max(64, 'SKU deve ter no máximo 64 caracteres.')
    .refine(isSafeText, UNSAFE_TEXT_MESSAGE),
  description: z
    .string()
    .trim()
    .max(5000, 'Descrição muito longa.')
    .refine(isSafeText, UNSAFE_TEXT_MESSAGE)
    .nullable()
    .optional()
    .transform((val) => (val === '' ? null : val ?? null)),
  price: z.coerce
    .number({ invalid_type_error: 'Preço deve ser um número válido.' })
    .positive('O preço deve ser maior que zero.')
    .refine((val) => Number(val.toFixed(2)) > 0, 'O preço deve ser maior que zero.'),
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantidade deve ser um número inteiro.' })
    .int('Quantidade deve ser um número inteiro.')
    .min(0, 'A quantidade não pode ser negativa.')
    .default(0),
});

const updateProductSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Nome do produto deve ter no mínimo 2 caracteres.')
      .max(150, 'Nome do produto deve ter no máximo 150 caracteres.')
      .refine(isSafeText, UNSAFE_TEXT_MESSAGE)
      .optional(),
    sku: z
      .string()
      .trim()
      .min(2, 'SKU deve ter no mínimo 2 caracteres.')
      .max(64, 'SKU deve ter no máximo 64 caracteres.')
      .refine(isSafeText, UNSAFE_TEXT_MESSAGE)
      .optional(),
    description: z
      .string()
      .trim()
      .max(5000, 'Descrição muito longa.')
      .refine(isSafeText, UNSAFE_TEXT_MESSAGE)
      .nullable()
      .optional()
      .transform((val) => (val === '' ? null : val)),
    price: z.coerce
      .number({ invalid_type_error: 'Preço deve ser um número válido.' })
      .positive('O preço deve ser maior que zero.')
      .optional(),
    quantity: z.coerce
      .number({ invalid_type_error: 'Quantidade deve ser um número inteiro.' })
      .int('Quantidade deve ser um número inteiro.')
      .min(0, 'A quantidade não pode ser negativa.')
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualizar.',
  });

const listProductsQuerySchema = z.object({
  search: z.string().trim().max(120).optional().default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});

module.exports = {
  positiveIntIdSchema,
  createProductSchema,
  updateProductSchema,
  listProductsQuerySchema,
};
