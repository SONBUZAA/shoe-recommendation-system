const AuthService = require('../services/auth.service');
const PasswordReset = require('../services/passwordReset.service');
const { setSession, clearSession } = require('../utils/session');

class AuthController {
    async login(req, res) {
        try {
            const { email, password } = req.body;
            const { user, token } = await AuthService.login(email, password);
            setSession(res, token);
            res.status(200).json({
                success: true,
                message: 'Đăng nhập thành công',
                // Trình duyệt chỉ nhận cookie HttpOnly. Chỉ công cụ ngoài trình duyệt (không có Origin) mới nhận thêm token trong nội dung trả về
                ...(req.headers.origin ? {} : { token }),
                user
            })
        } catch (error) {
            res.status(401).json({
                success: false,
                message: error.message
            });
        }
    }

    async logout(req, res) {
        clearSession(res);
        res.json({ success: true, message: 'Đã đăng xuất' });
    }

    async register(req, res) {
        try {
            const data = await AuthService.register(req.body);
            res.status(201).json({
                success: true,
                message: 'Đăng ký thành công',
                data
            });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }

    async forgotPassword(req, res) {
        try {
            const data = await PasswordReset.requestReset(req.body.email);
            res.json({ success: true, ...data });
        } catch (error) {
            res.status(400).json({ success: false, message: error.message });
        }
    }

    async resetPassword(req, res) {
        try {
            const { email, code, password } = req.body;
            const data = await PasswordReset.resetPassword(email, code, password);
            res.json({ success: true, ...data });
        } catch (error) {
            res.status(400).json({ success: false, message: error.message });
        }
    }

    async updateProfile(req, res) {
        try {
            const userId = req.user.id; // Lấy từ authMiddleware
            const file = req.file;      // Lấy từ multer

            const updatedUser = await AuthService.updateProfile(userId, req.body, file);

            res.status(200).json({
                success: true,
                message: 'Cập nhật hồ sơ thành công',
                user: updatedUser
            });
        } catch (error) {
            res.status(400).json({
                success: false,
                message: error.message
            });
        }
    }
}

module.exports = new AuthController();