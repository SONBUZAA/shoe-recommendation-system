const { DataTypes } = require('sequelize');

// sync() không thêm cột vào bảng đã có, nên bổ sung ở đây cho database cũ
module.exports = async function ensureSchema(sequelize) {
    const queryInterface = sequelize.getQueryInterface();
    const addIfMissing = async (table, column, definition) => {
        const columns = await queryInterface.describeTable(table);
        if (!columns[column]) await queryInterface.addColumn(table, column, definition);
    };
    await addIfMissing('products', 'brand', { type: DataTypes.STRING(50) });
    await addIfMissing('users', 'password_changed_at', { type: DataTypes.DATE });
    await addIfMissing('orders', 'note', { type: DataTypes.TEXT });
    await addIfMissing('orders', 'coupon_code', { type: DataTypes.STRING(30) });
    await addIfMissing('orders', 'discount', { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 });
    await addIfMissing('orders', 'shipping_fee', { type: DataTypes.DECIMAL(10, 2), defaultValue: 0 });
    await addIfMissing('orders', 'tracking_code', { type: DataTypes.STRING(20) });
    await addIfMissing('orders', 'shipped_at', { type: DataTypes.DATE });
    await addIfMissing('orders', 'delivered_at', { type: DataTypes.DATE });
};
