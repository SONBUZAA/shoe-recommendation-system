// Phí giao hàng (đơn vị: nghìn đồng, như giá sản phẩm). Đơn từ ngưỡng miễn phí trở lên không mất phí
const FREE_SHIPPING_FROM = 2000; // 2.000.000đ
const SHIPPING_FEE = 30;         // 30.000đ

// goodsTotal: tiền hàng sau khuyến mãi, trước khi trừ mã giảm giá
const shippingFee = (goodsTotal) => (goodsTotal >= FREE_SHIPPING_FROM || goodsTotal <= 0 ? 0 : SHIPPING_FEE);

module.exports = { FREE_SHIPPING_FROM, SHIPPING_FEE, shippingFee };
