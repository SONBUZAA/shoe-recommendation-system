const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/auth.middleware');
const Coupons = require('../services/coupon.service');
const { Coupon } = require('../models');
const { Op } = require('sequelize');

// Khách xem trước mức giảm cho giỏ hàng hiện tại (đơn thật vẫn kiểm tra lại lúc đặt)
router.post('/validate', authMiddleware, async (req, res) => {
    try {
        const subtotal = await Coupons.cartSubtotal(req.user.id);
        const { coupon, discount } = await Coupons.check(req.body.code, req.user.id, subtotal);
        res.json({ success: true, data: { code: coupon.code, description: coupon.description, discount, subtotal, total: subtotal - discount } });
    } catch (e) {
        res.status(e.status || 500).json({ success: false, message: e.status ? e.message : 'Lỗi máy chủ' });
    }
});

// Mã đang áp dụng, hiện gợi ý ở trang thanh toán
router.get('/available', authMiddleware, async (req, res) => {
    const now = new Date();
    const rows = await Coupon.findAll({
        where: {
            is_active: true,
            [Op.and]: [
                { [Op.or]: [{ starts_at: null }, { starts_at: { [Op.lte]: now } }] },
                { [Op.or]: [{ expires_at: null }, { expires_at: { [Op.gte]: now } }] }
            ]
        },
        order: [['created_at', 'DESC']]
    });
    const data = rows.filter((c) => c.usage_limit == null || c.used_count < c.usage_limit)
        .map(({ code, description, type, value, min_order, max_discount, expires_at }) => ({ code, description, type, value, min_order, max_discount, expires_at }));
    res.json({ success: true, data });
});

module.exports = router;
