const AppError = require('../utils/AppError');

function notFound(req, _res, next) {
  next(new AppError(`Rota não encontrada: ${req.method} ${req.originalUrl}`, 404));
}

module.exports = notFound;
