// Mã màu trong danh mục -> tên màu. Giữ khớp với backend/src/services/ai/filters.js
const NAMES = {
    '#202020': 'Đen', '#111111': 'Đen', '#1b1b1d': 'Đen', '#1c1c1c': 'Đen',
    '#ffffff': 'Trắng', '#f4f1ea': 'Trắng', '#f1efe9': 'Trắng', '#e8e6e0': 'Trắng',
    '#f3ead8': 'Kem', '#e9e2d0': 'Kem', '#b9ae97': 'Be',
    '#b3241f': 'Đỏ', '#8c1c2b': 'Đỏ', '#d6453d': 'Đỏ',
    '#23472f': 'Xanh lá', '#2f6b45': 'Xanh lá',
    '#1f3a68': 'Xanh dương', '#27304a': 'Xanh dương', '#14213d': 'Xanh dương',
    '#8a8d90': 'Xám', '#7a4a2b': 'Nâu', '#e0457b': 'Hồng', '#e0b020': 'Vàng'
};

export const colorName = (value) => (value ? NAMES[value.toLowerCase()] || value : '');
