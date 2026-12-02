const express = require('express');
const router = express.Router();
const upload = require('../utils/multer');

const controller = require('../controllers/product.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const adminMiddleware = require('../middlewares/admin.middleware');

router.get('/variants', controller.getHomeProducts);
router.get('/brands', controller.getBrands);
router.get('/detail/:slug', controller.getProductBySlug);

router.get('/', controller.getAllProducts);
router.get('/:id', controller.getProductById);
router.post('/', authMiddleware, adminMiddleware, upload.single('image'), controller.createProduct);
router.put('/:id', authMiddleware, adminMiddleware, upload.single('image'), controller.updateProduct);
router.delete('/:id', authMiddleware, adminMiddleware, controller.deleteProduct);

module.exports = router;