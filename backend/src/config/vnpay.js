const crypto = require('crypto');

// Khoá ngẫu nhiên cho chế độ giả lập, đổi mỗi lần khởi động server
const demoSecret = crypto.randomBytes(32).toString('hex');

// Có mã thật: dùng VNPAY. Chưa có mã và VNPAY_DEMO=true: dùng cổng giả lập (không trừ tiền).
module.exports = function getVnpayConfig() {
    const { VNP_TMNCODE, VNP_HASHSECRET, VNP_URL, VNP_RETURNURL, VNPAY_DEMO, NODE_ENV, PORT } = process.env;

    if (VNP_TMNCODE && VNP_HASHSECRET && VNP_URL && VNP_RETURNURL) {
        return { demo: false, tmnCode: VNP_TMNCODE, secretKey: VNP_HASHSECRET, url: VNP_URL, returnUrl: VNP_RETURNURL };
    }
    if (VNPAY_DEMO === 'true' && NODE_ENV !== 'production') {
        const base = `http://localhost:${PORT || 5001}/api/orders`;
        return { demo: true, tmnCode: 'DEMO', secretKey: demoSecret, url: `${base}/vnpay-demo`, returnUrl: `${base}/vnpay-return` };
    }
    return null;
};
