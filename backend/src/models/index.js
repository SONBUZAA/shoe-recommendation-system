const sequelize = require('../config/database');
const Role = require('./role.model');
const User = require('./user.model');
const Product = require('./product.model');
const ProductVariant = require('./product_variant.model'); // Kiểm tra lại tên file có dấu _ không
const Cart = require('./cart.model');
const CartItem = require('./cart_item.model');
const Order = require('./order.model');
const OrderItem = require('./order_item.model');
const UserBehavior = require('./userBehavior.model');
const Review = require('./review.model');
const Coupon = require('./coupon.model');
const Address = require('./address.model');
const Subscriber = require('./subscriber.model');
const AuditLog = require('./auditLog.model');
const initRelationships = require('./initRelationships');

const db = {
    Role,
    User,
    Product,
    ProductVariant,
    Cart,
    CartItem,
    Order,
    OrderItem,
    UserBehavior,
    Review,
    Coupon,
    Address,
    Subscriber,
    AuditLog,
    sequelize
};

// Khởi tạo các quan hệ
initRelationships(db);

module.exports = db;