const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');

const User = sequelize.define('User', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    first_name: { type: DataTypes.STRING, allowNull: false },
    last_name: { type: DataTypes.STRING, allowNull: false },
    email: { type: DataTypes.STRING, allowNull: false, unique: true },
    password: { type: DataTypes.STRING, allowNull: false },
    // Mốc đổi mật khẩu gần nhất, dùng để vô hiệu hoá token cũ
    password_changed_at: { type: DataTypes.DATE },
    phone: { type: DataTypes.STRING },
    image: { type: DataTypes.STRING },
    role_id: { type: DataTypes.INTEGER, allowNull: true },
    is_active: { type: DataTypes.BOOLEAN, defaultValue: true }
}, {
    tableName: 'users',
    underscored: true,
    timestamps: true
});

// Không bao giờ trả mật khẩu ra API
User.prototype.toJSON = function () {
    const values = { ...this.get({ plain: true }) };
    delete values.password;
    delete values.password_changed_at;
    return values;
};

module.exports = User;