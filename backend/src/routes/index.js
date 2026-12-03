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
const adminRouter = require('./admin.routes');
const couponRouter = require('./coupon.routes');
const addressRouter = require('./address.routes');
const newsletterRouter = require('./newsletter.routes');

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
router.use('/admin', adminRouter);
router.use('/coupons', couponRouter);
router.use('/addresses', addressRouter);
router.use('/newsletter', newsletterRouter);

module.exports = router;