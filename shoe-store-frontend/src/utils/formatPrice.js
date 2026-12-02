// Giá trong hệ thống tính theo nghìn đồng
export const formatPrice = (price) =>
    new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format((price || 0) * 1000);
