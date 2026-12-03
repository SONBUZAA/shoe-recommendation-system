import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Loader2, ScrollText } from 'lucide-react';
import toast from 'react-hot-toast';
import Pagination from '../../../components/common/Pagination';
import { API_URL } from '../../../config/api';

const METHOD = { POST: 'Thêm', PUT: 'Sửa', PATCH: 'Sửa', DELETE: 'Xoá' };
const COLOR = { POST: 'bg-green-100 text-green-700', PUT: 'bg-blue-100 text-blue-700', PATCH: 'bg-blue-100 text-blue-700', DELETE: 'bg-red-100 text-red-700' };

const AuditLogPage = () => {
    const [data, setData] = useState({ data: [], pages: 1, total: 0 });
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/admin/audit-logs`, { params: { page, limit: 20 } });
            setData(res.data);
        } catch {
            toast.error('Không tải được nhật ký');
        } finally { setLoading(false); }
    }, [page]);
    useEffect(() => { load(); }, [load]);

    return (
        <div className="space-y-5">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Nhật ký thao tác</h1>
                <p className="text-sm text-gray-500">{data.total} thao tác ghi dữ liệu của quản trị viên (thêm, sửa, xoá). Không lưu nội dung gửi lên.</p>
            </div>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-x-auto">
                {loading ? <div className="p-10 flex justify-center"><Loader2 className="animate-spin text-blue-600" /></div> : data.data.length === 0 ? (
                    <div className="p-12 text-center text-gray-400"><ScrollText className="mx-auto mb-2" />Chưa có thao tác nào được ghi lại</div>
                ) : (
                    <table className="w-full text-sm">
                        <thead className="text-left text-xs text-gray-500 bg-gray-50">
                            <tr><th className="px-4 py-3">Thời gian</th><th className="px-4 py-3">Người thực hiện</th><th className="px-4 py-3">Thao tác</th><th className="px-4 py-3">Đối tượng</th><th className="px-4 py-3">Kết quả</th><th className="px-4 py-3">IP</th></tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {data.data.map((l) => (
                                <tr key={l.id}>
                                    <td className="px-4 py-2.5 whitespace-nowrap text-gray-600">{new Date(l.createdAt).toLocaleString('vi-VN')}</td>
                                    <td className="px-4 py-2.5">{l.email}</td>
                                    <td className="px-4 py-2.5"><span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${COLOR[l.method] || 'bg-gray-100 text-gray-600'}`}>{METHOD[l.method] || l.method}</span></td>
                                    <td className="px-4 py-2.5 font-mono text-xs text-gray-700">{l.path.replace(/^\/api/, '')}</td>
                                    <td className="px-4 py-2.5"><span className={l.status < 400 ? 'text-green-700' : 'text-red-600 font-semibold'}>{l.status}</span></td>
                                    <td className="px-4 py-2.5 text-gray-500">{l.ip}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
            {data.pages > 1 && <div className="flex justify-center"><Pagination currentPage={page} totalPages={data.pages} onPageChange={setPage} /></div>}
        </div>
    );
};

export default AuditLogPage;
