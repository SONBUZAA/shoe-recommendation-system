const { Cart, CartItem, ProductVariant, User, Product } = require('../models');
const { priceFor } = require('./promotion.service');

class CartService {
    // ==========================================
    // ADD TO CART (Thêm hoặc cập nhật số lượng)
    // ==========================================
    static async findOwnItem(userId, cartItemId) {
        const item = await CartItem.findOne({
            where: { id: cartItemId },
            include: [
                { model: Cart, as: 'cart', where: { user_id: userId }, attributes: [] },
                { model: ProductVariant, as: 'variant' }
            ]
        });
        if (!item) throw new Error('Cart item not found');
        return item;
    }

    static async addToCart(userId, variantId, quantity = 1) {
        quantity = Number(quantity);
        if (!Number.isInteger(quantity) || quantity < 1) throw new Error('Số lượng không hợp lệ');

        const t = await Cart.sequelize.transaction();
        try {
            // 1. Tìm hoặc tạo Cart cho User
            // findOrCreate trả về [instance, created]
            const [cart] = await Cart.findOrCreate({
                where: { user_id: userId },
                defaults: { user_id: userId },
                transaction: t
            });

            // 2. Kiểm tra tồn tại của Variant và Stock
            const variant = await ProductVariant.findByPk(variantId, { transaction: t });
            if (!variant) throw new Error('Product variant not found');

            if (variant.stock < quantity) {
                throw new Error('Not enough stock available');
            }

            // 3. Tìm item trong giỏ
            const existingItem = await CartItem.findOne({
                where: {
                    cart_id: cart.id,
                    variant_id: variantId
                },
                transaction: t
            });

            let result;
            if (existingItem) {
                // Kiểm tra tổng số lượng sau khi cộng thêm
                if (variant.stock < (existingItem.quantity + quantity)) {
                    throw new Error('Total quantity exceeds available stock');
                }
                existingItem.quantity += quantity;
                result = await existingItem.save({ transaction: t });
            } else {
                // Lưu ý: CartItem model mới đã bỏ trường 'price' (giá lưu ở OrderItem)
                result = await CartItem.create({
                    cart_id: cart.id,
                    variant_id: variantId,
                    quantity
                }, { transaction: t });
            }

            await t.commit();
            return result;
        } catch (err) {
            await t.rollback();
            console.error('[ADD TO CART ERROR]', err.message);
            throw err;
        }
    }

    // ==========================================
    // GET CART BY USER (Lấy toàn bộ item + thông tin variant)
    // ==========================================
    static async getCartByUserId(userId) {
        const cart = await Cart.findOne({
            where: { user_id: userId },
            attributes: ['id'], // Chỉ lấy ID của giỏ hàng
            include: [
                {
                    model: User,
                    as: 'user',
                    attributes: ['first_name', 'last_name'] // Hiện người dùng nào
                },
                {
                    model: CartItem,
                    as: 'items',
                    attributes: ['id', 'quantity'],
                    include: [
                        {
                            model: ProductVariant,
                            as: 'variant',
                            attributes: ['size', 'color', 'price', 'stock'],
                            include: [
                                {
                                    model: Product,
                                    as: 'product',
                                    attributes: ['name', 'image', 'slug', 'brand'] // Hiện sản phẩm nào
                                }
                            ]
                        }
                    ]
                }
            ]
        });

        if (!cart) return cart;
        const data = cart.toJSON();
        for (const item of data.items) {
            if (item.variant) Object.assign(item.variant, priceFor(item.variant.product, item.variant.price));
        }
        return data;
    }

    // ==========================================
    // UPDATE QUANTITY (Cập nhật trực tiếp số lượng)
    // ==========================================
    static async updateQuantity(userId, cartItemId, quantity) {
        quantity = Number(quantity);
        if (!Number.isInteger(quantity)) throw new Error('Số lượng không hợp lệ');

        const item = await this.findOwnItem(userId, cartItemId);

        if (quantity <= 0) {
            await item.destroy();
            return { message: 'Item removed from cart' };
        }

        // Kiểm tra kho trước khi update
        if (item.variant && item.variant.stock < quantity) {
            throw new Error('Requested quantity exceeds stock');
        }

        item.quantity = quantity;
        await item.save();
        return item;
    }

    // ==========================================
    // REMOVE ITEM (Xóa 1 dòng item)
    // ==========================================
    static async removeItem(userId, cartItemId) {
        const item = await this.findOwnItem(userId, cartItemId);
        await item.destroy();
        return { success: true };
    }

    // ==========================================
    // CLEAR CART (Xóa sạch giỏ hàng)
    // ==========================================
    static async clearCart(userId) {
        const cart = await Cart.findOne({ where: { user_id: userId } });
        if (!cart) return 0;

        return await CartItem.destroy({
            where: { cart_id: cart.id }
        });
    }
}

module.exports = CartService;