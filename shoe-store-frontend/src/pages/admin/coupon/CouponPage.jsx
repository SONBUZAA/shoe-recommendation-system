import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Plus, Pencil, Trash2, Loader2, Ticket, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { API_URL } from '../../../config/api';

const vnd = (k) => new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(Number(k || 0) * 1000);
// <input type="datetime-local"> cần giờ địa phương dạng YYYY-MM-DDTHH:mm
const toLocal = (d) => (d ? new Date(new Date(d).getTime() - new Date(d).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '');
const EMPTY = { code: '', description: '', type: 'percent', value: '', min_order: '', max_discount: '', usage_limit: '', starts_at: '', expires_at: '', is_active: true };

const statusOf = (c) => {
    const now = new Date();
    if (!c.is_active) return ['Đã tắt', 'bg-gray-100 text-gray-600'];
    if (c.expires_at && now > new Date(c.expires_at)) return ['Hết hạn', 'bg-red-100 text-red-700'];
    if (c.starts_at && now < new Date(c.starts_at)) return ['Chưa bắt đầu', 'bg-amber-100 text-amber-700'];
    if (c.usage_limit != null && c.used_count >= c.usage_limit) return ['Hết lượt', 'bg-red-100 text-red-700'];
    return ['Đang chạy', 'bg-green-100 text-green-700'];
};

const Field = ({ label, hint, children }) => (
    <label className="block">
        <span className="text-xs font-semibold text-gray-600">{label}</span>
        {children}
        {hint && <span className="block text-[11px] text-gray-400 mt-0.5">{hint}</span>}
    </label>
);
const input = 'mt-1 w-full px-3 py-2.5 text-sm bg-white border border-gray-200 rounded-xl outline-none focus:border-blue-500';

const CouponForm = ({ initial, onClose, onSaved }) => {
    const [f, setF] = useState(initial ? { ...EMPTY, ...initial, starts_at: toLocal(initial.starts_at), expires_at: toLocal(initial.expires_at),
        value: Number(initial.value), min_order: Number(initial.min_order) || '', max_discount: initial.max_discount ?? '', usage_limit: initial.usage_limit ?? '' } : EMPTY);
    const [saving, setSaving] = useState(false);
    const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

    const submit = async (e) => {
        e.preventDefault();
        setSaving(true);
        const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };
        try {
            if (initial) await axios.put(`${API_URL}/admin/coupons/${initial.id}`, f, { headers });
            else await axios.post(`${API_URL}/admin/coupons`, f, { headers });
            toast.success('Đã lưu mã giảm giá');
            onSaved();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Không lưu được');
        } finally { setSaving(false); }
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4" onClick={onClose}>
            <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="bg-white rounded-2xl w-full max-w-lg max-h-[92vh] overflow-y-auto p-6 space-y-4">
                <div className="flex items-center justify-between">
                    <h2 className="text-lg font-bold">{initial ? 'Sửa mã giảm giá' : 'Mã giảm giá mới'}</h2>
                    <button type="button" onClick={onClose} aria-label="Đóng" className="p-1 text-gray-400 hover:text-gray-700"><X size={20} /></button>
                </div>
                <Field label="Mã" hint="Chữ, số, - hoặc _ (3-30 ký tự), khách nhập không phân biệt hoa thường">
                    <input required value={f.code} onChange={set('code')} className={`${input} uppercase`} placeholder="VD: CHAOHE10" />
                </Field>
                <Field label="Mô tả"><input value={f.description || ''} onChange={set('description')} className={input} placeholder="Hiện cho khách ở trang thanh toán" /></Field>
                <div className="grid grid-cols-2 gap-3">
                    <Field label="Loại giảm">
                        <select value={f.type} onChange={set('type')} className={input}>
                            <option value="percent">Theo phần trăm (%)</option>
                            <option value="fixed">Số tiền cố định</option>
                        </select>
                    </Field>
                    <Field label={f.type === 'percent' ? 'Phần trăm giảm' : 'Số tiền giảm (nghìn đồng)'} hint={f.type === 'fixed' ? '100 = 100.000 đ' : undefined}>
                        <input required type="number" min="1" max={f.type === 'percent' ? 100 : undefined} value={f.value} onChange={set('value')} className={input} />
                    </Field>
                    <Field label="Đơn tối thiểu (nghìn đồng)" hint="Để trống = không yêu cầu"><input type="number" min="0" value={f.min_order} onChange={set('min_order')} className={input} /></Field>
                    {f.type === 'percent' && <Field label="Giảm tối đa (nghìn đồng)" hint="Để trống = không giới hạn"><input type="number" min="0" value={f.max_discount} onChange={set('max_discount')} className={input} /></Field>}
                    <Field label="Tổng số lượt dùng" hint="Để trống = không giới hạn"><input type="number" min="1" value={f.usage_limit} onChange={set('usage_limit')} className={input} /></Field>
                    <Field label="Bắt đầu"><input type="datetime-local" value={f.starts_at} onChange={set('starts_at')} className={input} /></Field>
                    <Field label="Kết thúc"><input type="datetime-local" value={f.expires_at} onChange={set('expires_at')} className={input} /></Field>
                </div>
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={set('is_active')} /> Đang bật</label>
                <div className="flex justify-end gap-2 pt-2">
                    <button type="button" onClick={onClose} className="px-4 py-2.5 text-sm font-medium rounded-xl border border-gray-200 hover:bg-gray-50">Huỷ</button>
                    <button disabled={saving} className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-gray-900 text-white hover:bg-black disabled:opacity-50">{saving ? 'Đang lưu…' : 'Lưu'}</button>
                </div>
            </form>
        </div>
    );
};

