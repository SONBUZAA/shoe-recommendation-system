const nodemailer = require('nodemailer');

// Cấu hình trong .env: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM (tuỳ chọn)
const mailEnabled = () => Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);

let transporter;
function getTransporter() {
    if (!transporter) {
        const port = Number(process.env.SMTP_PORT) || 587;
        transporter = nodemailer.createTransport({
            host: process.env.SMTP_HOST,
            port,
            secure: port === 465,
            auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        });
    }
    return transporter;
}

// Tên miền dành riêng để thử (RFC 2606), không bao giờ nhận được thư: bỏ qua để Gmail không gửi thư báo lỗi
const RESERVED = /\.(test|local|example|invalid|localhost)$/i;

async function sendMail({ to, subject, text, html }) {
    if (RESERVED.test(String(to).split('@')[1] || '')) {
        console.log(`[email] bỏ qua địa chỉ thử ${to}: ${subject}`);
        return;
    }
    const from = process.env.MAIL_FROM || `LIU TIU DIU <${process.env.SMTP_USER}>`;
    try {
        await getTransporter().sendMail({ from, to, subject, text, html });
    } catch (err) {
        console.error('Gửi email thất bại:', err.message);
        throw new Error('Không gửi được email, vui lòng thử lại sau');
    }
}

module.exports = { sendMail, mailEnabled };
