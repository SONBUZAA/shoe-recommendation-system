const express = require('express');
const path = require('path');
const morgan = require('morgan');
const cors = require('cors');
const api = require('./src/routes/index');
const { corsOptions, securityHeaders, rateLimit } = require('./src/middlewares/security');
const app = express();

app.disable('x-powered-by');

// Middleware
app.use(securityHeaders);
app.use(cors(corsOptions));
app.use(express.json({ limit: '200kb' }));
app.use(express.urlencoded({ extended: true, limit: '200kb' }));
app.use(morgan('dev'));

// Ảnh tải lên: chỉ phục vụ JPG/PNG, không cho trình duyệt đoán kiểu nội dung, cho phép web cửa hàng hiển thị
app.use('/uploads', (req, res, next) => (/\.(jpe?g|png)$/i.test(req.path) ? next() : res.status(404).end()));
app.use('/uploads', express.static(path.join(__dirname, 'src', 'uploads'), {
    maxAge: '7d',
    dotfiles: 'deny',
    index: false,
    setHeaders: (res) => {
        res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
        res.setHeader('X-Content-Type-Options', 'nosniff');
    }
}));

// Giới hạn chung cho toàn bộ API, các chức năng nhạy cảm có giới hạn riêng chặt hơn ở routes
app.use('/api', rateLimit({ windowMs: 60_000, max: 600 }));
app.use('/api', api);
app.use('/api', (req, res) => res.status(404).json({ success: false, message: 'Không tìm thấy đường dẫn' }));

// Test route
app.get('/', (req, res) => {
    res.send('Hello world');
});

// Lỗi (ví dụ upload sai định dạng) trả về JSON. Lỗi hệ thống không lộ chi tiết ra ngoài
app.use((err, req, res, next) => {
    console.error(err);
    const status = err.status || err.statusCode || 400;
    const message = status >= 500 ? 'Lỗi máy chủ, vui lòng thử lại sau' : err.message;
    res.status(status).json({ success: false, message });
});

module.exports = app;
