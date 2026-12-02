const { Op } = require('sequelize');
const { Order, OrderItem, ProductVariant, Product, UserBehavior } = require('../../models');
const ollama = require('./ollama');
const { cleanDescription } = require('./guardrails');

async function describeProduct({ name, brand, notes }) {
    const text = await ollama.chat([
        {
            role: 'system',
            content: 'Bạn viết mô tả giày bằng tiếng Việt cho web bán hàng. Viết một đoạn 3 đến 4 câu, không tiêu đề, không gạch đầu dòng. '
                + 'Nói về phong cách, cảm giác khi diện và cách phối đồ. Chỉ nhắc chất liệu hay công nghệ khi có trong GHI CHÚ. '
                + 'Không nói xuất xứ, giá, khuyến mãi, bảo hành. Chỉ dùng tiếng Việt, trừ tên riêng của hãng và mẫu.'
        },
        { role: 'user', content: `Tên: ${name}\nHãng: ${brand || 'không rõ'}\nGHI CHÚ: ${notes || 'không có'}` }
    ], { temperature: 0.4, maxTokens: 300 });
    // Bỏ những câu nói điều người bán không cung cấp
    return cleanDescription(text, notes) || `${name} là mẫu giày của ${brand || 'cửa hàng'}, dễ phối cùng trang phục thường ngày.`;
}

const REVENUE_STATUSES = ['paid', 'confirmed', 'shipped', 'delivered'];

// Mọi con số được tính ở đây, AI chỉ diễn giải
async function salesStats(days = 30) {
    const since = new Date(Date.now() - days * 86400000);
    const variants = await ProductVariant.findAll({
        attributes: ['id', 'product_id', 'stock', 'size'],
        include: [{ model: Product, as: 'product', attributes: ['name'] }]
    });
    const variantById = new Map(variants.map((v) => [v.id, v]));

    const orders = await Order.findAll({
        where: { createdAt: { [Op.gte]: since } },
        include: [{ model: OrderItem, as: 'items' }]
    });
    const valid = orders.filter((o) => REVENUE_STATUSES.includes(o.status));

    const perProduct = new Map();
    const entry = (variantId) => {
        const variant = variantById.get(variantId);
        if (!variant) return null;
        if (!perProduct.has(variant.product_id)) {
            perProduct.set(variant.product_id, { name: variant.product.name, sold: 0, views: 0, addToCart: 0 });
        }
        return perProduct.get(variant.product_id);
    };
    for (const order of valid) {
        for (const item of order.items) {
            const e = entry(item.variant_id);
            if (e) e.sold += item.quantity;
        }
    }
    const behaviors = await UserBehavior.findAll({ where: { createdAt: { [Op.gte]: since } }, raw: true, attributes: ['variant_id', 'action'] });
    for (const b of behaviors) {
        const e = entry(b.variant_id);
        if (!e) continue;
        if (b.action === 'view') e.views += 1;
        if (b.action === 'add_to_cart') e.addToCart += 1;
    }

    const all = [...perProduct.values()];
    const top = (key) => all.filter((p) => p[key] > 0).sort((a, b) => b[key] - a[key]).slice(0, 5);
    return {
        days,
        totalOrders: orders.length,
        validOrders: valid.length,
        cancelledOrders: orders.filter((o) => o.status === 'cancelled').length,
        revenue: valid.reduce((sum, o) => sum + parseFloat(o.total_price), 0),
        bestSellers: top('sold'),
        mostViewed: top('views'),
        lowStock: variants.filter((v) => v.stock <= 3).slice(0, 10).map((v) => ({ name: v.product.name, size: v.size, stock: v.stock }))
    };
}

async function salesReport(days) {
    const stats = await salesStats(days);
    const lines = [
        `Khoảng thời gian: ${stats.days} ngày gần đây`,
        `Tổng đơn: ${stats.totalOrders}; đơn tính doanh thu: ${stats.validOrders}; đơn huỷ: ${stats.cancelledOrders}`,
        `Doanh thu: ${(stats.revenue * 1000).toLocaleString('vi-VN')} đồng`,
        `Bán chạy: ${stats.bestSellers.map((p) => `${p.name} (${p.sold} đôi)`).join(', ') || 'chưa có'}`,
        `Được xem nhiều: ${stats.mostViewed.map((p) => `${p.name} (${p.views} lượt xem, ${p.sold} đôi bán)`).join(', ') || 'chưa có'}`,
        `Sắp hết hàng: ${stats.lowStock.map((v) => `${v.name} size ${v.size} còn ${v.stock}`).join(', ') || 'không có'}`
    ];
    // Không có AI thì vẫn trả số liệu
    let summary = null;
    try {
        summary = await ollama.chat([
            {
                role: 'system',
                content: 'Bạn là trợ lý phân tích bán hàng. Dựa trên SỐ LIỆU, viết tiếng Việt: 2 câu tóm tắt rồi tối đa 3 gạch đầu dòng đề xuất việc nên làm. '
                    + 'Không bịa số, không tự tính thêm phần trăm, không so sánh với kỳ trước. Nếu dữ liệu quá ít để kết luận, nói rõ điều đó.'
            },
            { role: 'user', content: `SỐ LIỆU:\n${lines.join('\n')}` }
        ], { temperature: 0.2, maxTokens: 350, timeout: 180000 });
    } catch (error) {
        console.warn('[AI report]', error.cause?.message || error.message);
    }
    return { stats, summary };
}

module.exports = { describeProduct, salesStats, salesReport };
