import { API_URL } from '../config/api';
import { SERVER_URL } from '../config/api';

// Ảnh upload lưu đường dẫn tương đối, ảnh ngoài đã là URL đầy đủ
export const imageUrl = (path) => {
    if (!path) return undefined;
    return /^(https?:|data:|blob:)/.test(path) ? path : `${SERVER_URL}/${path}`;
};
