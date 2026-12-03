const OrderService = require('../services/order.service');
const { notifyStatusChange } = require('../services/orderMail.service');
const { Order, User, OrderItem, ProductVariant, Product, Review } = require('../models');

class OrderController {
    // ==========================================
    // MỚI: Lấy thống kê cho Dashboard Admin
    // ==========================================
    async getAdminDashboardStats(req, res) {
        try {
            // Gọi service đã viết để lấy tổng hợp dữ liệu
            const stats = await OrderService.getDashboardStats();

            res.status(200).json({
                success: true,
                message: 'Lấy thống kê dashboard thành công',
                data: stats
            });
        } catch (error) {
            console.error('Lỗi getAdminDashboardStats:', error);
            res.status(500).json({
                success: false,
                message: 'Không thể lấy dữ liệu thống kê',
                error: process.env.NODE_ENV === 'production' ? undefined : error.message
            });
        }
    }

    // Lấy tất cả đơn hàng (Cho trang quản lý)
    async getAllOrders(req, res) {
        try {
            const page = parseInt(req.query.page);
            const pageSize = parseInt(req.query.pageSize);
            const search = req.query.search || null;
            const status = req.query.status || null;

            let result;

            if (!page || !pageSize) {
                result = await OrderService.getAllOrdersAdmin({ search, status });
                return res.status(200).json({
                    success: true,
                    message: 'Get all orders successfully',
                    data: result.rows,
                    total: result.count
                });
            }

            const offset = (page - 1) * pageSize;
            result = await OrderService.getAllOrdersAdmin({
                offset,
                limit: pageSize,
                search,
                status
            });

            res.status(200).json({
                success: true,
                message: 'Get all orders successfully',
                data: result.rows,
                total: result.count,
                page,
                pageSize,
                totalPages: Math.ceil(result.count / pageSize)
            });
        } catch (error) {
            console.error('Lỗi getAllOrders:', error);
            res.status(500).json({
                success: false,
                message: 'An error occurred while fetching the order list',
                error: process.env.NODE_ENV === 'production' ? undefined : error.message
            });
        }
    }

    // Lấy đơn hàng cá nhân (Dành cho trang My Orders của khách)
    async getMyOrders(req, res) {
        try {
            const userId = req.user.id;
            const orders = await Order.findAll({
                where: { user_id: userId },
                include: [{
                    model: OrderItem,
                    as: 'items',
                    include: [
                        {
                            model: ProductVariant,
                            as: 'variant',
                            include: [{ model: Product, as: 'product', attributes: ['id', 'name', 'slug', 'image'] }]
                        },
                        { model: Review, as: 'review', attributes: ['id', 'rating'] }
                    ]
                }],
                order: [['createdAt', 'DESC']]
            });
            res.status(200).json({ success: true, data: orders });
        } catch (error) {
            res.status(500).json({ success: false, message: error.message });
        }
    }

    // Cập nhật trạng thái đơn hàng (Admin duyệt đơn)
    async updateOrderStatus(req, res) {
        try {
            const { id } = req.params;
            const { status } = req.body;
            if (!Order.rawAttributes.status.values.includes(status)) {
                return res.status(400).json({ success: false, message: 'Trạng thái không hợp lệ' });
            }

            let before;
            const order = await Order.sequelize.transaction(async (t) => {
                const found = await Order.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
                if (!found) return null;
                before = found.status;
                if (found.status === 'cancelled' && status !== 'cancelled') {
                    throw Object.assign(new Error('Đơn đã huỷ, không thể mở lại'), { status: 400 });
                }
                if (status === 'cancelled' && found.status !== 'cancelled') {
                    const items = await OrderItem.findAll({ where: { order_id: found.id }, transaction: t });
                    for (const item of items) {
                        await ProductVariant.increment('stock', { by: item.quantity, where: { id: item.variant_id }, transaction: t });
                    }
                    await require('../services/coupon.service').release(found, t);
                }
                return found.update({ status }, { transaction: t });
            });
            if (!order) return res.status(404).json({ success: false, message: 'Không tìm thấy đơn hàng' });
            notifyStatusChange(order.id, before, order.status);

            res.status(200).json({ success: true, message: 'Cập nhật thành công', data: order });
        } catch (error) {
            res.status(error.status || 500).json({ success: false, message: error.message });
        }
    }

