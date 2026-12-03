const { Order, OrderItem, Cart, CartItem, ProductVariant, User, Role, Product, UserBehavior, sequelize } = require('../models');
const { Op, fn, col } = require('sequelize');
const moment = require('moment');
const crypto = require('crypto');
const queryString = require('qs');
const getVnpayConfig = require('../config/vnpay');
const { activeCampaign, priceFor } = require('./promotion.service');
const { sendOrderEmail } = require('./orderMail.service');
const CouponService = require('./coupon.service');
const { shippingFee } = require('../config/shipping');

// Hàm hỗ trợ sắp xếp và encode theo đúng chuẩn mẫu VNPAY
function sortObject(obj) {
    let sorted = {};
    let str = [];
    let key;
    for (key in obj) {
        if (obj.hasOwnProperty(key)) {
            str.push(encodeURIComponent(key));
        }
    }
    str.sort();
    for (key = 0; key < str.length; key++) {
        sorted[str[key]] = encodeURIComponent(obj[str[key]]).replace(/%20/g, "+");
    }
    return sorted;
}

// Thông tin giao hàng do khách nhập: kiểm tra kiểu và độ dài trước khi lưu
function cleanShipping(info) {
    const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const out = {
        customer_name: text(info?.customer_name, 100),
        phone_number: text(info?.phone_number, 20).replace(/[\s.-]/g, ''),
        address: text(info?.address, 300),
        note: text(info?.note, 300),
        coupon_code: text(info?.coupon_code, 30)
    };
    if (!out.customer_name) throw new Error('Vui lòng nhập họ tên người nhận');
    if (!/^(0|\+84)\d{9,10}$/.test(out.phone_number)) throw new Error('Số điện thoại không hợp lệ (VD: 0912345678)');
    if (out.address.length < 8) throw new Error('Địa chỉ giao hàng quá ngắn');
    return out;
}

class OrderService {
    // ==========================================
    // API THỐNG KÊ DASHBOARD (Mới thêm)
    // ==========================================
    // Tìm hàm getDashboardStats trong order.service.js
    static async getDashboardStats() {
        try {
            // 1. Tính doanh thu: Cần đảm bảo lọc đúng status 'delivered'
            const totalRevenue = await Order.sum('total_price', {
                where: { status: 'delivered' }
            });

            // 2. Kiểm tra nếu total_price là string (như "671.34" trong JSON bạn gửi)
            // Đôi khi sum() trả về null nếu không tìm thấy, ta gán mặc định là 0
            const revenueValue = totalRevenue ? parseFloat(totalRevenue) : 0;

            // 3. Các thông số khác
            const totalOrders = await Order.count();
            const totalCustomers = await User.count({
                include: [{ model: Role, as: 'role', where: { code: 'user' } }]
            });

            const recentOrders = await Order.findAll({
                limit: 5,
                order: [['created_at', 'DESC']],
                include: [{
                    model: User,
                    as: 'user',
                    attributes: ['first_name', 'last_name']
                }]
            });

            return {
                revenue: revenueValue, // Trả về con số đã được xử lý
                orders: totalOrders,
                customers: totalCustomers,
                recentOrders
            };
        } catch (error) {
            console.error("Lỗi tại Service:", error);
            throw error;
        }
    }

    // ==========================================
    // THỐNG KÊ DOANH THU THEO THÁNG (Cho biểu đồ)
    // ==========================================
    static async getRevenueByMonth() {
        return await Order.findAll({
            attributes: [
                [fn('MONTH', col('created_at')), 'month'],
                [fn('SUM', col('total_price')), 'total']
            ],
            where: { status: 'completed' },
            group: [fn('MONTH', col('created_at'))],
            order: [[fn('MONTH', col('created_at')), 'ASC']]
        });
    }

