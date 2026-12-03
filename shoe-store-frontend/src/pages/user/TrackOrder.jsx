import { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import axios from 'axios';
import { Search, ShoppingBag, CreditCard, Package, Truck, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import { API_URL } from '../../config/api';

const fmt = (d) => (d ? new Date(d).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '');
const RANK = { pending: 0, paid: 1, confirmed: 1, shipped: 2, delivered: 3 };
const MESSAGE = {
    pending: 'Đơn hàng đang chờ cửa hàng xử lý.',
    paid: 'Đơn hàng đã thanh toán, cửa hàng đang chuẩn bị hàng.',
    confirmed: 'Cửa hàng đã xác nhận và đang đóng gói.',
    shipped: 'Đơn hàng đang trên đường giao tới bạn.',
    delivered: 'Đơn hàng đã giao thành công.',
    cancelled: 'Đơn hàng đã bị huỷ.'
};

// Tra cứu công khai theo mã vận đơn, không cần đăng nhập và không hiện thông tin cá nhân
export default function TrackOrder() {
    const [params, setParams] = useSearchParams();
    const code = (params.get('code') || '').toUpperCase();
    const [input, setInput] = useState(code);
    const [state, setState] = useState({ code: null, order: null, error: '' });
    const loading = Boolean(code) && state.code !== code;

    useEffect(() => {
        if (!code) return;
        let alive = true;
        axios.get(`${API_URL}/orders/track/${encodeURIComponent(code)}`)
            .then((res) => alive && setState({ code, order: res.data.data, error: '' }))
            .catch((err) => alive && setState({ code, order: null, error: err.response?.data?.message || 'Không tra cứu được, thử lại sau' }));
        return () => { alive = false; };
    }, [code]);

    const submit = (e) => { e.preventDefault(); if (input.trim()) setParams({ code: input.trim().toUpperCase() }); };
    const o = state.code === code ? state.order : null;
    const rank = o ? RANK[o.status] ?? 0 : 0;
    const steps = o && [
        { label: 'Đặt hàng', icon: ShoppingBag, time: o.createdAt },
        { label: o.payment_method === 'VNPAY' ? 'Đã thanh toán' : 'Đã xác nhận', icon: o.payment_method === 'VNPAY' ? CreditCard : Package },
        { label: 'Đang giao', icon: Truck, time: o.shipped_at },
        { label: 'Đã giao', icon: CheckCircle2, time: o.delivered_at }
    ];

    return (
        <div className="max-w-2xl mx-auto px-4 py-16 min-h-[70vh]">
            <h1 className="text-4xl font-black uppercase italic tracking-tighter">Tra cứu đơn hàng</h1>
            <p className="mt-2 text-slate-500">Nhập mã vận đơn (dạng LTD00007123) có trong email hoặc trang Đơn hàng của tôi.</p>

            <form onSubmit={submit} className="mt-8 flex gap-2">
                <div className="relative flex-1">
                    <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Mã vận đơn" aria-label="Mã vận đơn"
                        className="w-full pl-11 pr-4 py-4 rounded-2xl border-2 border-slate-100 bg-slate-50 font-semibold uppercase outline-none focus:border-indigo-600 focus:bg-white" />
                </div>
                <button className="px-7 rounded-2xl bg-slate-900 text-white font-bold hover:bg-indigo-600 transition-colors">Tra cứu</button>
            </form>

            {loading && <div className="mt-12 flex justify-center"><Loader2 className="animate-spin text-indigo-600" /></div>}
            {!loading && state.error && code && state.code === code && (
                <p role="alert" className="mt-8 p-4 rounded-2xl bg-red-50 text-red-700 font-semibold flex items-center gap-2"><XCircle size={18} /> {state.error}</p>
            )}

            {o && (
                <section className="mt-8 bg-white border border-slate-100 rounded-3xl shadow-sm p-6">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400">Mã vận đơn</p>
                    <p className="text-2xl font-black tracking-tight">{o.tracking_code}</p>
                    <p className={`mt-2 font-semibold ${o.status === 'cancelled' ? 'text-red-600' : 'text-emerald-700'}`}>{MESSAGE[o.status]}</p>

                    {o.status !== 'cancelled' && (
                        <ol className="mt-8 space-y-0">
                            {steps.map((s, i) => {
                                const Icon = s.icon; const done = i <= rank;
                                return (
                                    <li key={s.label} className="flex gap-4">
                                        <div className="flex flex-col items-center">
                                            <span className={`w-10 h-10 rounded-full flex items-center justify-center ${done ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-300'}`}><Icon size={18} /></span>
                                            {i < steps.length - 1 && <span className={`w-0.5 flex-1 min-h-6 ${i < rank ? 'bg-emerald-500' : 'bg-slate-200'}`} />}
                                        </div>
                                        <div className="pb-6">
                                            <p className={`font-bold ${done ? 'text-slate-900' : 'text-slate-400'}`}>{s.label}</p>
                                            {done && s.time && <p className="text-sm text-slate-500">{fmt(s.time)}</p>}
                                        </div>
                                    </li>
                                );
                            })}
                        </ol>
                    )}
                    <Link to="/my-orders" className="mt-2 inline-block text-sm font-bold text-indigo-600 hover:underline">Xem đơn hàng của tôi →</Link>
                </section>
            )}
        </div>
    );
}
