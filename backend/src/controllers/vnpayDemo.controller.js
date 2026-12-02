const crypto = require('crypto');
const qs = require('qs');
const getVnpayConfig = require('../config/vnpay');

// Cùng cách sắp xếp và mã hoá với order.service
const encode = (params) => Object.keys(params).sort()
    .map((key) => `${key}=${encodeURIComponent(params[key]).replace(/%20/g, '+')}`)
    .join('&');
const sign = (query, secret) => crypto.createHmac('sha512', secret).update(Buffer.from(query, 'utf-8')).digest('hex');

// Trang giả lập cổng thanh toán, chỉ hoạt động ở chế độ demo
module.exports = function vnpayDemo(req, res) {
    const config = getVnpayConfig();
    if (!config?.demo) return res.status(404).send('Not found');

    const { vnp_SecureHash: hash, ...params } = qs.parse(req.originalUrl.split('?')[1] || '');
    if (!hash || sign(encode(params), config.secretKey) !== hash) {
        return res.status(400).send('Chữ ký không hợp lệ');
    }

    const link = (code) => {
        const query = encode({ vnp_TxnRef: params.vnp_TxnRef, vnp_Amount: params.vnp_Amount, vnp_ResponseCode: code });
        return `${config.returnUrl}?${query}&amp;vnp_SecureHash=${sign(query, config.secretKey)}`;
    };
    const amount = (Number(params.vnp_Amount) / 100).toLocaleString('vi-VN');
    const orderId = Number(params.vnp_TxnRef);

    res.send(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cổng thanh toán giả lập</title>
<body style="font-family:system-ui;max-width:420px;margin:60px auto;padding:0 16px;text-align:center">
<p style="background:#fdf3ee;color:#99371e;padding:12px;border-radius:8px;font-weight:700">CHẾ ĐỘ GIẢ LẬP: không phải VNPAY thật, không trừ tiền</p>
<h2>Đơn hàng #${orderId}</h2>
<p style="font-size:28px;font-weight:700">${amount} ₫</p>
<p><a href="${link('00')}" style="display:block;background:#1a5642;color:#fff;padding:14px;border-radius:8px;text-decoration:none">Giả lập thanh toán thành công</a></p>
<p><a href="${link('24')}" style="display:block;border:1px solid #ccc;color:#333;padding:14px;border-radius:8px;text-decoration:none">Huỷ giao dịch</a></p>
</body></html>`);
};
