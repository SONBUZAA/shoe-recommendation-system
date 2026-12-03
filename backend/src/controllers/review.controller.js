const ReviewService = require('../services/review.service');

const handle = (work) => async (req, res) => {
    try {
        res.json({ success: true, data: await work(req) });
    } catch (error) {
        if (!error.status) console.error('Lỗi đánh giá:', error);
        res.status(error.status || 500).json({ success: false, message: error.status ? error.message : 'Có lỗi xảy ra, vui lòng thử lại' });
    }
};

module.exports = {
    productReviews: handle((req) => ReviewService.productReviews(Number(req.params.productId), req.query)),
    pendingForProduct: handle((req) => ReviewService.pendingForProduct(req.user.id, Number(req.params.productId))),
    orderForReview: handle((req) => ReviewService.orderForReview(req.user.id, Number(req.params.orderId))),
    create: handle((req) => ReviewService.createReview(req.user.id, req.body, req.files))
};
