const crypto = require('crypto');
const User = require('../models/user.model');
const { hashPassword } = require('../utils/hash');
const { passwordProblem } = require('../utils/password');
const { sendMail, mailEnabled } = require('../utils/mailer');

const TTL = 15 * 60 * 1000;      // mã có hiệu lực 15 phút
const RESEND_AFTER = 60 * 1000;  // mỗi email chỉ xin mã 1 lần/phút
const MAX_TRIES = 5;             // sai 5 lần thì mã bị huỷ

// Lưu trong bộ nhớ: email -> { hash, expires, sentAt, tries }. Khởi động lại server thì mã cũ hết hiệu lực.
const codes = new Map();
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const normalize = (email) => String(email || '').trim().toLowerCase();
// Chỉ trả mã trực tiếp khi chủ động bật ALLOW_DEV_CODES=true (chạy thử trên máy, chưa có email). Mặc định không bao giờ lộ mã
const devMode = () => process.env.ALLOW_DEV_CODES === 'true' && process.env.NODE_ENV !== 'production';
// Giới hạn xin mã tính cho mọi email (kể cả chưa đăng ký) để không lộ email nào có tài khoản
const asked = new Map();

async function requestReset(rawEmail) {
    const email = normalize(rawEmail);
    if (!email) throw new Error('Vui lòng nhập email');
    if (!mailEnabled() && !devMode()) throw new Error('Cửa hàng chưa cấu hình gửi email, vui lòng liên hệ quản trị viên');

    const lastAsk = asked.get(email);
    if (lastAsk && Date.now() - lastAsk < RESEND_AFTER) {
        throw new Error('Bạn vừa yêu cầu mã, vui lòng đợi 1 phút rồi thử lại');
    }
    asked.set(email, Date.now());
    if (asked.size > 5000) asked.clear();

    const user = await User.findOne({ where: { email } });
    // Không cho biết email có tồn tại hay không
    const result = { message: 'Nếu email đã đăng ký, mã xác nhận sẽ được gửi tới hộp thư trong ít phút.' };
    if (!user || !user.is_active) return result;

    const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
    codes.set(email, { hash: sha(code), expires: Date.now() + TTL, sentAt: Date.now(), tries: 0 });

    if (mailEnabled()) {
        await sendMail({
            to: email,
            subject: 'Mã đặt lại mật khẩu LIU TIU DIU',
            text: `Mã đặt lại mật khẩu của bạn là ${code}. Mã có hiệu lực trong 15 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.`,
            html: `<p>Mã đặt lại mật khẩu của bạn là:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>Mã có hiệu lực trong 15 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>`
        });
    } else {
        // Chưa cấu hình email và đang chạy trên máy: trả mã về để thử
        console.log(`[quên mật khẩu] mã cho ${email}: ${code}`);
        result.devCode = code;
        result.message = 'Chế độ thử trên máy (chưa cấu hình email): mã xác nhận hiện ngay bên dưới.';
    }
    return result;
}

async function resetPassword(rawEmail, code, newPassword) {
    const email = normalize(rawEmail);
    if (!email || !code || !newPassword) throw new Error('Vui lòng nhập đủ email, mã và mật khẩu mới');
    const problem = passwordProblem(String(newPassword));
    if (problem) throw new Error(problem);

    const entry = codes.get(email);
    if (!entry || entry.expires < Date.now()) {
        codes.delete(email);
        throw new Error('Mã đã hết hạn hoặc không tồn tại, vui lòng gửi lại mã');
    }
    if (entry.hash !== sha(String(code).trim())) {
        entry.tries += 1;
        if (entry.tries >= MAX_TRIES) {
            codes.delete(email);
            throw new Error('Sai mã quá nhiều lần, vui lòng gửi lại mã mới');
        }
        throw new Error(`Mã không đúng, còn ${MAX_TRIES - entry.tries} lần thử`);
    }

    const user = await User.findOne({ where: { email } });
    if (!user) throw new Error('Tài khoản không tồn tại');
    await user.update({ password: await hashPassword(String(newPassword)), password_changed_at: new Date() });
    codes.delete(email);
    return { message: 'Đặt lại mật khẩu thành công, mời bạn đăng nhập' };
}

module.exports = { requestReset, resetPassword };
