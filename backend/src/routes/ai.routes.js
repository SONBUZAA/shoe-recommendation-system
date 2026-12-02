const express = require('express');
const router = express.Router();
const controller = require('../controllers/ai.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const adminMiddleware = require('../middlewares/admin.middleware');

// Model chạy trên máy này nên chỉ nhận vài yêu cầu cùng lúc
let running = 0;
const limit = (req, res, next) => {
    if (running >= 3) return res.status(429).json({ success: false, message: 'AI đang bận, bạn thử lại sau ít giây' });
    running += 1;
    res.once('close', () => { running -= 1; });
    next();
};

router.get('/search', limit, controller.search);
router.post('/chat', limit, controller.chat);
router.post('/describe', authMiddleware, adminMiddleware, limit, controller.describe);
router.get('/sales-report', authMiddleware, adminMiddleware, limit, controller.salesReport);

module.exports = router;