const CouponPage = () => {
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(null); // null = đóng, {} = tạo mới
    const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };

    const load = useCallback(async () => {
        setLoading(true);
        try { setItems((await axios.get(`${API_URL}/admin/coupons`, { headers })).data.data); }
        catch { toast.error('Không tải được danh sách mã'); }
        finally { setLoading(false); }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);
    useEffect(() => { load(); }, [load]);

    const remove = async (c) => {
        if (!window.confirm(`Xoá mã ${c.code}? Các đơn đã dùng mã vẫn giữ nguyên số tiền đã giảm.`)) return;
        try { await axios.delete(`${API_URL}/admin/coupons/${c.id}`, { headers }); toast.success('Đã xoá mã'); load(); }
        catch { toast.error('Không xoá được'); }
    };

    return (
        <div className="space-y-5">
            <div className="flex items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Mã giảm giá</h1>
                    <p className="text-sm text-gray-500">Khách nhập mã ở trang thanh toán. Mỗi khách dùng một mã một lần.</p>
                </div>
                <button onClick={() => setEditing({})} className="flex items-center gap-2 px-4 py-2.5 text-sm font-semibold bg-gray-900 text-white rounded-xl hover:bg-black">
                    <Plus size={16} /> Thêm mã
                </button>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-x-auto">
                {loading ? <div className="p-10 flex justify-center"><Loader2 className="animate-spin text-blue-600" /></div> : items.length === 0 ? (
                    <div className="p-12 text-center text-gray-400"><Ticket className="mx-auto mb-2" />Chưa có mã nào. Bấm “Thêm mã” để tạo.</div>
                ) : (
                    <table className="w-full text-sm">
                        <thead className="text-left text-xs text-gray-500 bg-gray-50">
                            <tr><th className="px-4 py-3">Mã</th><th className="px-4 py-3">Ưu đãi</th><th className="px-4 py-3">Đã dùng</th><th className="px-4 py-3">Hiệu lực</th><th className="px-4 py-3">Trạng thái</th><th /></tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {items.map((c) => {
                                const [label, cls] = statusOf(c);
                                return (
                                    <tr key={c.id} className="hover:bg-gray-50/60">
                                        <td className="px-4 py-3"><p className="font-bold text-gray-900">{c.code}</p>{c.description && <p className="text-xs text-gray-500">{c.description}</p>}</td>
                                        <td className="px-4 py-3 text-gray-700">
                                            {c.type === 'percent' ? `${Number(c.value)}%${c.max_discount ? ` (tối đa ${vnd(c.max_discount)})` : ''}` : vnd(c.value)}
                                            {Number(c.min_order) > 0 && <p className="text-xs text-gray-500">Đơn từ {vnd(c.min_order)}</p>}
                                        </td>
                                        <td className="px-4 py-3 text-gray-700">{c.used_count}{c.usage_limit != null ? ` / ${c.usage_limit}` : ''}</td>
                                        <td className="px-4 py-3 text-xs text-gray-600">
                                            {c.starts_at ? new Date(c.starts_at).toLocaleDateString('vi-VN') : '—'} → {c.expires_at ? new Date(c.expires_at).toLocaleDateString('vi-VN') : 'không hạn'}
                                        </td>
                                        <td className="px-4 py-3"><span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${cls}`}>{label}</span></td>
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                            <button onClick={() => setEditing(c)} aria-label="Sửa" className="p-2 text-gray-400 hover:text-blue-600"><Pencil size={16} /></button>
                                            <button onClick={() => remove(c)} aria-label="Xoá" className="p-2 text-gray-400 hover:text-red-600"><Trash2 size={16} /></button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                )}
            </div>

            {editing && <CouponForm initial={editing.id ? editing : null} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
        </div>
    );
};

export default CouponPage;
