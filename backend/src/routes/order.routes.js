const express = require('express');
const router = express.Router();
const orderController = require('../controllers/order.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const adminMiddleware = require('../middlewares/admin.middleware');

// 1. ROUTE NÀY PHẢI ĐỂ TRƯỚC MIDDLEWARE (PUBLIC)
// Đây là nơi VNPAY gọi về, không cần check login
router.get('/vnpay-return', orderController.vnpayReturn);
// Tra cứu vận đơn công khai: chỉ trả trạng thái và mốc thời gian, không có thông tin cá nhân
router.get('/track/:code', async (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!/^LTD\d{8,12}$/.test(code)) return res.status(400).json({ success: false, message: 'Mã vận đơn gồm LTD và 8 chữ số, ví dụ LTD00007123' });
    const { Order } = require('../models');
    const o = await Order.findOne({ where: { tracking_code: code }, attributes: ['tracking_code', 'status', 'payment_method', 'createdAt', 'shipped_at', 'delivered_at'] });
    if (!o) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn với mã này' });
    res.json({ success: true, data: o });
});
router.get('/vnpay-demo', require('../controllers/vnpayDemo.controller'));

// 2. SAU ĐÓ MỚI ÁP DỤNG authMiddleware cho các route còn lại
router.use(authMiddleware);

// --- ROUTES DÀNH CHO ADMIN (Cần login) ---
router.get('/dashboard/stats', adminMiddleware, orderController.getAdminDashboardStats);
router.get('/', adminMiddleware, orderController.getAllOrders);
router.put('/status/:id', adminMiddleware, orderController.updateOrderStatus);

// --- ROUTES DÀNH CHO USER (Cần login) ---
router.post('/checkout-cod', orderController.checkoutCOD);
// Không cần ghi authMiddleware ở đây nữa vì đã dùng router.use ở trên rồi
router.post('/checkout-vnpay', orderController.checkoutVNPAY); 
router.get('/my-orders', orderController.getMyOrders);
router.post('/:id/pay', orderController.payAgain);
router.post('/:id/confirm-received', orderController.confirmReceived);
router.post('/:id/cancel', orderController.cancelMine);
// Giả lập vận chuyển (chỉ khi không chạy production)
router.post('/:id/simulate-shipping', orderController.simulateShipping);

module.exports = router;