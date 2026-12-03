import axios from 'axios';
import { API_URL } from '../config/api';

// Tạo một bản instance của axios
const axiosClient = axios.create({
    baseURL: API_URL,
    withCredentials: true, // gửi cookie phiên HttpOnly
    headers: {
        'Content-Type': 'application/json',
    },
});

/**
 * INTERCEPTOR CHO REQUEST: 
 * Tự động đính kèm Token vào Header mỗi khi gửi API
 */
axiosClient.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        // Cờ 'session' nghĩa là phiên nằm trong cookie, không cần header. Token thật (phiên cũ) vẫn được gửi để không bị đăng xuất đột ngột
        if (token && token !== 'session') {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

/**
 * INTERCEPTOR CHO RESPONSE:
 * Kiểm tra mã lỗi từ Server trả về. 
 * Nếu là 401 (Unauthorized) nghĩa là Token đã hết hạn hoặc không hợp lệ.
 */
axiosClient.interceptors.response.use(
    (response) => {
        return response;
    },
    (error) => {
        // Kiểm tra lỗi 401
        if (error.response?.status === 401 && !error.config?.url?.includes('/auth/login')) {
            console.error("Token hết hạn hoặc không hợp lệ. Đang đăng xuất...");

            // 1. Xóa dữ liệu phiên trên máy (cookie hết hạn thì server đã bỏ qua)
            localStorage.removeItem('token');
            localStorage.removeItem('user');

            // 2. Ép trình duyệt chuyển hướng về trang Auth/Login
            // Dùng window.location để đảm bảo app được reload hoàn toàn trạng thái sạch
            window.location.href = window.location.pathname.startsWith('/admin') ? '/admin/login' : '/auth/login';
        }

        return Promise.reject(error);
    }
);

export default axiosClient;