const { QueryTypes } = require('sequelize');
const sequelize = require('../config/database');

// Đơn được tính vào doanh thu: đã thanh toán hoặc đang/đã giao (không tính chờ xử lý, đã huỷ)
const REVENUE = "('paid','confirmed','shipped','delivered')";
const q = (sql, replacements = {}) => sequelize.query(sql, { replacements, type: QueryTypes.SELECT });

const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Không có kỳ trước để so sánh thì không hiện phần trăm (tránh số +100% gây hiểu nhầm)
const pct = (now, before) => (before ? Math.round(((now - before) / before) * 1000) / 10 : null);

async function overview(days = 30) {
    days = Math.min(Math.max(parseInt(days, 10) || 30, 7), 365);
    const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - (days - 1));
    const prevSince = new Date(since); prevSince.setDate(prevSince.getDate() - days);

    const [cur] = await q(`SELECT COUNT(*) orders, COALESCE(SUM(total_price),0) revenue
        FROM orders WHERE status IN ${REVENUE} AND created_at >= :since`, { since });
    const [prev] = await q(`SELECT COUNT(*) orders, COALESCE(SUM(total_price),0) revenue
        FROM orders WHERE status IN ${REVENUE} AND created_at >= :prevSince AND created_at < :since`, { prevSince, since });
    const [newUsers] = await q(`SELECT COUNT(*) n FROM users WHERE created_at >= :since`, { since });
    const [prevUsers] = await q(`SELECT COUNT(*) n FROM users WHERE created_at >= :prevSince AND created_at < :since`, { prevSince, since });

    const daily = await q(`SELECT DATE(created_at) d, COUNT(*) orders, COALESCE(SUM(total_price),0) revenue
        FROM orders WHERE status IN ${REVENUE} AND created_at >= :since GROUP BY DATE(created_at)`, { since });
    const byDay = new Map(daily.map((r) => [dayKey(new Date(r.d)), r]));
    const series = [];
    for (let i = 0; i < days; i++) {
        const d = new Date(since); d.setDate(since.getDate() + i);
        const r = byDay.get(dayKey(d));
        series.push({ date: dayKey(d), orders: Number(r?.orders || 0), revenue: Number(r?.revenue || 0) });
    }

    const statuses = await q(`SELECT status, COUNT(*) count FROM orders GROUP BY status`);
    const topProducts = await q(`SELECT p.id, p.name, p.image, SUM(oi.quantity) sold, SUM(oi.quantity * oi.price) revenue
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id AND o.status IN ${REVENUE} AND o.created_at >= :since
        JOIN product_variants v ON v.id = oi.variant_id
        JOIN products p ON p.id = v.product_id
        GROUP BY p.id, p.name, p.image ORDER BY sold DESC LIMIT 5`, { since });
    const lowStock = await q(`SELECT v.id, p.name, v.size, v.color, v.stock
        FROM product_variants v JOIN products p ON p.id = v.product_id
        WHERE v.stock <= 5 ORDER BY v.stock ASC, p.name LIMIT 8`);
    const [lowCount] = await q(`SELECT COUNT(*) n FROM product_variants WHERE stock <= 5`);
    const [pending] = await q(`SELECT COUNT(*) n FROM orders WHERE status IN ('pending','paid')`);
    const [reviews] = await q(`SELECT COUNT(*) n, COALESCE(AVG(rating),0) avg FROM reviews`);

    const revenue = Number(cur.revenue), prevRevenue = Number(prev.revenue);
    return {
        days,
        revenue, revenueTrend: pct(revenue, prevRevenue),
        orders: Number(cur.orders), ordersTrend: pct(Number(cur.orders), Number(prev.orders)),
        newCustomers: Number(newUsers.n), customersTrend: pct(Number(newUsers.n), Number(prevUsers.n)),
        avgOrder: cur.orders ? revenue / Number(cur.orders) : 0,
        awaitingOrders: Number(pending.n),
        reviewCount: Number(reviews.n), reviewAvg: Math.round(Number(reviews.avg) * 10) / 10,
        series,
        statuses: statuses.map((s) => ({ status: s.status, count: Number(s.count) })),
        topProducts: topProducts.map((p) => ({ ...p, sold: Number(p.sold), revenue: Number(p.revenue) })),
        lowStock, lowStockCount: Number(lowCount.n)
    };
}

