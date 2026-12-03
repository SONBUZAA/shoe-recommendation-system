const { Op } = require('sequelize');
const { Coupon, Order, Cart, CartItem, ProductVariant, Product } = require('../models');
const { activeCampaign, priceFor } = require('./promotion.service');

const fail = (message) => Object.assign(new Error(message), { status: 400 });
const normalize = (code) => String(code || '').trim().toUpperCase();
const money = (v) => Math.round(Number(v) * 100) / 100;

// Tạm tính của giỏ hàng, dùng cùng cách tính giá (có khuyến mãi) với lúc đặt hàng
async function cartSubtotal(userId) {
    const cart = await Cart.findOne({
        where: { user_id: userId },
        include: [{ model: CartItem, as: 'items', include: [{ model: ProductVariant, as: 'variant', include: [{ model: Product, as: 'product', attributes: ['slug', 'brand'] }] }] }]
    });
    const campaign = activeCampaign();
    return (cart?.items || []).reduce((sum, i) => sum + (i.variant ? priceFor(i.variant.product, i.variant.price, campaign).price * i.quantity : 0), 0);
}

// Kiểm tra mã với một mức tạm tính, trả về { coupon, discount }. Ném lỗi tiếng Việt nếu không dùng được.
async function check(code, userId, subtotal, { transaction, lock } = {}) {
    const c = normalize(code);
    if (!c) throw fail('Vui lòng nhập mã giảm giá');
    const coupon = await Coupon.findOne({ where: { code: c }, transaction, lock });
    if (!coupon || !coupon.is_active) throw fail('Mã giảm giá không tồn tại hoặc đã bị tắt');
    const now = new Date();
    if (coupon.starts_at && now < coupon.starts_at) throw fail('Mã giảm giá chưa đến thời gian áp dụng');
    if (coupon.expires_at && now > coupon.expires_at) throw fail('Mã giảm giá đã hết hạn');
    if (coupon.usage_limit != null && coupon.used_count >= coupon.usage_limit) throw fail('Mã giảm giá đã hết lượt sử dụng');
    if (subtotal < Number(coupon.min_order)) {
        throw fail(`Đơn tối thiểu ${Number(coupon.min_order) * 1000} đ mới dùng được mã này`);
    }
    // Mỗi khách dùng một mã tối đa một lần (đơn đã huỷ không tính)
    const used = await Order.count({ where: { user_id: userId, coupon_code: coupon.code, status: { [Op.ne]: 'cancelled' } }, transaction });
    if (used > 0) throw fail('Bạn đã dùng mã này rồi');

    let discount = coupon.type === 'percent' ? subtotal * Number(coupon.value) / 100 : Number(coupon.value);
    if (coupon.type === 'percent' && coupon.max_discount != null) discount = Math.min(discount, Number(coupon.max_discount));
    discount = money(Math.min(discount, subtotal));
    return { coupon, discount };
}

// Dùng mã khi đặt hàng: kiểm tra lại trong transaction rồi cộng lượt dùng
async function redeem(code, userId, subtotal, transaction) {
    if (!normalize(code)) return { coupon: null, discount: 0 };
    const result = await check(code, userId, subtotal, { transaction, lock: transaction.LOCK.UPDATE });
    await result.coupon.increment('used_count', { by: 1, transaction });
    return result;
}

// Trả lại lượt dùng khi đơn bị huỷ
async function release(order, transaction) {
    if (order.coupon_code) await Coupon.increment('used_count', { by: -1, where: { code: order.coupon_code, used_count: { [Op.gt]: 0 } }, transaction });
}

module.exports = { cartSubtotal, check, redeem, release, normalize };
