const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

// Lưu mảng/đối tượng dạng JSON trong cột TEXT (chạy được trên cả MySQL và MariaDB)
const jsonColumn = (name, fallback) => ({
    type: DataTypes.TEXT,
    get() {
        try { return JSON.parse(this.getDataValue(name)) ?? fallback; } catch { return fallback; }
    },
    set(value) { this.setDataValue(name, JSON.stringify(value ?? fallback)); }
});

// Mỗi sản phẩm trong đơn đã giao được đánh giá một lần
const Review = sequelize.define('Review', {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    user_id: { type: DataTypes.INTEGER, allowNull: false },
    product_id: { type: DataTypes.INTEGER, allowNull: false },
    order_item_id: { type: DataTypes.INTEGER, allowNull: false, unique: true },
    rating: { type: DataTypes.TINYINT, allowNull: false, validate: { min: 1, max: 5 } },
    comment: { type: DataTypes.TEXT },
    // { match: 'Đúng với mô tả', material: 'Chất liệu', fit: 'Form giày' }
    details: jsonColumn('details', {}),
    tags: jsonColumn('tags', []),
    images: jsonColumn('images', []),
    variant_label: { type: DataTypes.STRING(100) },
    anonymous: { type: DataTypes.BOOLEAN, defaultValue: false }
}, {
    tableName: 'reviews',
    underscored: true,
    timestamps: true
});

module.exports = Review;