    async payAgain(req, res) {
        try {
            const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
            res.json({ success: true, ...(await OrderService.retryPayment(req.user.id, req.params.id, ipAddress)) });
        } catch (error) {
            res.status(error.status || 500).json({ success: false, message: error.message });
        }
    }

    async confirmReceived(req, res) {
        try {
            res.json({ success: true, data: await OrderService.confirmReceived(req.user.id, req.params.id) });
        } catch (error) {
            res.status(error.status || 500).json({ success: false, message: error.message });
        }
    }

    async cancelMine(req, res) {
        try {
            res.json({ success: true, data: await OrderService.cancelByCustomer(req.user.id, req.params.id) });
        } catch (error) {
            res.status(error.status || 500).json({ success: false, message: error.message });
        }
    }

    // Giả lập vận chuyển cho khách thử trên máy: chuyển đơn của mình sang đang giao / đã giao
    async simulateShipping(req, res) {
        if (process.env.NODE_ENV === 'production') {
            return res.status(404).json({ success: false, message: 'Không hỗ trợ' });
        }
        const { step } = req.body;
        // Bước trước hợp lệ cho từng bước giả lập
        const from = { shipped: ['pending', 'paid', 'confirmed'], delivered: ['shipped'] }[step];
        if (!from) return res.status(400).json({ success: false, message: 'Bước không hợp lệ' });

        try {
            let before;
            const order = await Order.sequelize.transaction(async (t) => {
                const found = await Order.findOne({ where: { id: req.params.id, user_id: req.user.id }, transaction: t, lock: t.LOCK.UPDATE });
                if (!found) throw Object.assign(new Error('Không tìm thấy đơn hàng'), { status: 404 });
                if (!from.includes(found.status)) {
                    throw Object.assign(new Error(step === 'shipped' ? 'Đơn này không thể chuyển sang đang giao' : 'Đơn phải đang giao mới giao thành công được'), { status: 400 });
                }
                // Đơn VNPAY chưa trả tiền thì chưa giao
                if (found.payment_method === 'VNPAY' && found.status === 'pending') {
                    throw Object.assign(new Error('Đơn VNPAY chưa thanh toán'), { status: 400 });
                }
                before = found.status;
                return found.update({ status: step }, { transaction: t });
            });
            notifyStatusChange(order.id, before, order.status);
            res.json({ success: true, data: order });
        } catch (error) {
            res.status(error.status || 500).json({ success: false, message: error.message });
        }
    }

    // Đặt hàng COD (Khách thanh toán)
    async checkoutCOD(req, res) {
        try {
            const order = await OrderService.createOrderCOD(req.user.id, req.body);
            res.status(201).json({ success: true, data: order });
        } catch (error) {
            res.status(400).json({ success: false, message: error.message });
        }
    }

    async checkoutVNPAY(req, res) {
        try {
            const ipAddress = req.headers['x-forwarded-for'] || req.socket.remoteAddress;
            const result = await OrderService.createOrderVNPAY(req.user.id, req.body, ipAddress);
            res.status(200).json({ success: true, paymentUrl: result.paymentUrl });
        } catch (error) {
            res.status(400).json({ success: false, message: error.message });
        }
    }

    async vnpayReturn(req, res) {
        try {
            const result = await OrderService.verifyVNPAYReturn(req.query);

            // Sau khi xử lý DB xong, đẩy trình duyệt về lại React
            const client = String(process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/$/, '');
            if (result.success) {
                return res.redirect(`${client}/payment-result?status=success&orderId=${encodeURIComponent(result.orderId)}`);
            } else {
                // Trường hợp thất bại hoặc hủy
                return res.redirect(`${client}/payment-result?status=error&orderId=${encodeURIComponent(result.orderId || '')}`);
            }
        } catch (error) {
            console.error("VNPAY Error:", error);
            return res.redirect(`${String(process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim().replace(/\/$/, '')}/payment-result?status=error`);
        }
    }
}

module.exports = new OrderController();