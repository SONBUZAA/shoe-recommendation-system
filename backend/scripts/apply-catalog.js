// Cập nhật sản phẩm theo catalog.js mà không xoá dữ liệu: npm run catalog
require('dotenv').config();
const db = require('../src/models');
const ensureSchema = require('../src/config/ensureSchema');
const { applyCatalog, PRODUCTS } = require('./catalog');

(async () => {
    try {
        await db.sequelize.sync();
        await ensureSchema(db.sequelize);
        await applyCatalog(db);
        console.log(`✔ Đã cập nhật ${PRODUCTS.length} sản phẩm`);
    } catch (error) {
        console.error(error);
        process.exitCode = 1;
    } finally {
        await db.sequelize.close();
    }
})();
