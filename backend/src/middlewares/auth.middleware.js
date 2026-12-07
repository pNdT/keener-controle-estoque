const jwt = require('jsonwebtoken');
const env = require('../config/env');
const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');

async function authMiddleware(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Token de autenticação não fornecido.', 401));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError('Token de autenticação inválido.', 401));
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch (_err) {
      return next(new AppError('Token inválido ou expirado. Faça login novamente.', 401));
    }

    const userId = Number(payload.sub);
    if (!Number.isInteger(userId) || userId <= 0) {
      return next(new AppError('Token com identificador de usuário inválido.', 401));
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, createdAt: true },
    });

    if (!user) {
      return next(new AppError('Usuário autenticado não encontrado.', 401));
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = authMiddleware;
