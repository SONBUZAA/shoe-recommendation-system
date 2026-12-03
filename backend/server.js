require('dotenv').config();
const app = require('./app');

const port = process.env.PORT || 5001;

if (!process.env.JWT_SECRET) {
    console.error('Thiếu JWT_SECRET trong file .env (xem .env.example)');
    process.exit(1);
}

if (process.env.JWT_SECRET.length < 32) {
    console.error('JWT_SECRET quá ngắn: cần ít nhất 32 ký tự ngẫu nhiên (xem .env.example)');
    process.exit(1);
}

const { sequelize } = require('./src/models');
const ensureSchema = require('./src/config/ensureSchema');

// Đồng bộ DB xong mới nhận request
sequelize.sync({ force: false })
    .then(() => ensureSchema(sequelize))
    .then(() => {
        console.log('✔ Database synced successfully');
        app.listen(port, () => {
            console.log(`Server is running on http://localhost:${port}`);
        });
    })
    .catch((error) => {
        console.error('Sequelize sync error:', error);
        process.exit(1);
    });
