const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Mã giảm giá. Tiền tính theo nghìn đồng như phần còn lại của hệ thống.
const Coupon = sequelize.define('Coupon', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    code: { type: DataTypes.STRING(30), allowNull: false, unique: true },
    description: { type: DataTypes.STRING(200) },
    type: { type: DataTypes.ENUM('percent', 'fixed'), allowNull: false, defaultValue: 'percent' },
    value: { type: DataTypes.DECIMAL(10, 2), allowNull: false },          // % hoặc số tiền giảm
    min_order: { type: DataTypes.DECIMAL(10, 2), allowNull: false, defaultValue: 0 },
    max_discount: { type: DataTypes.DECIMAL(10, 2) },                     // trần giảm cho loại %
    usage_limit: { type: DataTypes.INTEGER },                             // tổng số lượt, trống = không giới hạn
    used_count: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    starts_at: { type: DataTypes.DATE },
    expires_at: { type: DataTypes.DATE },
    is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
}, { tableName: 'coupons', underscored: true, timestamps: true });

module.exports = Coupon;
