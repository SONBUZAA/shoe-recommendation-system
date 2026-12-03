// Chỉ cho phép admin. Phải đặt sau authMiddleware. Mọi thao tác ghi của admin được lưu vào nhật ký kiểm toán.
module.exports = function adminMiddleware(req, res, next) {
    if (req.user?.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Bạn không có quyền thực hiện thao tác này' });
    }
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
        const entry = { user_id: req.user.id, email: req.user.email, method: req.method, ip: req.ip };
        res.on('finish', () => {
            const { AuditLog } = require('../models');
            // path đã bỏ chuỗi truy vấn để không lưu dữ liệu nhạy cảm; lỗi ghi nhật ký không được làm hỏng yêu cầu
            AuditLog.create({ ...entry, path: (req.baseUrl + req.path).slice(0, 255), status: res.statusCode })
                .catch((e) => console.error('Không ghi được nhật ký kiểm toán:', e.message));
        });
    }
    next();
};
