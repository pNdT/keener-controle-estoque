const { Router } = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const stockController = require('../controllers/stock.controller');

const stockRouter = Router();

stockRouter.use(authMiddleware);

stockRouter.get('/', stockController.listMovements);
stockRouter.get('/product/:productId', stockController.getProductStockLog);
stockRouter.post('/', stockController.createMovement);

module.exports = stockRouter;
