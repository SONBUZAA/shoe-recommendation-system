const fs = require('fs');
const path = require('path');
const { Op, fn, col } = require('sequelize');
const { Review, Order, OrderItem, ProductVariant, Product, User } = require('../models');
const { colorName } = require('./ai/filters');

const TAGS = ['Chất lượng tốt', 'Đúng mô tả', 'Đi êm chân', 'Đóng gói đẹp', 'Giao hàng nhanh', 'Đáng tiền', 'Đúng size', 'Màu đẹp'];
const DETAIL_KEYS = ['match', 'material', 'fit'];

const fail = (message, status = 400) => Object.assign(new Error(message), { status });
const removeFiles = (files = []) => files.forEach((f) => fs.unlink(f.path, () => {}));

// "Phan Hải Sơn" -> "P*****n" khi khách chọn ẩn tên
const maskName = (name) => {
    const s = String(name || 'Khách hàng').replace(/\s+/g, '');
    return s.length <= 2 ? `${s[0]}*` : `${s[0]}*****${s.at(-1)}`;
};

const capitalize = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const variantLabel = (variant) => capitalize([variant?.color && colorName(variant.color), variant?.size && `size ${variant.size}`].filter(Boolean).join(', '));

function toPublic(review) {
    const name = `${review.user?.first_name || ''} ${review.user?.last_name || ''}`.trim() || 'Khách hàng';
    return {
        id: review.id,
        rating: review.rating,
        comment: review.comment,
        details: review.details,
        tags: review.tags,
        images: review.images,
        variant: review.variant_label,
        createdAt: review.created_at || review.createdAt,
        author: review.anonymous ? maskName(name) : name,
        avatar: review.anonymous ? null : review.user?.image || null
    };
}

// Danh sách đánh giá của một sản phẩm kèm thống kê kiểu Shopee
async function productReviews(productId, { star, filter, page = 1, pageSize = 6 } = {}) {
    const base = { product_id: productId };

    const [counts, withComment, withPhotos] = await Promise.all([
        Review.findAll({ where: base, attributes: ['rating', [fn('COUNT', col('id')), 'n']], group: ['rating'], raw: true }),
        Review.count({ where: { ...base, comment: { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: '' }] } } }),
        Review.count({ where: { ...base, images: { [Op.notIn]: ['[]', ''] } } })
    ]);
    const byStar = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    counts.forEach((c) => { byStar[c.rating] = Number(c.n); });
    const total = Object.values(byStar).reduce((a, b) => a + b, 0);
    const average = total ? Object.entries(byStar).reduce((sum, [s, n]) => sum + s * n, 0) / total : 0;

    const where = { ...base };
    if (star >= 1 && star <= 5) where.rating = Number(star);
    if (filter === 'comment') where.comment = { [Op.and]: [{ [Op.ne]: null }, { [Op.ne]: '' }] };
    if (filter === 'photo') where.images = { [Op.notIn]: ['[]', ''] };

    const size = Math.min(Number(pageSize) || 6, 20);
    const current = Math.max(Number(page) || 1, 1);
    const { rows, count } = await Review.findAndCountAll({
        where,
        include: [{ model: User, as: 'user', attributes: ['first_name', 'last_name', 'image'] }],
        order: [['created_at', 'DESC']],
        limit: size,
        offset: (current - 1) * size
    });

    return {
        summary: { average: Math.round(average * 10) / 10, total, byStar, withComment, withPhotos },
        items: rows.map(toPublic),
        page: current,
        totalPages: Math.max(Math.ceil(count / size), 1)
    };
}

// Đơn đã giao của khách kèm trạng thái đánh giá từng sản phẩm (cho trang viết đánh giá)
async function orderForReview(userId, orderId) {
    const order = await Order.findOne({
        where: { id: orderId, user_id: userId },
        include: [{
            model: OrderItem, as: 'items',
            include: [
                { model: ProductVariant, as: 'variant', attributes: ['size', 'color'], include: [{ model: Product, as: 'product', attributes: ['id', 'name', 'slug', 'image'] }] },
                { model: Review, as: 'review' }
            ]
        }]
    });
    if (!order) throw fail('Không tìm thấy đơn hàng', 404);
    if (order.status !== 'delivered') throw fail('Chỉ đánh giá được đơn đã giao');

    return {
        id: order.id,
        deliveredAt: order.delivered_at,
        tags: TAGS,
        items: order.items.map((item) => ({
            orderItemId: item.id,
            product: item.variant?.product,
            variant: variantLabel(item.variant),
            quantity: item.quantity,
            review: item.review ? { rating: item.review.rating, comment: item.review.comment, details: item.review.details, tags: item.review.tags, images: item.review.images, anonymous: item.review.anonymous } : null
        }))
    };
}

async function createReview(userId, body, files = []) {
    try {
        const rating = Number(body.rating);
        if (!(rating >= 1 && rating <= 5)) throw fail('Vui lòng chọn số sao từ 1 đến 5');

        const item = await OrderItem.findByPk(body.order_item_id, {
            include: [
                { model: Order, as: 'order' },
                { model: ProductVariant, as: 'variant', attributes: ['size', 'color', 'product_id'] },
                { model: Review, as: 'review' }
            ]
        });
        if (!item || item.order?.user_id !== userId) throw fail('Không tìm thấy sản phẩm trong đơn của bạn', 404);
        if (item.order.status !== 'delivered') throw fail('Bạn cần xác nhận đã nhận hàng trước khi đánh giá');
        if (item.review) throw fail('Bạn đã đánh giá sản phẩm này rồi');

        const parse = (value, fallback) => { try { return JSON.parse(value); } catch { return fallback; } };
        const rawDetails = typeof body.details === 'string' ? parse(body.details, {}) : body.details || {};
        const details = Object.fromEntries(DETAIL_KEYS.map((k) => [k, String(rawDetails[k] || '').trim().slice(0, 100)]).filter(([, v]) => v));
        const rawTags = typeof body.tags === 'string' ? parse(body.tags, []) : body.tags || [];
        const tags = [...new Set(rawTags)].filter((t) => TAGS.includes(t));
        const comment = String(body.comment || '').trim().slice(0, 1000);
        if (files.length > 5) throw fail('Tối đa 5 ảnh');

        const review = await Review.create({
            user_id: userId,
            product_id: item.variant.product_id,
            order_item_id: item.id,
            rating,
            comment,
            details,
            tags,
            images: files.map((f) => `uploads/${path.basename(f.path)}`),
            variant_label: variantLabel(item.variant),
            anonymous: body.anonymous === true || body.anonymous === 'true'
        });
        return review;
    } catch (err) {
        removeFiles(files); // không giữ ảnh của đánh giá bị từ chối
        throw err;
    }
}

// Đơn đã giao gần nhất có sản phẩm này mà khách chưa đánh giá (để hiện nút "Đánh giá sản phẩm")
async function pendingForProduct(userId, productId) {
    const item = await OrderItem.findOne({
        include: [
            { model: Order, as: 'order', where: { user_id: userId, status: 'delivered' }, attributes: ['id'] },
            { model: ProductVariant, as: 'variant', where: { product_id: productId }, attributes: [] },
            { model: Review, as: 'review', required: false, attributes: ['id'] }
        ],
        where: { '$review.id$': null },
        order: [['id', 'DESC']]
    });
    return item ? { orderId: item.order.id } : null;
}

module.exports = { productReviews, orderForReview, createReview, pendingForProduct, TAGS };
