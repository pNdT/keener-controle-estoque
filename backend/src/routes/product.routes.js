const { Router } = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const productController = require('../controllers/product.controller');

const productRouter = Router();

productRouter.use(authMiddleware);

productRouter.get('/', productController.listProducts);
productRouter.get('/:id', productController.getProductById);
productRouter.post('/', productController.createProduct);
productRouter.put('/:id', productController.updateProduct);
productRouter.patch('/:id', productController.updateProduct);
productRouter.delete('/:id', productController.deleteProduct);

module.exports = productRouter;
