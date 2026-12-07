const rateLimit = require('express-rate-limit');

function createLimiter({ windowMs, max, message, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skipSuccessfulRequests,
    handler: (_req, res) => {
      res.status(429).json({
        erro: message,
      });
    },
  });
}

// Limite geral da API contra abuso/DoS
const apiLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 300,
  message: 'Muitas requisições deste IP. Aguarde alguns minutos e tente novamente.',
});

// Proteção contra força bruta no login (não contabiliza logins bem-sucedidos)
const loginLimiter = createLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  skipSuccessfulRequests: true,
  message: 'Muitas tentativas de login falhas. Aguarde 15 minutos e tente novamente.',
});

// Proteção anti-spam no cadastro de novas contas
const registerLimiter = createLimiter({
  windowMs: 60 * 60 * 1000,
  max: 10,
  message: 'Limite de cadastros atingido para este IP. Tente novamente mais tarde.',
});

module.exports = {
  apiLimiter,
  loginLimiter,
  registerLimiter,
};
