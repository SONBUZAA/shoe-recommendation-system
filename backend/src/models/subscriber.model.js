const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Email khách đăng ký nhận tin khuyến mãi ở chân trang
const Subscriber = sequelize.define('Subscriber', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    email: { type: DataTypes.STRING(190), allowNull: false, unique: true }
}, { tableName: 'subscribers', underscored: true, timestamps: true, updatedAt: false });

module.exports = Subscriber;
