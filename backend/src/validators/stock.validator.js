const { z } = require('zod');

const createStockMovementSchema = z.object({
  productId: z.coerce
    .number({ invalid_type_error: 'ID do produto inválido.' })
    .int('ID do produto deve ser inteiro.')
    .positive('ID do produto deve ser maior que zero.'),
  type: z.enum(['ENTRADA', 'SAIDA'], {
    errorMap: () => ({ message: 'Tipo de movimentação deve ser ENTRADA ou SAIDA.' }),
  }),
  quantity: z.coerce
    .number({ invalid_type_error: 'Quantidade deve ser um número inteiro.' })
    .int('Quantidade deve ser um número inteiro.')
    .positive('A quantidade movimentada deve ser maior que zero.'),
});

const listStockQuerySchema = z.object({
  productId: z.coerce.number().int().positive().optional(),
  userId: z.coerce.number().int().positive().optional(),
  type: z.enum(['ENTRADA', 'SAIDA']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

module.exports = {
  createStockMovementSchema,
  listStockQuerySchema,
};
