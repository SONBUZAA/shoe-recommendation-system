const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Sổ địa chỉ giao hàng của khách
const Address = sequelize.define('Address', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    customer_name: { type: DataTypes.STRING(100), allowNull: false },
    phone_number: { type: DataTypes.STRING(20), allowNull: false },
    address: { type: DataTypes.TEXT, allowNull: false },
    is_default: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false }
}, { tableName: 'addresses', underscored: true, timestamps: true });

module.exports = Address;
