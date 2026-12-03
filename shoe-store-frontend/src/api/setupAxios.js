import axios from 'axios';
import { API_URL } from '../config/api';


// Mọi lệnh gọi axios gửi kèm cookie phiên (HttpOnly) tới API của mình
axios.defaults.withCredentials = true;

// Nhiều trang gọi axios trực tiếp: tự gắn token, chỉ cho request tới API của mình
axios.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token && token !== 'session' && config.url?.startsWith(API_URL) && !config.headers.Authorization) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});
