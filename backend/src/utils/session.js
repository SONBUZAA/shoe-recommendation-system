// Phiên đăng nhập bằng cookie HttpOnly: JavaScript trên trang không đọc được token, nên lỗ hổng XSS không lấy cắp được phiên
const COOKIE = 'ltd_session';
const MAX_AGE = 24 * 60 * 60 * 1000; // khớp hạn 1 ngày của JWT

const cookieOptions = () => ({
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production', // production chạy HTTPS
    path: '/'
});

const setSession = (res, token) => res.cookie(COOKIE, token, { ...cookieOptions(), maxAge: MAX_AGE });
const clearSession = (res) => res.clearCookie(COOKIE, cookieOptions());

function readCookie(req, name) {
    const raw = req.headers.cookie;
    if (!raw) return null;
    for (const part of raw.split(';')) {
        const i = part.indexOf('=');
        if (i > 0 && part.slice(0, i).trim() === name) {
            try { return decodeURIComponent(part.slice(i + 1).trim()); } catch { return null; }
        }
    }
    return null;
}

// Lấy token: ưu tiên cookie, nếu không có thì dùng header Authorization (cho công cụ và script gọi API)
function readToken(req) {
    const fromCookie = readCookie(req, COOKIE);
    if (fromCookie) return { token: fromCookie, fromCookie: true };
    const header = req.headers.authorization;
    if (header && header.startsWith('Bearer ')) return { token: header.slice(7), fromCookie: false };
    return { token: null, fromCookie: false };
}

module.exports = { setSession, clearSession, readToken };
