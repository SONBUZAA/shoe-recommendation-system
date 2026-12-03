const fs = require('fs');
const path = require('path');
const { Order, OrderItem, ProductVariant, Product, User } = require('../models');
const { sendMail, mailEnabled } = require('../utils/mailer');
const { colorName } = require('./ai/filters');

const SHOP = 'LIU TIU DIU';
const SITE = process.env.CLIENT_URL || 'http://localhost:5173';
// Chưa cấu hình email thì lưu thư ra đây để xem thử (đã nằm trong .gitignore)
const PREVIEW_DIR = path.join(__dirname, '..', '..', 'mail-previews');

// Giá trong DB tính theo nghìn đồng
const money = (thousands) => `${Math.round(Number(thousands) * 1000).toLocaleString('vi-VN')} ₫`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const fmtTime = (d) => new Date(d).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

// Nội dung riêng cho từng loại thư
const KINDS = {
    placed: {
        subject: (o) => `${SHOP}: xác nhận đơn hàng #${o.id}`,
        heading: 'Cảm ơn bạn đã đặt hàng!',
        intro: (o, date) => `Đơn hàng <b>#${o.id}</b> đặt lúc ${esc(date)} đã được ghi nhận.`,
        introText: (o, date) => `Đơn hàng #${o.id} đặt lúc ${date} đã được ghi nhận.`
    },
    shipped: {
        subject: (o) => `${SHOP}: đơn hàng #${o.id} đang được giao`,
        heading: 'Đơn hàng đang trên đường tới bạn 🚚',
        intro: (o) => `Đơn hàng <b>#${o.id}</b> đã giao cho đơn vị vận chuyển lúc ${esc(fmtTime(o.shipped_at))}. Mã vận đơn: <b>${esc(o.tracking_code)}</b>. Dự kiến giao trong 1-3 ngày, vui lòng để ý điện thoại.`,
        introText: (o) => `Đơn hàng #${o.id} đã giao cho đơn vị vận chuyển lúc ${fmtTime(o.shipped_at)}. Mã vận đơn: ${o.tracking_code}. Dự kiến giao trong 1-3 ngày.`
    },
    delivered: {
        subject: (o) => `${SHOP}: đơn hàng #${o.id} đã giao thành công`,
        heading: 'Giao hàng thành công 🎉',
        intro: (o) => `Đơn hàng <b>#${o.id}</b> đã giao tới bạn lúc ${esc(fmtTime(o.delivered_at))}. Chúc bạn đi giày thật êm! Nếu cần đổi size, bạn có 7 ngày để liên hệ cửa hàng.`,
        introText: (o) => `Đơn hàng #${o.id} đã giao tới bạn lúc ${fmtTime(o.delivered_at)}. Chúc bạn đi giày thật êm!`
    }
};

