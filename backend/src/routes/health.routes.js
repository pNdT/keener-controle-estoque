const { Router } = require('express');
const prisma = require('../config/prisma');

const healthRouter = Router();

healthRouter.get('/', async (_req, res, next) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.status(200).json({
      status: 'ok',
      servico: 'keener-inventory-api',
      banco: 'conectado',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = healthRouter;
