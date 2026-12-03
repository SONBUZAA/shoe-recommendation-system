const express = require('express');
const router = express.Router();
const authMiddleware = require('../middlewares/auth.middleware');
const { Address, sequelize } = require('../models');

router.use(authMiddleware);

const MAX = 10;
const clean = (b) => {
    const customer_name = String(b.customer_name || '').trim();
    const phone_number = String(b.phone_number || '').replace(/[\s.-]/g, '');
    const address = String(b.address || '').trim();
    if (!customer_name || customer_name.length > 100) throw Object.assign(new Error('Vui lòng nhập họ tên người nhận'), { status: 400 });
    if (!/^(0|\+84)\d{9,10}$/.test(phone_number)) throw Object.assign(new Error('Số điện thoại không hợp lệ (VD: 0912345678)'), { status: 400 });
    if (address.length < 8 || address.length > 300) throw Object.assign(new Error('Địa chỉ cần từ 8 đến 300 ký tự'), { status: 400 });
    return { customer_name, phone_number, address };
};
const fail = (res, e) => res.status(e.status || 500).json({ success: false, message: e.status ? e.message : 'Lỗi máy chủ' });

router.get('/', async (req, res) => {
    const rows = await Address.findAll({ where: { user_id: req.user.id }, order: [['is_default', 'DESC'], ['updated_at', 'DESC']] });
    res.json({ success: true, data: rows });
});

router.post('/', async (req, res) => {
    try {
        const data = clean(req.body);
        const row = await sequelize.transaction(async (t) => {
            const count = await Address.count({ where: { user_id: req.user.id }, transaction: t });
            if (count >= MAX) throw Object.assign(new Error(`Tối đa ${MAX} địa chỉ`), { status: 400 });
            // Địa chỉ đầu tiên tự là mặc định
            const makeDefault = count === 0 || req.body.is_default === true;
            if (makeDefault) await Address.update({ is_default: false }, { where: { user_id: req.user.id }, transaction: t });
            return Address.create({ ...data, user_id: req.user.id, is_default: makeDefault }, { transaction: t });
        });
        res.status(201).json({ success: true, data: row });
    } catch (e) { fail(res, e); }
});

router.put('/:id', async (req, res) => {
    try {
        const data = clean(req.body);
        const row = await sequelize.transaction(async (t) => {
            const found = await Address.findOne({ where: { id: req.params.id, user_id: req.user.id }, transaction: t });
            if (!found) throw Object.assign(new Error('Không tìm thấy địa chỉ'), { status: 404 });
            if (req.body.is_default === true) await Address.update({ is_default: false }, { where: { user_id: req.user.id }, transaction: t });
            return found.update({ ...data, ...(req.body.is_default === true && { is_default: true }) }, { transaction: t });
        });
        res.json({ success: true, data: row });
    } catch (e) { fail(res, e); }
});

router.delete('/:id', async (req, res) => {
    try {
        await sequelize.transaction(async (t) => {
            const found = await Address.findOne({ where: { id: req.params.id, user_id: req.user.id }, transaction: t });
            if (!found) throw Object.assign(new Error('Không tìm thấy địa chỉ'), { status: 404 });
            await found.destroy({ transaction: t });
            // Xoá địa chỉ mặc định thì chuyển mặc định sang địa chỉ mới nhất còn lại
            if (found.is_default) {
                const next = await Address.findOne({ where: { user_id: req.user.id }, order: [['updated_at', 'DESC']], transaction: t });
                if (next) await next.update({ is_default: true }, { transaction: t });
            }
        });
        res.json({ success: true, message: 'Đã xoá địa chỉ' });
    } catch (e) { fail(res, e); }
});

module.exports = router;
