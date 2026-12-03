import axios from 'axios';
import toast from 'react-hot-toast';
import { API_URL } from '../config/api';

// Tải file CSV từ API admin (cần token nên không dùng thẻ <a> thẳng được)
export async function downloadCsv(path, params = {}) {
    try {
        const res = await axios.get(`${API_URL}/admin/export/${path}`, {
            params,
            responseType: 'blob',
            headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
        });
        const name = /filename="([^"]+)"/.exec(res.headers['content-disposition'] || '')?.[1] || path;
        const url = URL.createObjectURL(res.data);
        const a = Object.assign(document.createElement('a'), { href: url, download: name });
        a.click();
        URL.revokeObjectURL(url);
        toast.success('Đã xuất file ' + name);
    } catch {
        toast.error('Không xuất được file');
    }
}
