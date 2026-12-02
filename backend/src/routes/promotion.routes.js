const express = require('express');
const router = express.Router();
const { Product, ProductVariant } = require('../models');
const { activeCampaign, nextCampaign, priceRange, publicInfo } = require('../services/promotion.service');

// Chương trình đang chạy, chương trình kế tiếp và các sản phẩm đang giảm
router.get('/', async (req, res) => {
    try {
        const active = activeCampaign();
        let products = [];
        if (active) {
            const rows = await Product.findAll({ include: [{ model: ProductVariant, as: 'variants', attributes: ['price', 'stock'] }] });
            products = rows
                .filter((p) => p.variants.some((v) => v.stock > 0))
                .map((p) => ({
                    id: p.id,
                    name: p.name,
                    brand: p.brand,
                    slug: p.slug,
                    image: p.image,
                    ...priceRange(p, p.variants.map((v) => v.price))
                }))
                .filter((p) => p.discountPercent > 0)
                .sort((a, b) => b.discountPercent - a.discountPercent);
        }
        res.json({ success: true, data: { active: publicInfo(active), next: publicInfo(nextCampaign()), products } });
    } catch (error) {
        console.error('[PROMOTIONS]', error);
        res.status(500).json({ success: false, message: 'Không tải được khuyến mãi' });
    }
});

module.exports = router;
