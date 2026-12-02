const { Op } = require('sequelize');
const { UserBehavior, ProductVariant, Product } = require('../models');
const { priceRange } = require('./promotion.service');

const WEIGHT = { view: 1, add_to_cart: 3, purchase: 5 };
const LIMIT = 4;

// Cộng điểm theo sản phẩm từ danh sách hành vi
function scoreByProduct(rows, productOf) {
    const scores = new Map();
    for (const row of rows) {
        const productId = productOf.get(row.variant_id);
        if (productId) scores.set(productId, (scores.get(productId) || 0) + (WEIGHT[row.action] || 0));
    }
    return scores;
}

const topIds = (scores, exclude) => [...scores.entries()]
    .filter(([id]) => !exclude.has(id))
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => id);

async function getForYou(userId) {
    const variants = await ProductVariant.findAll({ attributes: ['id', 'product_id'], raw: true });
    const productOf = new Map(variants.map((v) => [v.id, v.product_id]));
    const behaviors = await UserBehavior.findAll({ attributes: ['user_id', 'variant_id', 'action'], raw: true });

    const mine = userId ? behaviors.filter((b) => b.user_id === userId) : [];
    const seen = new Set(mine.map((b) => productOf.get(b.variant_id)));

    // Người có cùng sở thích: đã tương tác với ít nhất một sản phẩm bạn quan tâm
    const similarUsers = new Set(behaviors
        .filter((b) => b.user_id && b.user_id !== userId && seen.has(productOf.get(b.variant_id)))
        .map((b) => b.user_id));

    const picked = topIds(scoreByProduct(behaviors.filter((b) => similarUsers.has(b.user_id)), productOf), seen)
        .slice(0, LIMIT)
        .map((id) => ({ id, reason: 'Người cùng gu cũng thích' }));

    const addMore = (ids, reason) => {
        for (const id of ids) {
            if (picked.length >= LIMIT) return;
            if (!picked.some((p) => p.id === id)) picked.push({ id, reason });
        }
    };
    addMore(topIds(scoreByProduct(behaviors, productOf), seen), 'Đang được quan tâm');
    const newest = await Product.findAll({
        attributes: ['id'],
        where: { id: { [Op.notIn]: [...seen, 0].filter(Boolean).concat(0) } },
        order: [['createdAt', 'DESC'], ['id', 'DESC']],
        limit: LIMIT * 2,
        raw: true
    });
    addMore(newest.map((p) => p.id), 'Mới về');

    const products = await Product.findAll({
        where: { id: picked.map((p) => p.id) },
        include: [{ model: ProductVariant, as: 'variants', attributes: ['price'] }]
    });

    return picked.map(({ id, reason }) => {
        const product = products.find((p) => p.id === id);
        const prices = product.variants.map((v) => parseFloat(v.price));
        return {
            id,
            name: product.name,
            slug: product.slug,
            image: product.image,
            ...priceRange(product, prices),
            reason
        };
    });
}

module.exports = { getForYou };
