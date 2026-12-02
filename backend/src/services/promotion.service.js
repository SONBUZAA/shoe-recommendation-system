const CAMPAIGNS = require('../config/promotions');

const activeCampaign = (now = new Date()) =>
    CAMPAIGNS.find((c) => now >= new Date(c.start) && now <= new Date(c.end)) || null;

const nextCampaign = (now = new Date()) =>
    CAMPAIGNS.filter((c) => new Date(c.start) > now).sort((a, b) => new Date(a.start) - new Date(b.start))[0] || null;

const discountFor = (product, campaign = activeCampaign()) =>
    campaign?.discounts?.[product?.slug] ?? campaign?.brands?.[product?.brand] ?? 0;

// Giá tính theo nghìn đồng, giá sau giảm làm tròn đến nghìn
function priceFor(product, basePrice, campaign = activeCampaign()) {
    const original = parseFloat(basePrice);
    const percent = discountFor(product, campaign);
    return {
        price: percent ? Math.round(original * (100 - percent) / 100) : original,
        originalPrice: original,
        discountPercent: percent
    };
}

// Giá thấp nhất của một sản phẩm, kèm giá gốc để hiển thị gạch ngang
function priceRange(product, variantPrices) {
    if (!variantPrices.length) return { minPrice: 0, maxPrice: 0, originalMinPrice: 0, discountPercent: 0 };
    const min = priceFor(product, Math.min(...variantPrices.map(Number)));
    const max = priceFor(product, Math.max(...variantPrices.map(Number)));
    return { minPrice: min.price, maxPrice: max.price, originalMinPrice: min.originalPrice, discountPercent: min.discountPercent };
}

const publicInfo = (c) => c && { id: c.id, name: c.name, headline: c.headline, start: c.start, end: c.end };

module.exports = { activeCampaign, nextCampaign, discountFor, priceFor, priceRange, publicInfo };
