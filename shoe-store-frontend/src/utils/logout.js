import axios from 'axios';
import { API_URL } from '../config/api';

// Đăng xuất: báo server xoá cookie phiên HttpOnly (JavaScript không tự xoá được), rồi xoá dữ liệu hiển thị trên máy
export async function logout() {
    try { await axios.post(`${API_URL}/auth/logout`); } catch { /* vẫn đăng xuất ở máy này dù server không phản hồi */ }
    localStorage.removeItem('token');
    localStorage.removeItem('user');
}
