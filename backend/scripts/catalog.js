// Danh mục sản phẩm lấy từ data/products.json. Giá tính theo nghìn đồng (2929 = 2.929.000 ₫).
const fs = require('fs');
const path = require('path');
const { generateSlug } = require('../src/utils/slugify');
const PRODUCTS = require('./data/products.json');

const SIZES = ['38', '39', '40', '41', '42', '43'];
const uploadsDir = path.join(__dirname, '..', 'src', 'uploads');

function productImage(files, slug) {
    const photo = files.find((f) => f === `commons-${slug}.jpg`)
        || files.find((f) => f.endsWith(`-${slug}.png`) || f.endsWith(`-${slug}.jpg`));
    if (!photo) throw new Error(`Thiếu ảnh cho "${slug}" trong src/uploads`);
    return `uploads/${photo}`;
}

// Thêm hoặc cập nhật theo tên. Không xoá sản phẩm, đơn hàng hay giỏ hàng nào.
// Mô tả đã sửa trong trang quản trị được giữ nguyên.
async function applyCatalog({ Product, ProductVariant }) {
    const files = fs.readdirSync(uploadsDir);
    for (const { brand, name, price, color } of PRODUCTS) {
        const slug = generateSlug(name);
        const data = { brand, name, slug, image: productImage(files, slug) };
        const existing = await Product.findOne({ where: { name } });
        const product = existing
            ? await existing.update(data)
            : await Product.create({ ...data, description: `Giày ${name} thuộc hãng ${brand}.` });

        const variants = await ProductVariant.findAll({ where: { product_id: product.id } });
        for (const variant of variants) await variant.update({ price, color });
        for (const size of SIZES) {
            if (!variants.some((v) => v.size === size)) {
                await ProductVariant.create({ product_id: product.id, size, color, price, stock: 20 });
            }
        }
    }
}

module.exports = { applyCatalog, PRODUCTS };