function buildMail(order, kind = 'placed') {
    const k = KINDS[kind] || KINDS.placed;
    const paid = order.payment_method === 'VNPAY' || kind === 'delivered';
    const items = order.items.map((item) => ({
        name: item.variant?.product?.name || 'Sản phẩm',
        detail: [item.variant?.size && `Size ${item.variant.size}`, item.variant?.color && colorName(item.variant.color)].filter(Boolean).join(' · '),
        quantity: item.quantity,
        price: item.price
    }));
    const date = new Date(order.created_at || order.createdAt || Date.now()).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });
    const status = order.payment_method === 'VNPAY'
        ? 'Đã thanh toán qua VNPAY'
        : kind === 'delivered' ? 'Đã thu tiền khi nhận hàng (COD)' : 'Thanh toán khi nhận hàng (COD)';
    const subject = k.subject(order);

    const text = [
        `Xin chào ${order.customer_name},`,
        k.introText(order, date),
        status,
        '',
        ...items.map((i) => `- ${i.name} (${i.detail}) x${i.quantity}: ${money(i.price * i.quantity)}`),
        '',
        `Tổng cộng: ${money(order.total_price)}`,
        `Giao tới: ${order.customer_name}, ${order.phone_number}, ${order.address}`,
        order.note ? `Ghi chú: ${order.note}` : '',
        '',
        `Theo dõi đơn: ${SITE}/my-orders`
    ].filter((line) => line !== null).join('\n');

    const rows = items.map((i) => `
<tr>
  <td style="padding:10px 0;border-bottom:1px solid #eee"><b>${esc(i.name)}</b><br><span style="color:#777;font-size:13px">${esc(i.detail)} · SL ${i.quantity}</span></td>
  <td style="padding:10px 0;border-bottom:1px solid #eee;text-align:right;white-space:nowrap">${money(i.price * i.quantity)}</td>
</tr>`).join('');

    const html = `<!doctype html><html lang="vi"><meta charset="utf-8">
<body style="margin:0;background:#f5f3f8;font-family:Segoe UI,Arial,sans-serif;color:#1f1d2b">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
  <div style="background:linear-gradient(135deg,#c026d3,#f97316);color:#fff;border-radius:14px 14px 0 0;padding:22px 24px">
    <div style="font-size:22px;font-weight:800;letter-spacing:1px">${SHOP}</div>
    <div style="margin-top:6px;font-size:15px">${k.heading}</div>
  </div>
  <div style="background:#fff;border-radius:0 0 14px 14px;padding:24px">
    <p style="margin:0 0 6px">Xin chào <b>${esc(order.customer_name)}</b>,</p>
    <p style="margin:0 0 18px;color:#555;line-height:1.6">${k.intro(order, date)}</p>
    <p style="display:inline-block;margin:0 0 18px;padding:6px 12px;border-radius:999px;font-size:13px;font-weight:700;${paid ? 'background:#dcfce7;color:#166534' : 'background:#fef3c7;color:#92400e'}">${status}</p>
    <table style="width:100%;border-collapse:collapse;font-size:14px">${rows}
      <tr><td style="padding:14px 0 0;font-weight:700">Tổng cộng</td><td style="padding:14px 0 0;text-align:right;font-size:18px;font-weight:800;color:#c026d3">${money(order.total_price)}</td></tr>
    </table>
    <div style="margin-top:20px;padding:14px;background:#faf7fc;border-radius:10px;font-size:14px;line-height:1.6">
      <b>Giao tới</b><br>${esc(order.customer_name)} · ${esc(order.phone_number)}<br>${esc(order.address)}
      ${order.note ? `<br><span style="color:#777">Ghi chú: ${esc(order.note)}</span>` : ''}
    </div>
    <p style="text-align:center;margin:24px 0 4px"><a href="${SITE}/my-orders" style="display:inline-block;background:#c026d3;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700">Theo dõi đơn hàng</a></p>
  </div>
  <p style="text-align:center;color:#999;font-size:12px;margin-top:14px">Email tự động từ ${SHOP}, vui lòng không trả lời thư này.</p>
</div></body></html>`;

    return { subject, text, html };
}

// Gửi email về đơn hàng (placed | shipped | delivered). Không ném lỗi: gửi thư hỏng không được làm hỏng việc đặt hàng.
async function sendOrderEmail(orderId, kind = 'placed') {
    try {
        const order = await Order.findByPk(orderId, {
            include: [
                { model: User, as: 'user', attributes: ['email'] },
                { model: OrderItem, as: 'items', include: [{ model: ProductVariant, as: 'variant', attributes: ['size', 'color'], include: [{ model: Product, as: 'product', attributes: ['name'] }] }] }
            ]
        });
        const to = order?.user?.email;
        if (!to) return;

        const mail = buildMail(order, kind);
        if (mailEnabled()) {
            await sendMail({ to, ...mail });
            console.log(`[email đơn hàng] đã gửi thư "${kind}" đơn #${order.id} tới ${to}`);
        } else {
            fs.mkdirSync(PREVIEW_DIR, { recursive: true });
            const file = path.join(PREVIEW_DIR, `don-${order.id}-${kind}.html`);
            fs.writeFileSync(file, mail.html);
            console.log(`[email đơn hàng] chưa cấu hình SMTP, lưu bản xem thử: ${file}`);
        }
    } catch (err) {
        console.error(`[email đơn hàng] lỗi với đơn #${orderId}:`, err.message);
    }
}

// Gửi thư khi trạng thái thực sự đổi sang đang giao / đã giao
function notifyStatusChange(orderId, before, after) {
    if (before !== after && (after === 'shipped' || after === 'delivered')) sendOrderEmail(orderId, after);
}

module.exports = { sendOrderEmail, notifyStatusChange, buildMail };
