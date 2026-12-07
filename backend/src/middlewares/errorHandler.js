const { Prisma } = require('@prisma/client');
const { ZodError } = require('zod');
const env = require('../config/env');
const AppError = require('../utils/AppError');

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      erro: err.message,
      ...(err.details ? { detalhes: err.details } : {}),
    });
  }

  if (err instanceof ZodError) {
    return res.status(400).json({
      erro: 'Dados de entrada inválidos.',
      detalhes: err.issues.map((issue) => ({
        campo: issue.path.join('.'),
        mensagem: issue.message,
      })),
    });
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      return res.status(409).json({
        erro: 'Registro duplicado: um valor único informado já está em uso.',
      });
    }
    if (err.code === 'P2025') {
      return res.status(404).json({
        erro: 'Registro não encontrado.',
      });
    }
    if (err.code === 'P2003') {
      return res.status(409).json({
        erro: 'Operação bloqueada por restrição de integridade referencial.',
      });
    }
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      erro: 'JSON inválido no corpo da requisição.',
    });
  }

  if (env.nodeEnv !== 'production') {
    console.error('[Erro Interno]:', err);
  }

  return res.status(500).json({
    erro: 'Erro interno do servidor.',
  });
}

module.exports = errorHandler;
