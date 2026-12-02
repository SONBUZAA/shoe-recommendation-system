// Đọc điều kiện lọc từ câu tiếng Việt. Giá tính theo nghìn đồng như trong database.
const BRAND_WORDS = {
    Nike: ['nike', 'jordan'],
    Adidas: ['adidas', 'yeezy', 'ba soc', '3 soc'],
    Vans: ['vans'],
    Converse: ['converse', 'chuck'],
    Puma: ['puma'],
    'New Balance': ['new balance', 'nb'],
    Asics: ['asics'],
    'Onitsuka Tiger': ['onitsuka'],
    Reebok: ['reebok'],
    Saucony: ['saucony'],
    Hoka: ['hoka'],
    On: ['on cloud', 'on running'],
    Salomon: ['salomon'],
    Brooks: ['brooks'],
    Mizuno: ['mizuno'],
    Timberland: ['timberland'],
    'Dr. Martens': ['martens', 'dr martens'],
    Birkenstock: ['birkenstock'],
    Diadora: ['diadora'],
    Karhu: ['karhu'],
    Balenciaga: ['balenciaga'],
    Skechers: ['skechers']
};

// Mã màu trong catalog -> tên màu
const COLOR_OF_HEX = {
    '#202020': 'đen', '#111111': 'đen', '#1b1b1d': 'đen', '#1c1c1c': 'đen',
    '#ffffff': 'trắng', '#f4f1ea': 'trắng', '#f1efe9': 'trắng', '#e8e6e0': 'trắng',
    '#f3ead8': 'kem', '#e9e2d0': 'kem', '#b9ae97': 'be',
    '#b3241f': 'đỏ', '#8c1c2b': 'đỏ', '#d6453d': 'đỏ',
    '#23472f': 'xanh lá', '#2f6b45': 'xanh lá',
    '#1f3a68': 'xanh dương', '#27304a': 'xanh dương', '#14213d': 'xanh dương',
    '#8a8d90': 'xám', '#7a4a2b': 'nâu', '#e0457b': 'hồng', '#e0b020': 'vàng'
};
const colorName = (value) => COLOR_OF_HEX[String(value).toLowerCase()] || String(value);

// So khớp có dấu để "đỏ" không bị nhầm với "đồ", "be" với "bé"
const COLOR_WORDS = {
    'đen': ['đen', 'màu den'],
    'trắng': ['trắng', 'màu trang'],
    'kem': ['kem', 'màu sữa'],
    'be': ['màu be', 'beige'],
    'đỏ': ['đỏ', 'màu do'],
    'xanh lá': ['xanh lá', 'xanh rêu'],
    'xanh dương': ['xanh dương', 'xanh navy', 'navy', 'xanh biển', 'xanh da trời'],
    'xanh': ['xanh'],
    'xám': ['xám', 'màu ghi'],
    'nâu': ['nâu'],
    'hồng': ['hồng'],
    'vàng': ['vàng']
};

const plain = (text) => text.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const hasWord = (text, word) => new RegExp(`(^|[^\\p{L}\\p{N}])${word}($|[^\\p{L}\\p{N}])`, 'u').test(text);

const MONEY = '(\\d+(?:[.,]\\d+)*)\\s*(trieu|tr|cu|nghin|ngan|k|dong|vnd|d)?(?![a-z])(\\s*ruoi|\\d)?';

// "2 triệu", "1tr5", "1,5 triệu", "800k", "2.000.000" -> nghìn đồng
function toThousands(number, unit, tail) {
    if (['trieu', 'tr', 'cu'].includes(unit)) {
        let value = parseFloat(number.replace(',', '.'));
        if (tail) value += /ruoi/.test(tail) ? 0.5 : Number(tail) / 10;
        return Math.round(value * 1000);
    }
    const digits = Number(number.replace(/[.,]/g, ''));
    if (['nghin', 'ngan', 'k'].includes(unit)) return digits;
    return digits >= 100000 ? Math.round(digits / 1000) : null; // số trần chỉ là giá khi đủ lớn
}

function parsePrice(text) {
    const range = text.match(new RegExp(`${MONEY}\\s*(?:-|den|toi)\\s*${MONEY}`));
    if (range) {
        const min = toThousands(range[1], range[2] || range[5], range[3]?.trim());
        const max = toThousands(range[4], range[5], range[6]?.trim());
        if (min && max) return { minPrice: min, maxPrice: max };
    }
    const find = (prefix) => {
        const m = text.match(new RegExp(`(?:${prefix})\\s*${MONEY}`));
        return m ? toThousands(m[1], m[2], m[3]?.trim()) : null;
    };
    const max = find('duoi|khong qua|toi da|re hon|it hon|<') || (() => {
        const m = text.match(new RegExp(`${MONEY}\\s*(?:do lai|tro xuong)`));
        return m ? toThousands(m[1], m[2], m[3]?.trim()) : null;
    })();
    if (max) return { maxPrice: max };
    const min = find('tren|hon|toi thieu|>');
    if (min) return { minPrice: min };
    const around = find('tam|khoang|co gia|gia');
    return around ? { minPrice: Math.round(around * 0.8), maxPrice: Math.round(around * 1.2) } : {};
}

// Công thức giống SizeAdvisor ở frontend
const sizeFromFootLength = (cm) => Math.round((cm + 1.5) * 1.5);

function parseFilters(query) {
    const lower = String(query).toLowerCase().normalize('NFC');
    const text = plain(lower);
    const filters = parsePrice(text);

    const brands = Object.keys(BRAND_WORDS).filter((b) => BRAND_WORDS[b].some((w) => hasWord(text, w)));
    if (brands.length) filters.brands = brands;

    let colors = Object.keys(COLOR_WORDS).filter((c) => COLOR_WORDS[c].some((w) => hasWord(lower, w)));
    if (colors.some((c) => c.startsWith('xanh '))) colors = colors.filter((c) => c !== 'xanh');
    if (colors.length) filters.colors = colors;

    const size = text.match(/(?:size|co|sai)\s*(3[5-9]|4[0-8])(?![\d.,]|\s*(?:trieu|tr|k)(?![a-z]))/);
    const foot = text.match(/(?<![\d.,])(2\d(?:[.,]\d)?|3[0-2])\s*(?:cm|phan)(?![a-z])/);
    if (size) filters.size = size[1];
    else if (foot) filters.size = String(sizeFromFootLength(parseFloat(foot[1].replace(',', '.'))));

    if (/giam gia|khuyen mai|sale|black friday|uu dai/.test(text)) filters.onSale = true;

    return filters;
}

module.exports = { parseFilters, colorName, BRANDS: Object.keys(BRAND_WORDS), COLORS: Object.keys(COLOR_WORDS) };
