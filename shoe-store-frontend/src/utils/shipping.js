// Phải khớp backend/src/config/shipping.js (đơn vị: nghìn đồng). Backend luôn tính lại khi đặt hàng
export const FREE_SHIPPING_FROM = 2000; // 2.000.000đ
export const SHIPPING_FEE = 30;         // 30.000đ

export const shippingFee = (goodsTotal) => (goodsTotal >= FREE_SHIPPING_FROM || goodsTotal <= 0 ? 0 : SHIPPING_FEE);
