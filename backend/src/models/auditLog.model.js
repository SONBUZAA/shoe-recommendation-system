const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Nhật ký thao tác ghi dữ liệu của quản trị viên (không lưu nội dung gửi lên để khỏi lộ mật khẩu hay dữ liệu cá nhân)
const AuditLog = sequelize.define('AuditLog', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER },
    email: { type: DataTypes.STRING(190) },
    method: { type: DataTypes.STRING(10), allowNull: false },
    path: { type: DataTypes.STRING(255), allowNull: false },
    status: { type: DataTypes.INTEGER },
    ip: { type: DataTypes.STRING(64) }
}, { tableName: 'audit_logs', underscored: true, timestamps: true, updatedAt: false });

module.exports = AuditLog;