// Danh sách đánh giá cho admin: lọc theo sao, từ khoá, phân trang
async function listReviews({ page = 1, limit = 10, rating, search } = {}) {
    page = Math.max(parseInt(page, 10) || 1, 1); limit = Math.min(parseInt(limit, 10) || 10, 50);
    const where = []; const rep = { limit, offset: (page - 1) * limit };
    if (rating && rating !== 'all') { where.push('r.rating = :rating'); rep.rating = parseInt(rating, 10); }
    if (search) {
        where.push('(r.comment LIKE :s OR p.name LIKE :s OR u.email LIKE :s OR u.first_name LIKE :s OR u.last_name LIKE :s)');
        rep.s = `%${search}%`;
    }
    const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const from = `FROM reviews r JOIN products p ON p.id = r.product_id JOIN users u ON u.id = r.user_id ${w}`;
    const [{ total }] = await q(`SELECT COUNT(*) total ${from}`, rep);
    const rows = await q(`SELECT r.id, r.rating, r.comment, r.images, r.tags, r.anonymous, r.variant_label, r.created_at,
        p.id product_id, p.name product_name, u.email, u.first_name, u.last_name ${from}
        ORDER BY r.created_at DESC LIMIT :limit OFFSET :offset`, rep);
    const parse = (s) => { try { return JSON.parse(s) ?? []; } catch { return []; } };
    return {
        total: Number(total), page, limit, pages: Math.max(Math.ceil(Number(total) / limit), 1),
        items: rows.map((r) => ({ ...r, images: parse(r.images), tags: parse(r.tags), anonymous: !!r.anonymous }))
    };
}

const csvCell = (v) => {
    let s = v instanceof Date ? v.toISOString() : String(v ?? '');
    if (/^[=+\-@]/.test(s)) s = `'${s}`; // chặn công thức Excel
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const toCsv = (header, rows) => '﻿' + [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');

async function ordersCsv({ status } = {}) {
    const rows = await q(`SELECT o.id, o.created_at, o.customer_name, o.phone_number, u.email, o.address,
        o.payment_method, o.status, o.total_price, o.tracking_code
        FROM orders o LEFT JOIN users u ON u.id = o.user_id
        ${status && status !== 'all' ? 'WHERE o.status = :status' : ''} ORDER BY o.id DESC`, { status });
    return toCsv(
        ['Mã đơn', 'Ngày tạo', 'Khách hàng', 'Điện thoại', 'Email', 'Địa chỉ', 'Thanh toán', 'Trạng thái', 'Tổng tiền (VND)', 'Mã vận đơn'],
        rows.map((r) => [r.id, r.created_at, r.customer_name, r.phone_number, r.email, r.address, r.payment_method, r.status, Math.round(Number(r.total_price) * 1000), r.tracking_code])
    );
}

async function productsCsv() {
    const rows = await q(`SELECT p.id, p.name, v.size, v.color, v.price, v.stock
        FROM products p LEFT JOIN product_variants v ON v.product_id = p.id ORDER BY p.id, v.size`);
    return toCsv(['Mã SP', 'Tên', 'Size', 'Màu', 'Giá (VND)', 'Tồn kho'],
        rows.map((r) => [r.id, r.name, r.size, r.color, r.price == null ? '' : Math.round(Number(r.price) * 1000), r.stock]));
}

async function subscribersCsv() {
    const rows = await q('SELECT email, created_at FROM subscribers ORDER BY id DESC');
    return toCsv(['Email', 'Ngày đăng ký'], rows.map((r) => [r.email, r.created_at]));
}

module.exports = { overview, listReviews, ordersCsv, productsCsv, subscribersCsv };