    // ==========================================
    // LẤY TẤT CẢ ĐƠN HÀNG (Dành cho Admin)
    // ==========================================
    static async getAllOrdersAdmin(options = {}) {
        const { offset, limit, search, status } = options;
        const whereClause = {};

        if (status && status !== 'all') {
            whereClause.status = status;
        }

        if (search) {
            whereClause[Op.or] = [
                { customer_name: { [Op.like]: `%${search}%` } },
                { phone_number: { [Op.like]: `%${search}%` } },
                { address: { [Op.like]: `%${search}%` } },
            ];
        }

        const queryOptions = {
            where: whereClause,
            include: [
                {
                    model: User,
                    as: 'user',
                    attributes: ['first_name', 'last_name', 'email']
                },
                {
                    model: OrderItem,
                    as: 'items',
                    include: [{
                        model: ProductVariant,
                        as: 'variant',
                        attributes: ['size', 'color'],
                        include: [{
                            model: Product,
                            as: 'product',
                            attributes: ['name']
                        }]
                    }]
                }
            ],
            offset: offset ? parseInt(offset) : undefined,
            limit: limit ? parseInt(limit) : undefined,
            order: [['created_at', 'DESC']],
            distinct: true
        };

        return await Order.findAndCountAll(queryOptions);
    }

    // ==========================================
    // TẠO ĐƠN HÀNG COD
    // ==========================================
    static async createOrderCOD(userId, rawShipping) {
        const shippingInfo = cleanShipping(rawShipping);
        const { customer_name, phone_number, address, note } = shippingInfo;
        const t = await sequelize.transaction();

        try {
            const cart = await Cart.findOne({
                where: { user_id: userId },
                include: [{
                    model: CartItem,
                    as: 'items',
                    include: [{ model: ProductVariant, as: 'variant', include: [{ model: Product, as: 'product', attributes: ['slug', 'brand'] }] }]
                }],
                transaction: t,
                lock: t.LOCK.UPDATE
            });

            if (!cart || !cart.items || cart.items.length === 0) {
                throw new Error('Giỏ hàng đang trống');
            }

            const campaign = activeCampaign();
            const unitPrice = (item) => priceFor(item.variant.product, item.variant.price, campaign).price;
            let totalAmount = 0;
            for (const item of cart.items) {
                if (!item.variant) throw new Error('Một số sản phẩm không còn tồn tại');
                if (item.variant.stock < item.quantity) {
                    throw new Error(`Sản phẩm size ${item.variant.size} không đủ hàng`);
                }
                totalAmount += unitPrice(item) * item.quantity;
            }
            const { coupon, discount } = await CouponService.redeem(shippingInfo.coupon_code, userId, totalAmount, t);

            const order = await Order.create({
                user_id: userId,
                total_price: totalAmount - discount + shippingFee(totalAmount),
                shipping_fee: shippingFee(totalAmount),
                coupon_code: coupon?.code || null,
                discount,
                customer_name,
                phone_number,
                address,
                note,
                payment_method: 'COD',
                status: 'pending'
            }, { transaction: t });

            for (const item of cart.items) {
                await OrderItem.create({
                    order_id: order.id,
                    variant_id: item.variant_id,
                    quantity: item.quantity,
                    price: unitPrice(item)
                }, { transaction: t });

                await item.variant.decrement('stock', { by: item.quantity, transaction: t });
            }

            await UserBehavior.bulkCreate(
                cart.items.map((item) => ({ user_id: userId, variant_id: item.variant_id, action: 'purchase' })),
                { transaction: t }
            );

            await CartItem.destroy({ where: { cart_id: cart.id }, transaction: t });
            await t.commit();
            sendOrderEmail(order.id); // chạy nền, không bắt khách chờ gửi thư
            return order;
        } catch (error) {
            await t.rollback();
            throw error;
        }
    }

