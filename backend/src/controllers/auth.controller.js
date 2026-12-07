const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const prisma = require('../config/prisma');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { registerSchema, loginSchema } = require('../validators/auth.validator');

const SALT_ROUNDS = 12;

function signToken(user) {
  return jwt.sign(
    { email: user.email, name: user.name },
    env.jwtSecret,
    { subject: String(user.id), expiresIn: env.jwtExpiresIn }
  );
}

function logRegistrationAudit({ email, status, req, reason }) {
  console.info(
    JSON.stringify({
      evento: 'AUDITORIA_CADASTRO_USUARIO',
      timestampUtc: new Date().toISOString(),
      email,
      status,
      ip: req.ip || null,
      userAgent: req.get('user-agent') || null,
      ...(reason ? { motivo: reason } : {}),
    })
  );
}

async function register(req, res, next) {
  try {
    const { name, email, password } = registerSchema.parse(req.body);

    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      logRegistrationAudit({
        email,
        status: 'BLOQUEADO_EMAIL_DUPLICADO',
        req,
        reason: 'Tentativa de cadastro com e-mail já existente.',
      });
      return next(new AppError('Este e-mail já está cadastrado.', 409));
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    const user = await prisma.user.create({
      data: { name, email, passwordHash },
      select: { id: true, name: true, email: true, createdAt: true },
    });

    logRegistrationAudit({
      email: user.email,
      status: 'SUCESSO',
      req,
    });

    const token = signToken(user);

    return res.status(201).json({
      mensagem: 'Usuário cadastrado com sucesso.',
      token,
      usuario: user,
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      logRegistrationAudit({
        email: String(req.body?.email || '').trim().toLowerCase(),
        status: 'BLOQUEADO_EMAIL_DUPLICADO',
        req,
        reason: 'Conflito de unicidade no banco (P2002).',
      });
      return next(new AppError('Este e-mail já está cadastrado.', 409));
    }
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user) {
      return next(new AppError('E-mail ou senha inválidos.', 401));
    }

    const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
    if (!isPasswordValid) {
      return next(new AppError('E-mail ou senha inválidos.', 401));
    }

    const token = signToken(user);

    return res.status(200).json({
      mensagem: 'Login realizado com sucesso.',
      token,
      usuario: {
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function me(req, res) {
  return res.status(200).json({
    usuario: req.user,
  });
}

async function logout(_req, res) {
  return res.status(200).json({
    mensagem: 'Logout realizado com sucesso.',
  });
}

module.exports = { register, login, me, logout };
