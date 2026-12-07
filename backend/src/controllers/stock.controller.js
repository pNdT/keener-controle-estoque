const { StockMovementType } = require('@prisma/client');
const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const { positiveIntIdSchema } = require('../validators/product.validator');
const {
  createStockMovementSchema,
  listStockQuerySchema,
} = require('../validators/stock.validator');

async function createMovement(req, res, next) {
  try {
    const { productId, type, quantity } = createStockMovementSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const [user, product] = await Promise.all([
        tx.user.findUnique({
          where: { id: req.user.id },
          select: { id: true, name: true, email: true },
        }),
        tx.product.findUnique({
          where: { id: productId },
          select: { id: true, name: true, sku: true, quantity: true },
        }),
      ]);

      if (!user) {
        throw new AppError('Usuário responsável não encontrado.', 401);
      }
      if (!product) {
        throw new AppError('Produto não encontrado.', 404);
      }

      if (type === StockMovementType.SAIDA) {
        const updated = await tx.product.updateMany({
          where: {
            id: productId,
            quantity: { gte: quantity },
          },
          data: {
            quantity: { decrement: quantity },
          },
        });

        if (updated.count !== 1) {
          throw new AppError(
            `Saldo insuficiente em estoque. Disponível: ${product.quantity}, solicitado: ${quantity}.`,
            422
          );
        }
      } else {
        const updated = await tx.product.updateMany({
          where: { id: productId },
          data: {
            quantity: { increment: quantity },
          },
        });

        if (updated.count !== 1) {
          throw new AppError('Não foi possível atualizar o saldo do produto.', 409);
        }
      }

      const [movement, updatedProduct] = await Promise.all([
        tx.stock.create({
          data: {
            productId,
            userId: user.id,
            type,
            quantity,
          },
          include: {
            product: { select: { id: true, name: true, sku: true } },
            user: { select: { id: true, name: true, email: true } },
          },
        }),
        tx.product.findUnique({ where: { id: productId } }),
      ]);

      return { movement, updatedProduct };
    });

    return res.status(201).json({
      mensagem: 'Movimentação de estoque registrada com sucesso.',
      movimentacao: result.movement,
      produto: result.updatedProduct,
    });
  } catch (err) {
    return next(err);
  }
}

async function listMovements(req, res, next) {
  try {
    const { productId, userId, type, page, limit } = listStockQuerySchema.parse(req.query);
    const skip = (page - 1) * limit;

    const where = {
      ...(productId ? { productId } : {}),
      ...(userId ? { userId } : {}),
      ...(type ? { type } : {}),
    };

    const [totalItens, dados] = await Promise.all([
      prisma.stock.count({ where }),
      prisma.stock.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
        include: {
          product: { select: { id: true, name: true, sku: true } },
          user: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    return res.status(200).json({
      dados,
      paginacao: {
        paginaAtual: page,
        limite: limit,
        totalItens,
        totalPaginas: Math.max(1, Math.ceil(totalItens / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getProductStockLog(req, res, next) {
  try {
    const productId = positiveIntIdSchema.parse(req.params.productId);
    const { page, limit } = listStockQuerySchema.parse(req.query);
    const skip = (page - 1) * limit;

    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: { id: true, name: true, sku: true, quantity: true },
    });

    if (!product) {
      return next(new AppError('Produto não encontrado.', 404));
    }

    const where = { productId };

    const [totalItens, dados] = await Promise.all([
      prisma.stock.count({ where }),
      prisma.stock.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit,
        include: {
          user: { select: { id: true, name: true, email: true } },
        },
      }),
    ]);

    return res.status(200).json({
      produto: product,
      dados,
      paginacao: {
        paginaAtual: page,
        limite: limit,
        totalItens,
        totalPaginas: Math.max(1, Math.ceil(totalItens / limit)),
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createMovement,
  listMovements,
  getProductStockLog,
};
