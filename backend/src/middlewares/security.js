// Các lớp bảo vệ dùng chung: tiêu đề bảo mật, CORS giới hạn nguồn, giới hạn số lần gọi (chống dò mật khẩu, spam)

const clientOrigins = () => String(process.env.CLIENT_URL || 'http://localhost:5173,http://127.0.0.1:5173')
    .split(',').map((s) => s.trim().replace(/\/$/, '')).filter(Boolean);

// Chỉ trình duyệt từ các địa chỉ web của cửa hàng được gọi API. Lệnh gọi không có Origin (curl, server khác) vẫn đi qua
const corsOptions = {
    origin(origin, cb) {
        if (!origin || clientOrigins().includes(origin)) return cb(null, true);
        return cb(null, false);
    },
    credentials: true, // cho phép trình duyệt gửi cookie phiên
    maxAge: 600
};

function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    // API chỉ trả JSON nên không cho nhúng bất kỳ nội dung nào
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    if (process.env.NODE_ENV === 'production') res.setHeader('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
    next();
}

// Giới hạn theo cửa sổ trượt, lưu trong bộ nhớ (đủ cho một máy chủ). key(req) quyết định đếm theo ai
function rateLimit({ windowMs, max, key = (req) => req.ip, message = 'Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút' }) {
    const hits = new Map();
    setInterval(() => {
        const now = Date.now();
        for (const [k, list] of hits) {
            const fresh = list.filter((t) => now - t < windowMs);
            if (fresh.length) hits.set(k, fresh); else hits.delete(k);
        }
    }, Math.max(windowMs, 60_000)).unref();

    return (req, res, next) => {
        const k = String(key(req));
        const now = Date.now();
        const list = (hits.get(k) || []).filter((t) => now - t < windowMs);
        if (list.length >= max) {
            res.setHeader('Retry-After', Math.ceil((list[0] + windowMs - now) / 1000));
            return res.status(429).json({ success: false, message });
        }
        list.push(now);
        hits.set(k, list);
        next();
    };
}

// Chống CSRF cho phiên bằng cookie: yêu cầu ghi dữ liệu phải đến từ web của cửa hàng (Origin hoặc Referer khớp CLIENT_URL)
function sameOriginOnly(req) {
    const origin = req.headers.origin || (req.headers.referer ? new URL(req.headers.referer, 'http://x').origin : null);
    return Boolean(origin) && clientOrigins().includes(origin.replace(/\/$/, ''));
}

module.exports = { corsOptions, securityHeaders, rateLimit, sameOriginOnly, clientOrigins };
