import { useState } from 'react';
import axios from 'axios';
import { Sparkles } from 'lucide-react';
import { formatPrice } from '../../utils/formatPrice';
import { API_URL } from '../../config/api';


const List = ({ title, items }) => (
    <div className="bg-slate-50 rounded-2xl p-4">
        <p className="font-bold text-sm mb-2">{title}</p>
        {items.length === 0 ? <p className="text-sm text-slate-400">Chưa có dữ liệu</p> : (
            <ul className="text-sm space-y-1">{items.map((text) => <li key={text}>{text}</li>)}</ul>
        )}
    </div>
);

export default function AISalesReport() {
    const [days, setDays] = useState(30);
    const [report, setReport] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    const run = async () => {
        setLoading(true);
        setError('');
        try {
            const res = await axios.get(`${API_URL}/ai/sales-report`, { params: { days } });
            setReport(res.data.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Không tạo được báo cáo');
        } finally {
            setLoading(false);
        }
    };

    const stats = report?.stats;
    return (
        <div className="bg-white rounded-[2.5rem] shadow-sm border border-gray-100 p-8 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <h3 className="font-black text-gray-900 text-xl uppercase tracking-tight">AI phân tích bán hàng</h3>
                <div className="flex gap-3">
                    <select value={days} onChange={(e) => setDays(Number(e.target.value))} aria-label="Khoảng thời gian" className="border border-slate-200 rounded-2xl px-3 text-sm font-bold">
                        {[7, 30, 90].map((d) => <option key={d} value={d}>{d} ngày</option>)}
                    </select>
                    <button type="button" onClick={run} disabled={loading} className="inline-flex items-center gap-2 bg-black text-white px-5 py-3 rounded-2xl font-bold text-sm disabled:bg-slate-400">
                        <Sparkles size={16} /> {loading ? 'Đang phân tích...' : 'Phân tích'}
                    </button>
                </div>
            </div>
            {error && <p className="text-sm text-red-600">{error}</p>}
            {stats && (
                <>
                    <p className="text-sm font-semibold">
                        {stats.days} ngày: {stats.totalOrders} đơn, {stats.validOrders} đơn tính doanh thu, {stats.cancelledOrders} đơn huỷ, doanh thu {formatPrice(stats.revenue)}
                    </p>
                    <div className="grid md:grid-cols-3 gap-3">
                        <List title="Bán chạy" items={stats.bestSellers.map((p) => `${p.name}: ${p.sold} đôi`)} />
                        <List title="Xem nhiều" items={stats.mostViewed.map((p) => `${p.name}: ${p.views} lượt`)} />
                        <List title="Sắp hết hàng" items={stats.lowStock.map((v) => `${v.name} size ${v.size}: còn ${v.stock}`)} />
                    </div>
                    <div className="bg-blue-50 rounded-2xl p-4">
                        <p className="text-sm whitespace-pre-line">{report.summary || 'AI chưa sẵn sàng, chỉ hiển thị số liệu.'}</p>
                        {report.summary && <p className="text-xs text-slate-500 mt-2">Nhận xét do AI viết, hãy đối chiếu với số liệu phía trên.</p>}
                    </div>
                </>
            )}
        </div>
    );
}
