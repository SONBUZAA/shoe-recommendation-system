const express = require('express');
const router = express.Router();
const { Subscriber } = require('../models');

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const hits = new Map(); // ip -> [thời điểm các lần gửi gần đây], chặn gửi dồn dập
const limited = (ip) => {
    const now = Date.now();
    const recent = (hits.get(ip) || []).filter((t) => now - t < 60_000);
    recent.push(now);
    hits.set(ip, recent);
    if (hits.size > 5000) hits.clear();
    return recent.length > 5;
};

router.post('/', async (req, res) => {
    try {
        if (limited(req.ip)) return res.status(429).json({ success: false, message: 'Bạn thao tác quá nhanh, thử lại sau ít phút' });
        const email = String(req.body.email || '').trim().toLowerCase();
        if (!EMAIL.test(email) || email.length > 190) return res.status(400).json({ success: false, message: 'Email không hợp lệ' });
        const [, created] = await Subscriber.findOrCreate({ where: { email }, defaults: { email } });
        // Đã đăng ký rồi vẫn trả thành công để không lộ ai đã đăng ký
        res.status(created ? 201 : 200).json({ success: true, message: 'Cảm ơn bạn! Mình sẽ gửi tin mới và ưu đãi qua email này.' });
    } catch (e) {
        console.error('newsletter:', e);
        res.status(500).json({ success: false, message: 'Lỗi máy chủ, thử lại sau' });
    }
});

module.exports = router;
