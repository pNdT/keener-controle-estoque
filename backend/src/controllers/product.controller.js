const { StockMovementType } = require('@prisma/client');
const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const {
  positiveIntIdSchema,
  createProductSchema,
  updateProductSchema,
  listProductsQuerySchema,
} = require('../validators/product.validator');

async function listProducts(req, res, next) {
  try {
    const { search, page, limit } = listProductsQuerySchema.parse(req.query);
    const skip = (page - 1) * limit;

    const where = search
      ? {
          OR: [
            { name: { contains: search } },
            { sku: { contains: search } },
          ],
        }
      : {};

    const [totalItens, dados] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy: { id: 'desc' },
        skip,
        take: limit,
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

async function getProductById(req, res, next) {
  try {
    const id = positiveIntIdSchema.parse(req.params.id);

    const product = await prisma.product.findUnique({ where: { id } });
    if (!product) {
      return next(new AppError('Produto não encontrado.', 404));
    }

    return res.status(200).json({ dados: product });
  } catch (err) {
    return next(err);
  }
}

async function createProduct(req, res, next) {
  try {
    const { name, sku, description, price, quantity } = createProductSchema.parse(req.body);

    const existingSku = await prisma.product.findUnique({
      where: { sku },
      select: { id: true },
    });
    if (existingSku) {
      return next(new AppError('Já existe um produto cadastrado com este SKU.', 409));
    }

    const createdProduct = await prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: req.user.id },
        select: { id: true },
      });
      if (!user) {
        throw new AppError('Usuário responsável não encontrado.', 401);
      }

      const product = await tx.product.create({
        data: {
          name,
          sku,
          description,
          price: price.toFixed(2),
          quantity,
        },
      });

      if (quantity > 0) {
        await tx.stock.create({
          data: {
            productId: product.id,
            userId: user.id,
            type: StockMovementType.ENTRADA,
            quantity,
          },
        });
      }

      return product;
    });

    return res.status(201).json({
      mensagem: 'Produto cadastrado com sucesso.',
      dados: createdProduct,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateProduct(req, res, next) {
  try {
    const id = positiveIntIdSchema.parse(req.params.id);
    const payload = updateProductSchema.parse(req.body);

    const updatedProduct = await prisma.$transaction(async (tx) => {
      const [user, existingProduct] = await Promise.all([
        tx.user.findUnique({ where: { id: req.user.id }, select: { id: true } }),
        tx.product.findUnique({ where: { id } }),
      ]);

      if (!user) {
        throw new AppError('Usuário responsável não encontrado.', 401);
      }
      if (!existingProduct) {
        throw new AppError('Produto não encontrado.', 404);
      }

      if (payload.sku && payload.sku !== existingProduct.sku) {
        const skuInUse = await tx.product.findUnique({
          where: { sku: payload.sku },
          select: { id: true },
        });
        if (skuInUse) {
          throw new AppError('Já existe outro produto cadastrado com este SKU.', 409);
        }
      }

      const dataToUpdate = {
        ...(payload.name !== undefined ? { name: payload.name } : {}),
        ...(payload.sku !== undefined ? { sku: payload.sku } : {}),
        ...(payload.description !== undefined ? { description: payload.description } : {}),
        ...(payload.price !== undefined ? { price: payload.price.toFixed(2) } : {}),
        ...(payload.quantity !== undefined ? { quantity: payload.quantity } : {}),
      };

      const affected = await tx.product.updateMany({
        where: { id },
        data: dataToUpdate,
      });

      if (affected.count !== 1) {
        throw new AppError('Não foi possível confirmar a atualização do produto.', 409);
      }

      return tx.product.findUnique({ where: { id } });
    });

    return res.status(200).json({
      mensagem: 'Produto atualizado com sucesso.',
      dados: updatedProduct,
    });
  } catch (err) {
    return next(err);
  }
}

async function deleteProduct(req, res, next) {
  try {
    const id = positiveIntIdSchema.parse(req.params.id);

    const existingProduct = await prisma.product.findUnique({
      where: { id },
      select: { id: true },
    });
    if (!existingProduct) {
      return next(new AppError('Produto não encontrado.', 404));
    }

    await prisma.product.delete({ where: { id } });

    return res.status(200).json({
      mensagem: 'Produto excluído com sucesso.',
    });
  } catch (err) {
    if (err?.code === 'P2003') {
      return next(
        new AppError(
          'Não é possível excluir um produto que possui histórico de movimentações de estoque.',
          409
        )
      );
    }
    return next(err);
  }
}

module.exports = {
  listProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
};
