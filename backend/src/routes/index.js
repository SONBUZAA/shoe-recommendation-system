const express = require('express');
const router = express.Router();

const roleRoutes = require('./role.routes');
const userRoutes = require('./user.routes');
const productRoutes = require('./product.routes');
const variant = require('./product_variant.routes');
const authRoutes = require('./auth.routes');
const cartRouter = require('./cart.routes');
const orderRouter = require('./order.routes');
const behaviorRouter = require("./behavior.routes");
const promotionRouter = require('./promotion.routes');
const aiRouter = require('./ai.routes');
const reviewRouter = require('./review.routes');

router.use('/roles', roleRoutes);
router.use('/users', userRoutes);
router.use('/products', productRoutes);
router.use('/product-variants', variant);
router.use('/auth', authRoutes);
router.use('/cart', cartRouter);
router.use('/orders', orderRouter);
router.use('/behavior', behaviorRouter);
router.use('/promotions', promotionRouter);
router.use('/ai', aiRouter);
router.use('/reviews', reviewRouter);

module.exports = router;