    // ==========================================
    // TẠO ĐƠN HÀNG VNPAY
    // ==========================================
    static async createOrderVNPAY(userId, rawShipping, ipAddress) {
        const shippingInfo = cleanShipping(rawShipping);
        // Kiểm tra cấu hình TRƯỚC khi tạo đơn, tránh mất giỏ hàng mà không thanh toán được
        const vnpay = getVnpayConfig();
        if (!vnpay) {
            throw new Error('Thanh toán VNPAY chưa được cấu hình. Vui lòng chọn COD.');
        }

        const { customer_name, phone_number, address, note } = shippingInfo;
        const t = await sequelize.transaction();

        try {
            const cart = await Cart.findOne({
                where: { user_id: userId },
                include: [{
                    model: CartItem,
                    as: 'items',
                    include: [{ model: ProductVariant, as: 'variant', include: [{ model: Product, as: 'product', attributes: ['slug', 'brand'] }] }]
                }],
                transaction: t,
                lock: t.LOCK.UPDATE
            });

            if (!cart || !cart.items || cart.items.length === 0) throw new Error('Giỏ hàng trống');

            const campaign = activeCampaign();
            const unitPrice = (item) => priceFor(item.variant.product, item.variant.price, campaign).price;
            let totalAmount = 0;
            for (const item of cart.items) {
                if (item.variant.stock < item.quantity) {
                    throw new Error(`Sản phẩm ${item.variant.size} không đủ hàng`);
                }
                totalAmount += unitPrice(item) * item.quantity;
            }
            const { coupon, discount } = await CouponService.redeem(shippingInfo.coupon_code, userId, totalAmount, t);

            const order = await Order.create({
                user_id: userId,
                total_price: totalAmount - discount + shippingFee(totalAmount),
                shipping_fee: shippingFee(totalAmount),
                coupon_code: coupon?.code || null,
                discount,
                customer_name,
                phone_number,
                address,
                note,
                payment_method: 'VNPAY',
                status: 'pending'
            }, { transaction: t });

            for (const item of cart.items) {
                await OrderItem.create({
                    order_id: order.id,
                    variant_id: item.variant_id,
                    quantity: item.quantity,
                    price: unitPrice(item)
                }, { transaction: t });
                await item.variant.decrement('stock', { by: item.quantity, transaction: t });
            }

            await CartItem.destroy({ where: { cart_id: cart.id }, transaction: t });
            await t.commit();

            return { paymentUrl: OrderService.buildPaymentUrl(vnpay, order, ipAddress) };
        } catch (error) {
            if (!t.finished) await t.rollback();
            throw error;
        }
    }

    // Tạo link thanh toán VNPAY cho một đơn. Mã giao dịch = "<mã đơn>_<giờ phút giây>"
    // để thanh toán lại cùng một đơn không bị VNPAY coi là trùng giao dịch.
    static buildPaymentUrl(vnpay, order, ipAddress) {
        process.env.TZ = 'Asia/Ho_Chi_Minh';
        const createDate = moment().format('YYYYMMDDHHmmss');
        const { tmnCode, secretKey, url: vnpUrl, returnUrl } = vnpay;

        let vnp_Params = {
            'vnp_Version': '2.1.0',
            'vnp_Command': 'pay',
            'vnp_TmnCode': tmnCode,
            'vnp_Locale': 'vn',
            'vnp_CurrCode': 'VND',
            'vnp_TxnRef': `${order.id}_${createDate.slice(-6)}`,
            'vnp_OrderInfo': 'Thanh toan cho ma GD:' + order.id,
            'vnp_OrderType': 'other',
            'vnp_Amount': Math.round(Number(order.total_price) * 1000 * 100),
            'vnp_ReturnUrl': returnUrl,
            'vnp_IpAddr': ipAddress === '::1' ? '127.0.0.1' : String(ipAddress).split(',')[0].replace('::ffff:', ''),
            'vnp_CreateDate': createDate
        };

        vnp_Params = sortObject(vnp_Params);
        const signData = queryString.stringify(vnp_Params, { encode: false });
        const signed = crypto.createHmac("sha512", secretKey).update(Buffer.from(signData, 'utf-8')).digest("hex");
        vnp_Params['vnp_SecureHash'] = signed;
        return vnpUrl + '?' + queryString.stringify(vnp_Params, { encode: false });
    }

    // Khách bấm "Thanh toán ngay" cho đơn VNPAY chưa trả tiền
    static async retryPayment(userId, orderId, ipAddress) {
        const vnpay = getVnpayConfig();
        if (!vnpay) throw Object.assign(new Error('Thanh toán VNPAY chưa được cấu hình'), { status: 400 });
        const order = await Order.findOne({ where: { id: orderId, user_id: userId } });
        if (!order) throw Object.assign(new Error('Không tìm thấy đơn hàng'), { status: 404 });
        if (order.payment_method !== 'VNPAY' || order.status !== 'pending') {
            throw Object.assign(new Error('Đơn này không cần thanh toán'), { status: 400 });
        }
        return { paymentUrl: OrderService.buildPaymentUrl(vnpay, order, ipAddress) };
    }

