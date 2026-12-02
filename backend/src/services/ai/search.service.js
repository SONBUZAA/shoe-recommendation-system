const { Product, ProductVariant } = require('../../models');
const ollama = require('./ollama');
const { parseFilters, colorName, BRANDS } = require('./filters');
const { activeCampaign, priceFor } = require('../promotion.service');
const { modelFromQuery } = require('./guardrails');

const SCHEMA = {
    type: 'object',
    properties: {
        brand: { type: 'string', enum: ['', ...BRANDS] },
        modelName: { type: 'string' }
    },
    required: ['brand', 'modelName']
};

// AI bổ sung những gì luật không bắt được (gõ sai tên hãng, gọi tắt tên mẫu).
// Giá, size và màu chỉ lấy từ luật vì model nhỏ hay đoán thêm.
async function aiFilters(query) {
    const answer = await ollama.chat([
        {
            role: 'system',
            content: 'Trích thông tin từ câu tìm giày của khách. Chỉ điền điều khách nói rõ, không đoán, không có thì để chuỗi rỗng. '
                + 'brand: hãng khách nhắc tới, kể cả gõ sai chính tả. modelName: tên dòng giày khách nhắc, ví dụ "Air Force" hoặc "Samba".'
        },
        { role: 'user', content: query }
    ], { format: SCHEMA, temperature: 0, maxTokens: 60, timeout: 45000 });
    return JSON.parse(answer);
}

// Danh mục với giá đã áp khuyến mãi đang chạy
async function loadCatalog() {
    const campaign = activeCampaign();
    const products = await Product.findAll({
        include: [{ model: ProductVariant, as: 'variants', attributes: ['price', 'stock', 'color', 'size'] }],
        order: [['id', 'ASC']]
    });
    return products.map((p) => ({
        id: p.id,
        name: p.name,
        brand: p.brand,
        slug: p.slug,
        image: p.image,
        variants: p.variants.map((v) => ({ ...priceFor(p, v.price, campaign), stock: v.stock, color: colorName(v.color), size: v.size }))
    }));
}

const colorMatches = (color, wanted) => wanted.some((w) => color === w || (w === 'xanh' && color.startsWith('xanh')));
const squash = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '');

// Lọc bằng code để kết quả luôn đúng với database
function applyFilters(catalog, f) {
    const results = [];
    for (const product of catalog) {
        if (f.brands?.length && !f.brands.includes(product.brand)) continue;
        if (f.modelName && !squash(product.name).includes(squash(f.modelName))) continue;
        const variants = product.variants.filter((v) => v.stock > 0
            && (!f.colors?.length || colorMatches(v.color, f.colors))
            && (!f.size || v.size === f.size)
            && (!f.onSale || v.discountPercent > 0)
            && (!f.minPrice || v.price >= f.minPrice)
            && (!f.maxPrice || v.price <= f.maxPrice));
        if (!variants.length) continue;
        const cheapest = variants.reduce((a, b) => (b.price < a.price ? b : a));
        results.push({
            id: product.id,
            name: product.name,
            brand: product.brand,
            slug: product.slug,
            image: product.image,
            minPrice: cheapest.price,
            originalMinPrice: cheapest.originalPrice,
            discountPercent: cheapest.discountPercent,
            colors: [...new Set(variants.map((v) => v.color))],
            sizes: [...new Set(variants.map((v) => v.size))].sort()
        });
    }
    return results.sort((a, b) => a.minPrice - b.minPrice);
}

// Tên mẫu AI đưa ra chỉ được dùng khi khách thực sự gõ nó và có trong danh mục
function validModelName(name, query, catalog) {
    const key = squash(name || '');
    if (key.length < 3 || !squash(query).includes(key)) return undefined;
    if (BRANDS.some((b) => squash(b) === key)) return undefined;
    return catalog.some((p) => squash(p.name).includes(key)) ? name : undefined;
}

async function search(query, { useAI = true } = {}) {
    const catalog = await loadCatalog();
    const filters = parseFilters(query);
    let usedAI = false;
    if (useAI) {
        try {
            const extra = await aiFilters(query);
            usedAI = true;
            if (!filters.brands && BRANDS.includes(extra.brand)) filters.brands = [extra.brand];
            const modelName = validModelName(extra.modelName, query, catalog);
            if (modelName) filters.modelName = modelName;
        } catch (error) {
            console.warn('[AI search] dùng bộ lọc từ khoá:', error.cause?.message || error.message);
        }
    }
    // Dò thẳng trong danh mục khi model không nhận ra tên dòng giày
    if (!filters.modelName) {
        const modelName = modelFromQuery(query, catalog.map((p) => p.name), BRANDS);
        if (modelName) filters.modelName = modelName;
    }
    const understood = Object.keys(filters).length > 0;
    return { filters, usedAI, understood, products: understood ? applyFilters(catalog, filters) : [] };
}

module.exports = { search, applyFilters, loadCatalog };
