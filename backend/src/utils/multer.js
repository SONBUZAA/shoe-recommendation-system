const multer = require('multer');
const path = require('path');
const { generateSlug } = require('../utils/slugify');
const imageGuard = require('./imageGuard');

const uploadPath = path.join(__dirname, '..', 'uploads');

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadPath);
    },
    filename: (req, file, cb) => {
        // Phần mở rộng lấy theo loại ảnh đã kiểm tra, không dùng đuôi do client tự đặt (chặn tải lên .html, .svg, .js...)
        const ext = file.mimetype === 'image/png' ? '.png' : '.jpg';
        const base = path.basename(file.originalname, path.extname(file.originalname));
        const cleanName = generateSlug(base);

        const now = new Date();
        const day = String(now.getDate()).padStart(2, '0');
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const year = now.getFullYear();
        const randomStr = Math.random().toString(36).substring(2, 8);

        const dateStr = `${day}-${month}-${year}`;
        const uniqueName = `${dateStr}-${randomStr}-${cleanName}${ext}`;

        cb(null, uniqueName);
    }
});

const fileFilter = (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg'];
    if (allowedTypes.includes(file.mimetype) && /\.(jpe?g|png)$/i.test(file.originalname)) {
        cb(null, true);
    } else {
        cb(new Error('Only JPEG/PNG/JPG files are allowed'), false);
    }
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024
    }
});

// Mỗi lệnh nhận file đều chạy thêm bước kiểm tra nội dung ảnh thật
const withGuard = (middleware) => (req, res, next) => middleware(req, res, (err) => (err ? next(err) : imageGuard(req, res, next)));
module.exports = {
    single: (...args) => withGuard(upload.single(...args)),
    array: (...args) => withGuard(upload.array(...args))
};