    // Khách xác nhận đã nhận hàng: đang giao -> đã giao
    static async confirmReceived(userId, orderId) {
        const order = await Order.findOne({ where: { id: orderId, user_id: userId } });
        if (!order) throw Object.assign(new Error('Không tìm thấy đơn hàng'), { status: 404 });
        if (order.status !== 'shipped') throw Object.assign(new Error('Đơn chưa được giao nên chưa thể xác nhận'), { status: 400 });
        await order.update({ status: 'delivered' });
        sendOrderEmail(order.id, 'delivered');
        return order;
    }

    // Khách huỷ đơn chưa giao và chưa trả tiền, hoàn lại kho
    static async cancelByCustomer(userId, orderId) {
        return sequelize.transaction(async (t) => {
            const order = await Order.findOne({ where: { id: orderId, user_id: userId }, transaction: t, lock: t.LOCK.UPDATE });
            if (!order) throw Object.assign(new Error('Không tìm thấy đơn hàng'), { status: 404 });
            if (order.status !== 'pending') {
                throw Object.assign(new Error('Chỉ huỷ được đơn đang chờ. Đơn đã thanh toán hoặc đang giao vui lòng liên hệ cửa hàng.'), { status: 400 });
            }
            const items = await OrderItem.findAll({ where: { order_id: order.id }, transaction: t });
            for (const item of items) {
                await ProductVariant.increment('stock', { by: item.quantity, where: { id: item.variant_id }, transaction: t });
            }
            await CouponService.release(order, t);
            return order.update({ status: 'cancelled' }, { transaction: t });
        });
    }

    // XÁC MINH VNPAY RETURN
    static async verifyVNPAYReturn(queryParams) {
        let vnp_Params = { ...queryParams };
        const secureHash = vnp_Params['vnp_SecureHash'];

        delete vnp_Params['vnp_SecureHash'];
        delete vnp_Params['vnp_SecureHashType'];

        vnp_Params = sortObject(vnp_Params);
        const secretKey = getVnpayConfig()?.secretKey;
        if (!secretKey) return { success: false, reason: 'VNPAY chưa được cấu hình' };
        const signData = queryString.stringify(vnp_Params, { encode: false });
        const hmac = crypto.createHmac("sha512", secretKey);
        const signed = hmac.update(Buffer.from(signData, 'utf-8')).digest("hex");

        // Mã giao dịch dạng "<mã đơn>_<giờ>", đơn cũ chỉ có "<mã đơn>"
        const orderId = parseInt(vnp_Params['vnp_TxnRef'], 10);
        const responseCode = vnp_Params['vnp_ResponseCode'];

        if (secureHash === signed) {
            // Chỉ đổi trạng thái đơn đang chờ: mở lại link cũ không làm thay đổi đơn
            let justPaid = false;
            const result = await sequelize.transaction(async (t) => {
                const order = await Order.findByPk(orderId, { transaction: t, lock: t.LOCK.UPDATE });
                if (!order || order.payment_method !== 'VNPAY') return { success: false, orderId };

                if (responseCode === '00') {
                    if (order.status === 'pending') {
                        justPaid = true;
                        await order.update({ status: 'confirmed' }, { transaction: t });
                        const bought = await OrderItem.findAll({ where: { order_id: order.id }, transaction: t });
                        await UserBehavior.bulkCreate(
                            bought.map((item) => ({ user_id: order.user_id, variant_id: item.variant_id, action: 'purchase' })),
                            { transaction: t }
                        );
                    }
                    return { success: order.status !== 'cancelled', orderId };
                }

                // Thanh toán thất bại hoặc bị huỷ: huỷ đơn và hoàn lại kho
                if (order.status === 'pending') {
                    const items = await OrderItem.findAll({ where: { order_id: order.id }, transaction: t });
                    for (const item of items) {
                        await ProductVariant.increment('stock', { by: item.quantity, where: { id: item.variant_id }, transaction: t });
                    }
                    await CouponService.release(order, t);
                    await order.update({ status: 'cancelled' }, { transaction: t });
                }
                return { success: false, orderId, code: responseCode };
            });
            // Chỉ gửi email lần đầu đơn chuyển sang đã thanh toán, mở lại link cũ không gửi lại
            if (justPaid) sendOrderEmail(orderId);
            return result;
        } else {
            return { success: false, reason: "Invalid Signature" };
        }
    }
}

module.exports = OrderService;