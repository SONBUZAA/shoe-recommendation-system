const express = require('express');
const router = express.Router();
const AuthController = require('../controllers/auth.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const upload = require('../utils/multer');
const { rateLimit } = require('../middlewares/security');

// Chống dò mật khẩu và spam: đăng nhập tính theo cả IP lẫn email để một người không khoá nhầm người khác
const byIp = (n, windowMs, message) => rateLimit({ windowMs, max: n, message });
const loginPerIp = byIp(30, 15 * 60_000, 'Quá nhiều lần đăng nhập từ địa chỉ này, vui lòng thử lại sau 15 phút');
const loginPerEmail = rateLimit({ windowMs: 15 * 60_000, max: 8, key: (req) => 'login:' + String(req.body?.email || '').toLowerCase(), message: 'Sai quá nhiều lần, tài khoản này tạm khoá thử đăng nhập 15 phút' });

router.post('/login', loginPerIp, loginPerEmail, AuthController.login);
router.post('/logout', AuthController.logout);
router.post('/register', byIp(10, 60 * 60_000), AuthController.register);
router.post('/forgot-password', byIp(8, 15 * 60_000), AuthController.forgotPassword);
router.post('/reset-password', byIp(15, 15 * 60_000), AuthController.resetPassword);
router.put('/profile', authMiddleware, upload.single('image'), AuthController.updateProfile);

module.exports = router;
