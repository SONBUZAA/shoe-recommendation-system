const crypto = require('crypto');
const qs = require('qs');
const getVnpayConfig = require('../config/vnpay');

// Cùng cách sắp xếp và mã hoá với order.service
const encode = (params) => Object.keys(params).sort()
    .map((key) => `${key}=${encodeURIComponent(params[key]).replace(/%20/g, '+')}`)
    .join('&');
const sign = (query, secret) => crypto.createHmac('sha512', secret).update(Buffer.from(query, 'utf-8')).digest('hex');

// Trang giả lập cổng thanh toán, chỉ hoạt động ở chế độ demo
module.exports = function vnpayDemo(req, res) {
    const config = getVnpayConfig();
    if (!config?.demo) return res.status(404).send('Not found');

    const { vnp_SecureHash: hash, ...params } = qs.parse(req.originalUrl.split('?')[1] || '');
    if (!hash || sign(encode(params), config.secretKey) !== hash) {
        return res.status(400).send('Chữ ký không hợp lệ');
    }

    const link = (code) => {
        const query = encode({ vnp_TxnRef: params.vnp_TxnRef, vnp_Amount: params.vnp_Amount, vnp_ResponseCode: code });
        return `${config.returnUrl}?${query}&vnp_SecureHash=${sign(query, config.secretKey)}`;
    };
    const amount = (Number(params.vnp_Amount) / 100).toLocaleString('vi-VN');
    const orderId = parseInt(params.vnp_TxnRef, 10);
    // </ trong JSON không được đóng thẻ script
    const urls = JSON.stringify({ ok: link('00'), cancel: link('24') }).replace(/</g, '\\u003c');

    res.send(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cổng thanh toán VNPAY (mô phỏng sandbox)</title>
<style>
*{box-sizing:border-box}body{margin:0;font-family:system-ui,Segoe UI,sans-serif;background:#eef3f9;color:#1b2a41}
.top{background:#fff;border-bottom:3px solid #0e4c92;padding:14px 20px;display:flex;justify-content:space-between;align-items:center}
.logo{font-weight:800;font-size:22px;color:#0e4c92}.logo b{color:#e30613}
.wrap{max-width:900px;margin:20px auto;padding:0 16px;display:grid;gap:16px;grid-template-columns:1fr 300px}
@media(max-width:760px){.wrap{grid-template-columns:1fr}}
.card{background:#fff;border-radius:10px;padding:20px;box-shadow:0 1px 4px #0001}
.warn{grid-column:1/-1;background:#fdf3ee;color:#99371e;padding:10px 14px;border-radius:8px;font-weight:700;font-size:14px}
h3{margin:0 0 12px}label{display:block;font-size:13px;margin:12px 0 4px;color:#51607a}
input{width:100%;padding:11px;border:1px solid #c5d0e0;border-radius:6px;font-size:15px}
button{width:100%;margin-top:16px;padding:13px;border:0;border-radius:6px;font-size:15px;font-weight:700;cursor:pointer}
.go{background:#0e4c92;color:#fff}.no{background:#fff;color:#51607a;border:1px solid #c5d0e0}
.bank{display:flex;align-items:center;gap:10px;border:2px solid #0e4c92;border-radius:8px;padding:10px 12px;font-weight:700;color:#0e4c92}
.err{color:#c0392b;font-size:13px;margin-top:10px;min-height:18px}
.hint{background:#f1f6ff;border:1px dashed #0e4c92;border-radius:8px;padding:10px;font-size:12.5px;margin-top:14px;line-height:1.6}
.row{display:flex;justify-content:space-between;margin:8px 0;font-size:14px}.sum{font-size:22px;font-weight:800;color:#e30613}
.hide{display:none}
</style>
<body>
<div class="top"><span class="logo">VN<b>PAY</b> <small style="font-weight:400;color:#51607a">Sandbox</small></span><span style="font-size:13px;color:#51607a">Đơn #${orderId}</span></div>
<div class="wrap">
<div class="warn">MÔ PHỎNG sandbox VNPAY chạy trên máy bạn: không phải VNPAY thật, không trừ tiền.</div>
<div class="card">
  <div id="s1">
    <h3>Thanh toán qua thẻ nội địa</h3>
    <div class="bank">NCB &nbsp;Ngân hàng Quốc Dân (thẻ thử nghiệm)</div>
    <label>Số thẻ</label><input id="no" inputmode="numeric" placeholder="9704 1985 2619 1432 198" autocomplete="off">
    <label>Tên chủ thẻ</label><input id="name" placeholder="NGUYEN VAN A" autocomplete="off">
    <label>Ngày phát hành</label><input id="date" placeholder="MM/YY" autocomplete="off">
    <div class="err" id="e1"></div>
    <button class="go" id="next">Tiếp tục</button>
    <button class="no" id="cancel">Huỷ giao dịch</button>
    <div class="hint"><b>Thẻ thử nghiệm của VNPAY sandbox</b><br>Số thẻ: 9704198526191432198<br>Tên: NGUYEN VAN A<br>Ngày phát hành: 07/15<br>Mã OTP: 123456<br><a href="#" id="fill">Điền sẵn giúp tôi</a></div>
  </div>
  <div id="s2" class="hide">
    <h3>Xác thực OTP</h3>
    <p style="font-size:14px;color:#51607a">Mã OTP đã được gửi tới số điện thoại đăng ký thẻ (thử nghiệm: 123456).</p>
    <label>Mã OTP</label><input id="otp" inputmode="numeric" maxlength="6" placeholder="123456" autocomplete="off">
    <div class="err" id="e2"></div>
    <button class="go" id="pay">Thanh toán</button>
    <button class="no" id="back">Quay lại</button>
  </div>
</div>
<div class="card">
  <h3>Thông tin đơn hàng</h3>
  <div class="row"><span>Mã đơn</span><b>#${orderId}</b></div>
  <div class="row"><span>Nhà cung cấp</span><b>LIU TIU DIU</b></div>
  <div class="row"><span>Số tiền</span><span class="sum">${amount} ₫</span></div>
</div>
</div>
<script>
const urls=${urls};const $=id=>document.getElementById(id);
$('fill').onclick=e=>{e.preventDefault();$('no').value='9704198526191432198';$('name').value='NGUYEN VAN A';$('date').value='07/15'};
$('next').onclick=()=>{
  const ok=$('no').value.replace(/\\s/g,'')==='9704198526191432198'&&$('name').value.trim().toUpperCase()==='NGUYEN VAN A'&&$('date').value.trim()==='07/15';
  $('e1').textContent=ok?'':'Thông tin thẻ không đúng. Dùng thẻ thử nghiệm bên dưới.';
  if(ok){$('s1').classList.add('hide');$('s2').classList.remove('hide');$('otp').focus()}
};
$('pay').onclick=()=>{
  if($('otp').value.trim()==='123456')location.href=urls.ok;else $('e2').textContent='Mã OTP không đúng.'
};
$('back').onclick=()=>{$('s2').classList.add('hide');$('s1').classList.remove('hide')};
$('cancel').onclick=()=>{location.href=urls.cancel};
</script>
</body></html>`);
};
