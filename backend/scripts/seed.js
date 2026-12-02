require('dotenv').config();
const { faker } = require('@faker-js/faker');
const { hashPassword } = require('../src/utils/hash');
const { applyCatalog } = require('./catalog');
const { 
    sequelize, Role, User, Product, 
    ProductVariant, Cart, CartItem, Order, OrderItem 
} = require('../src/models');

const seedDatabase = async () => {
    try {
        console.log('--- Bắt đầu Seeding dữ liệu ---');

        // 1. Tắt check khóa ngoại và đồng bộ lại từ đầu
        await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');
        
        // Sử dụng sync({ force: true }) để xóa sạch và tạo lại bảng
        await sequelize.sync({ force: true });
        
        await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
        console.log('✔ Đã làm sạch và tạo lại cấu trúc Database');

        // 2. Tạo Roles
        const roles = await Role.bulkCreate([
            { code: 'admin', name: 'Administrator' },
            { code: 'user', name: 'Regular User' }
        ]);
        console.log('✔ Đã tạo Roles');

        // 3. Tạo Users
        const password = await hashPassword('password123');
        const usersData = Array.from({ length: 5 }).map(() => ({
            first_name: faker.person.firstName(),
            last_name: faker.person.lastName(),
            email: faker.internet.email(),
            password,
            phone: faker.phone.number(),
            role_id: roles[1].id,
            is_active: true
        }));
        const createdUsers = await User.bulkCreate(usersData);
        await User.bulkCreate([
            { first_name: 'Admin', last_name: 'Local', email: 'admin@local.test', password, role_id: roles[0].id },
            { first_name: 'User', last_name: 'Local', email: 'user@local.test', password, role_id: roles[1].id }
        ]);
        console.log('✔ Đã tạo Users (admin@local.test / user@local.test, mật khẩu password123)');

        // 4 + 5. Sản phẩm và biến thể theo từng hãng (xem catalog.js)
        await applyCatalog({ Product, ProductVariant });
        const createdVariants = await ProductVariant.findAll({ order: [['id', 'ASC']] });
        console.log('✔ Đã tạo Products và Variants');

        // 6. Tạo Cart & Order mẫu cho User đầu tiên
        const firstUser = createdUsers[0];
        const cart = await Cart.create({ user_id: firstUser.id });
        await CartItem.create({
            cart_id: cart.id,
            variant_id: createdVariants[0].id,
            quantity: 1
        });

        const order = await Order.create({
            user_id: firstUser.id,
            total_price: createdVariants[1].price,
            status: 'confirmed',
            customer_name: `${firstUser.last_name} ${firstUser.first_name}`,
            phone_number: '0900000000',
            address: 'Địa chỉ mẫu, TP. Hồ Chí Minh'
        });
        await OrderItem.create({
            order_id: order.id,
            variant_id: createdVariants[1].id,
            quantity: 1,
            price: createdVariants[1].price
        });

        console.log('--- HOÀN TẤT SEEDING THÀNH CÔNG ---');
        process.exit(0);
    } catch (error) {
        await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
        console.error('✖ Lỗi Seeding:', error);
        process.exit(1);
    }
};

seedDatabase();