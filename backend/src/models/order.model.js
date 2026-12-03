// models/Order.js
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Order = sequelize.define('Order', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    total_price: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
    // Thông tin giao hàng
    customer_name: { type: DataTypes.STRING, allowNull: false },
    phone_number: { type: DataTypes.STRING, allowNull: false },
    address: { type: DataTypes.TEXT, allowNull: false },
    note: { type: DataTypes.TEXT },
    // Thanh toán
    payment_method: {
        type: DataTypes.ENUM('COD', 'VNPAY'), // Thêm VNPAY
        defaultValue: 'COD'
    },
    status: {
        type: DataTypes.ENUM('pending', 'paid', 'confirmed', 'shipped', 'delivered', 'cancelled'),
        defaultValue: 'pending'
    },
    // Mã giảm giá đã dùng và số tiền được giảm (nghìn đồng); total_price là số phải trả
    coupon_code: { type: DataTypes.STRING(30) },
    discount: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
    // Phí giao hàng (nghìn đồng), đã nằm trong total_price
    shipping_fee: { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 },
    // Vận chuyển: điền tự động khi trạng thái đổi sang shipped/delivered
    tracking_code: { type: DataTypes.STRING(20) },
    shipped_at: { type: DataTypes.DATE },
    delivered_at: { type: DataTypes.DATE }
}, {
    tableName: 'orders',
    underscored: true,
    timestamps: true,
    hooks: {
        beforeSave(order) {
            if (!order.changed('status')) return;
            const now = new Date();
            if (['shipped', 'delivered'].includes(order.status)) {
                if (!order.shipped_at) order.shipped_at = now;
                if (!order.tracking_code) order.tracking_code = `LTD${String(order.id).padStart(5, '0')}${Math.floor(Math.random() * 900 + 100)}`;
            }
            if (order.status === 'delivered' && !order.delivered_at) order.delivered_at = now;
        }
    }
});

module.exports = Order;