// Model nhỏ hay bịa, nên những chỗ cần đúng được xử lý bằng code.
const plain = (text) => String(text).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

// Chỉ gồm những gì web đang công bố. Đổi chính sách trên giao diện thì sửa cả ở đây.
const POLICIES = [
    { test: /doi tra|doi size|doi hang|tra hang|hoan tien/, answer: 'Cửa hàng đổi size trong 7 ngày.' },
    { test: /bao hanh/, answer: 'Giày được bảo hành 12 tháng.' },
    { test: /giao hang|van chuyen|phi ship|\bship\b/, answer: 'Miễn phí giao hàng cho đơn từ 2 triệu đồng, đơn dưới 2 triệu phí giao hàng 30.000đ.' },
    { test: /thanh toan|tra gop|chuyen khoan|\bcod\b|vnpay/, answer: 'Bạn có thể trả tiền khi nhận hàng (COD) hoặc thanh toán qua VNPAY.' },
    { test: /dia chi|cua hang o dau|gio mo cua|hotline|so dien thoai/, answer: 'Mình chưa có thông tin về địa chỉ, giờ mở cửa hay số điện thoại.' }
];

function policyAnswer(question) {
    const text = plain(question);
    const found = POLICIES.filter((p) => p.test.test(text)).map((p) => p.answer);
    return found.length ? `${found.join(' ')} Chi tiết khác ngoài thông tin này mình chưa có.` : null;
}

// Những điều chỉ được viết khi người bán đã ghi trong GHI CHÚ
const CLAIMS = ['chất liệu', 'da thật', 'da lộn', 'vải', 'lưới', 'mesh', 'canvas', 'cao su', 'đệm', 'foam', 'công nghệ',
    'sản xuất', 'xuất xứ', 'chống nước', 'chống trượt', 'bám', 'thoáng khí', 'giảm đau', 'giảm chấn', 'bảo hành', 'giá', 'khuyến mãi', 'chính hãng'];
const FOREIGN_SCRIPT = /[぀-ヿ㐀-鿿가-힯Ѐ-ӿ฀-๿]/;

const hasPhrase = (text, phrase) => new RegExp(`(^|[^\\p{L}])${phrase}($|[^\\p{L}])`, 'u').test(text);

function cleanDescription(text, notes = '') {
    const source = notes.toLowerCase().normalize('NFC');
    return String(text)
        .replace(/^\s*mô tả( sản phẩm)?\s*:\s*/i, '')
        .split(/(?<=[.!?])\s+/)
        .filter((sentence) => {
            const lower = sentence.toLowerCase().normalize('NFC');
            return !FOREIGN_SCRIPT.test(sentence) && CLAIMS.every((claim) => !hasPhrase(lower, claim) || source.includes(claim));
        })
        .join(' ')
        .trim();
}

// Từ quá chung, không đủ để xác định một dòng giày
const GENERIC = new Set(['giay', 'doi', 'air', 'low', 'high', 'mid', 'classic', 'retro', 'one', 'cloud', 'pro', 'max', 'gel', 'wave', 'running', 'runner', 'boost']);

// Tìm tên dòng giày khách gõ (ví dụ "samba", "air force") trong tên sản phẩm
function modelFromQuery(query, productNames, brandNames) {
    const words = plain(query).split(/[^a-z0-9]+/).filter(Boolean);
    // Cả tên hãng và từng từ trong tên hãng (new, balance)
    const brands = new Set(brandNames.flatMap((b) => [plain(b), ...plain(b).split(/[^a-z0-9]+/)]));
    const names = productNames.map((n) => ` ${plain(n).replace(/[^a-z0-9]+/g, ' ')} `);
    for (let size = 3; size >= 1; size -= 1) {
        for (let i = 0; i + size <= words.length; i += 1) {
            const phrase = words.slice(i, i + size).join(' ');
            if (brands.has(phrase)) continue;
            if (size === 1 && (phrase.length < 4 || GENERIC.has(phrase) || /^\d+$/.test(phrase))) continue;
            // Cụm nhiều từ phải có ít nhất một từ riêng
            if (size > 1 && words.slice(i, i + size).every((w) => brands.has(w) || /^\d+$/.test(w))) continue;
            if (names.some((n) => n.includes(` ${phrase} `))) return phrase;
        }
    }
    return undefined;
}

module.exports = { policyAnswer, cleanDescription, modelFromQuery };
