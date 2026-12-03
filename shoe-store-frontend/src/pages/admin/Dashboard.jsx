import React, { useState, useEffect, useCallback, useMemo } from 'react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import {
    Users, Package, DollarSign, Receipt, Loader2, ArrowUpRight, ArrowDownRight, Minus,
    AlertTriangle, RefreshCw, Download, Star, Clock
} from 'lucide-react';
import toast from 'react-hot-toast';
import AISalesReport from '../../components/ai/AISalesReport';
import { API_URL } from '../../config/api';
import { imageUrl } from '../../utils/imageUrl';
import { downloadCsv } from '../../utils/downloadCsv';
import { statusOf } from '../../utils/orderStatus';

// Giá lưu theo nghìn đồng
const vnd = (k) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(k || 0) * 1000);
const compact = (k) => {
    const v = Number(k || 0) * 1000;
    return v >= 1e6 ? `${+(v / 1e6).toFixed(1)}tr` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : String(v);
};

const Trend = ({ value }) => {
    if (value == null) return null;
    if (value === 0) return <span className="inline-flex items-center gap-1 text-xs font-semibold text-gray-400"><Minus size={12} /> 0%</span>;
    const up = value > 0;
    const Icon = up ? ArrowUpRight : ArrowDownRight;
    return (
        <span className={`inline-flex items-center gap-0.5 text-xs font-semibold px-2 py-0.5 rounded-full ${up ? 'text-green-600 bg-green-50' : 'text-red-600 bg-red-50'}`}>
            <Icon size={12} /> {Math.abs(value)}%
        </span>
    );
};

const StatCard = ({ title, value, icon, tone, trend, hint }) => (
    <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
        <div className="flex items-center justify-between mb-3">
            <div className={`p-2.5 rounded-xl ${tone}`}>{icon}</div>
            {trend !== undefined && <Trend value={trend} />}
        </div>
        <p className="text-xs font-semibold text-gray-500">{title}</p>
        <p className="text-2xl font-bold text-gray-900 mt-0.5 tracking-tight">{value}</p>
        {hint && <p className="text-[11px] text-gray-400 mt-1">{hint}</p>}
    </div>
);

// Biểu đồ cột doanh thu theo ngày, vẽ bằng SVG, không cần thư viện
const RevenueChart = ({ series }) => {
    const [hover, setHover] = useState(null);
    const W = 720, H = 220, L = 44, B = 26, T = 10;
    const max = Math.max(...series.map((s) => s.revenue), 1);
    const nice = (() => { const p = 10 ** Math.floor(Math.log10(max)); return Math.ceil(max / p) * p; })();
    const bw = (W - L) / series.length;
    const y = (v) => T + (H - T - B) * (1 - v / nice);
    const step = Math.ceil(series.length / 8);
    const h = hover != null ? series[hover] : null;

    return (
        <div className="relative">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Doanh thu theo ngày">
                {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                    <g key={t}>
                        <line x1={L} x2={W} y1={y(nice * t)} y2={y(nice * t)} stroke="#eef0f3" />
                        <text x={L - 6} y={y(nice * t) + 3} textAnchor="end" fontSize="10" fill="#9ca3af">{compact(nice * t)}</text>
                    </g>
                ))}
                {series.map((s, i) => (
                    <g key={s.date} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                        <rect x={L + i * bw} y={T} width={bw} height={H - T - B} fill="transparent" />
                        <rect x={L + i * bw + bw * 0.18} y={y(s.revenue)} width={bw * 0.64} height={Math.max(H - B - y(s.revenue), s.revenue ? 2 : 0)}
                            rx="2" fill={hover === i ? '#c8101a' : '#111111'} />
                        {i % step === 0 && <text x={L + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="10" fill="#9ca3af">{s.date.slice(8)}/{s.date.slice(5, 7)}</text>}
                    </g>
                ))}
            </svg>
            {h && (
                <div className="absolute top-0 right-0 bg-gray-900 text-white text-xs rounded-lg px-3 py-2 shadow-lg pointer-events-none">
                    <p className="font-semibold">{h.date.split('-').reverse().join('/')}</p>
                    <p>{vnd(h.revenue)} · {h.orders} đơn</p>
                </div>
            )}
        </div>
    );
};

