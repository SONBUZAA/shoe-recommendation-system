import { useState, useEffect } from 'react';
import axios from 'axios';
import { Ticket, X, Check, Loader2 } from 'lucide-react';
import { API_URL } from '../../config/api';

const vnd = (k) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(k) * 1000);
const describe = (c) => `${c.type === 'percent' ? `Giảm ${Number(c.value)}%${c.max_discount ? ` (tối đa ${vnd(c.max_discount)})` : ''}` : `Giảm ${vnd(c.value)}`}${Number(c.min_order) ? `, đơn từ ${vnd(c.min_order)}` : ''}`;

// Nhập hoặc chọn mã giảm giá. onChange nhận { code, discount } hoặc null khi bỏ mã.
export default function CouponBox({ applied, onChange }) {
    const [code, setCode] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [available, setAvailable] = useState([]);
    const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };

    useEffect(() => {
        axios.get(`${API_URL}/coupons/available`, { headers }).then((r) => setAvailable(r.data.data)).catch(() => {});
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const apply = async (value) => {
        const c = (value ?? code).trim();
        if (!c) return;
        setBusy(true); setError('');
        try {
            const res = await axios.post(`${API_URL}/coupons/validate`, { code: c }, { headers });
            onChange({ code: res.data.data.code, discount: res.data.data.discount });
            setCode('');
        } catch (e) {
            setError(e.response?.data?.message || 'Không áp dụng được mã');
        } finally { setBusy(false); }
    };

    if (applied) return (
        <div className="flex items-center justify-between gap-3 bg-green-50 border border-green-200 rounded-2xl px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-bold text-green-700"><Check size={16} /> {applied.code} · giảm {vnd(applied.discount)}</span>
            <button type="button" onClick={() => onChange(null)} aria-label="Bỏ mã giảm giá" className="text-green-700 hover:text-green-900"><X size={16} /></button>
        </div>
    );

    return (
        <div className="space-y-2">
            <div className="flex gap-2">
                <div className="relative flex-1">
                    <Ticket size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(''); }}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); apply(); } }}
                        placeholder="Mã giảm giá" aria-label="Mã giảm giá"
                        className="w-full pl-9 pr-3 py-3 bg-white border border-slate-200 rounded-xl text-sm font-semibold uppercase outline-none focus:border-indigo-600" />
                </div>
                <button type="button" onClick={() => apply()} disabled={busy || !code.trim()}
                    className="px-5 rounded-xl bg-slate-900 text-white text-sm font-bold disabled:opacity-40 hover:bg-indigo-600 transition-colors">
                    {busy ? <Loader2 size={16} className="animate-spin" /> : 'Áp dụng'}
                </button>
            </div>
            {error && <p role="alert" className="text-xs font-semibold text-red-600">{error}</p>}
            {available.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                    {available.slice(0, 3).map((c) => (
                        <button key={c.code} type="button" onClick={() => apply(c.code)} title={c.description || ''}
                            className="text-left text-[11px] border border-dashed border-indigo-300 bg-indigo-50/60 rounded-lg px-2.5 py-1.5 hover:bg-indigo-100">
                            <b className="text-indigo-700">{c.code}</b> <span className="text-slate-500">{describe(c)}</span>
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
