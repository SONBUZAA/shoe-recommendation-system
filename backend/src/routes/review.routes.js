const express = require('express');
const router = express.Router();
const ReviewController = require('../controllers/review.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const upload = require('../utils/multer');

// Ảnh đánh giá: tối đa 5 ảnh, lỗi định dạng/kích thước trả về thông báo dễ hiểu
const reviewImages = (req, res, next) => upload.array('images', 5)(req, res, (err) => {
    if (!err) return next();
    const message = err.code === 'LIMIT_FILE_SIZE' ? 'Mỗi ảnh tối đa 5MB'
        : err.code === 'LIMIT_UNEXPECTED_FILE' ? 'Tối đa 5 ảnh'
        : 'Chỉ nhận ảnh JPG hoặc PNG';
    res.status(400).json({ success: false, message });
});

router.get('/product/:productId', ReviewController.productReviews);
router.get('/product/:productId/pending', authMiddleware, ReviewController.pendingForProduct);
router.get('/order/:orderId', authMiddleware, ReviewController.orderForReview);
router.post('/', authMiddleware, reviewImages, ReviewController.create);

module.exports = router;