const Card = ({ title, action, children, className = '' }) => (
    <section className={`bg-white rounded-2xl border border-gray-100 shadow-sm ${className}`}>
        <header className="flex items-center justify-between px-5 pt-4 pb-3">
            <h2 className="font-semibold text-gray-900">{title}</h2>
            {action}
        </header>
        <div className="px-5 pb-5">{children}</div>
    </section>
);

const RANGES = [7, 30, 90];

const Dashboard = () => {
    const [data, setData] = useState(null);
    const [recent, setRecent] = useState([]);
    const [days, setDays] = useState(30);
    const [loading, setLoading] = useState(true);

    const load = useCallback(async () => {
        setLoading(true);
        const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };
        try {
            const [ov, st] = await Promise.all([
                axios.get(`${API_URL}/admin/overview`, { params: { days }, headers }),
                axios.get(`${API_URL}/orders/dashboard/stats`, { headers })
            ]);
            setData(ov.data.data);
            setRecent(st.data.data.recentOrders || []);
        } catch {
            toast.error('Không thể tải dữ liệu thống kê');
        } finally {
            setLoading(false);
        }
    }, [days]);

    useEffect(() => { load(); }, [load]);

    const totalStatus = useMemo(() => (data?.statuses || []).reduce((a, s) => a + s.count, 0) || 1, [data]);

    if (!data && loading) return (
        <div className="flex h-[60vh] flex-col items-center justify-center gap-3 text-gray-500">
            <Loader2 className="animate-spin text-blue-600" size={36} />
            <p className="text-sm">Đang tải dữ liệu…</p>
        </div>
    );
    if (!data) return null;

    return (
        <div className="space-y-6">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Tổng quan</h1>
                    <p className="text-sm text-gray-500">So với {data.days} ngày trước đó. Doanh thu tính các đơn đã thanh toán hoặc đang giao.</p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex bg-white border border-gray-200 rounded-xl p-1">
                        {RANGES.map((d) => (
                            <button key={d} onClick={() => setDays(d)}
                                className={`px-3 py-1.5 text-sm rounded-lg font-medium transition-colors ${days === d ? 'bg-gray-900 text-white' : 'text-gray-500 hover:text-gray-900'}`}>
                                {d} ngày
                            </button>
                        ))}
                    </div>
                    <button onClick={() => downloadCsv('orders.csv')} className="flex items-center gap-2 px-3 py-2 text-sm font-medium bg-white border border-gray-200 rounded-xl hover:bg-gray-50">
                        <Download size={16} /> Xuất đơn hàng
                    </button>
                    <button onClick={() => downloadCsv('subscribers.csv')} className="flex items-center gap-2 px-3 py-2 text-sm font-medium bg-white border border-gray-200 rounded-xl hover:bg-gray-50">
                        <Download size={16} /> Email đăng ký tin
                    </button>
                    <button onClick={load} aria-label="Làm mới" className="p-2.5 bg-white border border-gray-200 rounded-xl hover:bg-gray-50">
                        <RefreshCw size={16} className={loading ? 'animate-spin text-blue-600' : 'text-gray-500'} />
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <StatCard title="Doanh thu" value={vnd(data.revenue)} trend={data.revenueTrend} tone="bg-blue-50 text-blue-600" icon={<DollarSign size={20} />} />
                <StatCard title="Đơn hàng" value={data.orders} trend={data.ordersTrend} tone="bg-orange-50 text-orange-600" icon={<Package size={20} />}
                    hint={`${data.awaitingOrders} đơn đang chờ xử lý`} />
                <StatCard title="Giá trị trung bình / đơn" value={vnd(data.avgOrder)} tone="bg-emerald-50 text-emerald-600" icon={<Receipt size={20} />} />
                <StatCard title="Khách hàng mới" value={data.newCustomers} trend={data.customersTrend} tone="bg-purple-50 text-purple-600" icon={<Users size={20} />} />
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                <Card title="Doanh thu theo ngày" className="xl:col-span-2">
                    <RevenueChart series={data.series} />
                </Card>
                <Card title="Trạng thái đơn hàng">
                    <ul className="space-y-3">
                        {data.statuses.length === 0 && <li className="text-sm text-gray-400">Chưa có đơn hàng</li>}
                        {data.statuses.map((s) => {
                            const st = statusOf(s.status);
                            return (
                                <li key={s.status}>
                                    <div className="flex justify-between text-sm mb-1">
                                        <span className="text-gray-700">{st.label}</span>
                                        <span className="font-semibold text-gray-900">{s.count}</span>
                                    </div>
                                    <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                                        <div className="h-full rounded-full" style={{ width: `${(s.count / totalStatus) * 100}%`, background: st.bar }} />
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                    <div className="mt-5 pt-4 border-t border-gray-100 flex items-center justify-between text-sm">
                        <span className="text-gray-500 flex items-center gap-1.5"><Star size={14} className="text-amber-400 fill-amber-400" /> Đánh giá trung bình</span>
                        <Link to="/admin/reviews" className="font-semibold text-blue-600 hover:underline">{data.reviewAvg || '—'} ({data.reviewCount})</Link>
                    </div>
                </Card>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                <Card title={`Bán chạy ${data.days} ngày qua`}>
                    {data.topProducts.length === 0 ? <p className="text-sm text-gray-400">Chưa có dữ liệu bán hàng</p> : (
                        <ul className="space-y-3">
                            {data.topProducts.map((p, i) => (
                                <li key={p.id} className="flex items-center gap-3">
                                    <span className="w-5 text-sm font-semibold text-gray-400">{i + 1}</span>
                                    <img src={imageUrl(p.image)} alt="" className="w-11 h-11 rounded-lg object-cover bg-gray-100" />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-medium text-gray-900 truncate">{p.name}</p>
                                        <p className="text-xs text-gray-500">{p.sold} đôi · {vnd(p.revenue)}</p>
                                    </div>
                                </li>
                            ))}
                        </ul>
                    )}
                </Card>

                <Card title="Sắp hết hàng" action={data.lowStockCount > 0 && <span className="text-xs font-semibold text-red-600 bg-red-50 px-2 py-0.5 rounded-full">{data.lowStockCount} biến thể</span>}>
                    {data.lowStock.length === 0 ? <p className="text-sm text-gray-400">Tồn kho ổn, không có biến thể nào dưới 6 đôi.</p> : (
                        <ul className="divide-y divide-gray-100">
                            {data.lowStock.map((v) => (
                                <li key={v.id} className="py-2 flex items-center gap-3">
                                    <AlertTriangle size={16} className={v.stock === 0 ? 'text-red-500' : 'text-amber-500'} />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm text-gray-900 truncate">{v.name}</p>
                                        <p className="text-xs text-gray-500">Size {v.size} · {v.color}</p>
                                    </div>
                                    <span className={`text-sm font-semibold ${v.stock === 0 ? 'text-red-600' : 'text-amber-600'}`}>{v.stock === 0 ? 'Hết' : `Còn ${v.stock}`}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                    <Link to="/admin/variants" className="block mt-3 text-sm font-medium text-blue-600 hover:underline">Quản lý biến thể →</Link>
                </Card>

                <Card title="Đơn mới nhất" action={<Link to="/admin/orders" className="text-sm font-medium text-blue-600 hover:underline">Xem tất cả</Link>}>
                    <ul className="divide-y divide-gray-100">
                        {recent.map((o) => {
                            const st = statusOf(o.status);
                            return (
                                <li key={o.id} className="py-2.5 flex items-center gap-3">
                                    <Clock size={15} className="text-gray-300" />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-sm font-medium text-gray-900">#{o.id} · {o.user?.last_name} {o.user?.first_name}</p>
                                        <p className="text-xs text-gray-500">{vnd(o.total_price)}</p>
                                    </div>
                                    <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border ${st.color}`}>{st.label}</span>
                                </li>
                            );
                        })}
                    </ul>
                </Card>
            </div>

            <AISalesReport />
        </div>
    );
};

export default Dashboard;
