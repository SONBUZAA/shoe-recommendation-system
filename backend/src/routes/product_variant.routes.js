const express = require('express');
const router = express.Router();

const controller = require('../controllers/product_variant.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const adminMiddleware = require('../middlewares/admin.middleware');

router.get('/', controller.getAllVariants);          // ?product_id=
router.get('/:id', controller.getVariantById);
router.post('/', authMiddleware, adminMiddleware, controller.createVariant);
router.put('/:id', authMiddleware, adminMiddleware, controller.updateVariant);
router.delete('/:id', authMiddleware, adminMiddleware, controller.deleteVariant);

module.exports = router;
