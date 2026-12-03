const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/auth.middleware');
const adminMiddleware = require('../middlewares/admin.middleware');
const Stats = require('../services/adminStats.service');
const { Review, Coupon, AuditLog } = require('../models');

router.use(authMiddleware, adminMiddleware);

const wrap = (fn) => async (req, res) => {
    try { await fn(req, res); }
    catch (e) { console.error('admin:', e); res.status(500).json({ success: false, message: 'Lỗi máy chủ' }); }
};
const csv = (res, name, body) => {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${name}-${new Date().toISOString().slice(0, 10)}.csv"`);
    res.send(body);
};

router.get('/overview', wrap(async (req, res) => res.json({ success: true, data: await Stats.overview(req.query.days) })));
router.get('/reviews', wrap(async (req, res) => res.json({ success: true, data: await Stats.listReviews(req.query) })));
router.delete('/reviews/:id', wrap(async (req, res) => {
    const n = await Review.destroy({ where: { id: req.params.id } });
    if (!n) return res.status(404).json({ success: false, message: 'Không tìm thấy đánh giá' });
    res.json({ success: true, message: 'Đã xoá đánh giá' });
}));
// --- Mã giảm giá ---
const couponBody = (b) => {
    const code = String(b.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9_-]{3,30}$/.test(code)) throw Object.assign(new Error('Mã gồm 3-30 ký tự chữ, số, - hoặc _'), { status: 400 });
    const type = b.type === 'fixed' ? 'fixed' : 'percent';
    const value = Number(b.value);
    if (!(value > 0) || (type === 'percent' && value > 100)) throw Object.assign(new Error(type === 'percent' ? 'Phần trăm giảm từ 1 đến 100' : 'Số tiền giảm phải lớn hơn 0'), { status: 400 });
    const num = (v) => (v === '' || v == null ? null : Number(v));
    const date = (v) => (v ? new Date(v) : null);
    return {
        code, type, value, description: b.description || null,
        min_order: num(b.min_order) || 0, max_discount: type === 'percent' ? num(b.max_discount) : null,
        usage_limit: num(b.usage_limit), starts_at: date(b.starts_at), expires_at: date(b.expires_at),
        is_active: b.is_active !== false
    };
};
const couponErr = (res, e) => res.status(e.status || (e.name === 'SequelizeUniqueConstraintError' ? 409 : 500)).json({
    success: false, message: e.name === 'SequelizeUniqueConstraintError' ? 'Mã này đã tồn tại' : (e.status ? e.message : 'Lỗi máy chủ')
});
router.get('/coupons', wrap(async (req, res) => res.json({ success: true, data: await Coupon.findAll({ order: [['created_at', 'DESC']] }) })));
router.post('/coupons', async (req, res) => { try { res.status(201).json({ success: true, data: await Coupon.create(couponBody(req.body)) }); } catch (e) { couponErr(res, e); } });
router.put('/coupons/:id', async (req, res) => {
    try {
        const c = await Coupon.findByPk(req.params.id);
        if (!c) return res.status(404).json({ success: false, message: 'Không tìm thấy mã' });
        res.json({ success: true, data: await c.update(couponBody(req.body)) });
    } catch (e) { couponErr(res, e); }
});
router.delete('/coupons/:id', wrap(async (req, res) => {
    const n = await Coupon.destroy({ where: { id: req.params.id } });
    res.status(n ? 200 : 404).json({ success: !!n, message: n ? 'Đã xoá mã' : 'Không tìm thấy mã' });
}));

// --- Nhật ký thao tác của admin ---
router.get('/audit-logs', wrap(async (req, res) => {
    const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const { rows, count } = await AuditLog.findAndCountAll({ order: [['id', 'DESC']], limit, offset: (page - 1) * limit });
    res.json({ success: true, data: rows, total: count, page, pages: Math.max(Math.ceil(count / limit), 1) });
}));

router.get('/export/orders.csv', wrap(async (req, res) => csv(res, 'don-hang', await Stats.ordersCsv(req.query))));
router.get('/export/subscribers.csv', wrap(async (req, res) => csv(res, 'dang-ky-nhan-tin', await Stats.subscribersCsv())));
router.get('/export/products.csv', wrap(async (req, res) => csv(res, 'san-pham', await Stats.productsCsv())));

module.exports = router;
