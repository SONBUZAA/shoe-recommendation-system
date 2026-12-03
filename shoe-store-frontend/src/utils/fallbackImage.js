// Ảnh thay thế khi ảnh sản phẩm lỗi: tự vẽ bằng SVG nội tuyến, không gọi dịch vụ bên ngoài (không lộ IP người dùng, chạy được khi offline)
const svg = (label) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500"><rect width="400" height="500" fill="#efefef"/><text x="200" y="260" font-family="Arial,sans-serif" font-size="22" fill="#9b9b9b" text-anchor="middle">${label}</text></svg>`;
export const FALLBACK_IMAGE = `data:image/svg+xml;utf8,${encodeURIComponent(svg('Chưa có ảnh'))}`;

// Dùng cho onError của thẻ img; đặt cờ để không lặp vô hạn nếu ảnh thay thế cũng lỗi
export const useFallbackOnError = (e) => {
    if (e.currentTarget.dataset.fallback) return;
    e.currentTarget.dataset.fallback = '1';
    e.currentTarget.src = FALLBACK_IMAGE;
};
