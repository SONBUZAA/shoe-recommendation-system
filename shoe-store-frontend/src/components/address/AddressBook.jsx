import { useState } from 'react';
import axios from 'axios';
import { MapPin, Plus, Pencil, Trash2, Star, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { API_URL } from '../../config/api';
import { useAddresses } from '../../hooks/useAddresses';

const EMPTY = { customer_name: '', phone_number: '', address: '', is_default: false };
const field = 'w-full p-3 bg-slate-50 border-2 border-transparent focus:border-indigo-600 focus:bg-white rounded-xl outline-none text-sm font-medium';
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

// Quản lý sổ địa chỉ trong trang hồ sơ
export default function AddressBook() {
    const [items, reload] = useAddresses();
    const [form, setForm] = useState(null); // null = đóng
    const [saving, setSaving] = useState(false);

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            if (form.id) await axios.put(`${API_URL}/addresses/${form.id}`, form, { headers: authHeaders() });
            else await axios.post(`${API_URL}/addresses`, form, { headers: authHeaders() });
            toast.success('Đã lưu địa chỉ');
            setForm(null);
            reload();
        } catch (err) {
            toast.error(err.response?.data?.message || 'Không lưu được địa chỉ');
        } finally { setSaving(false); }
    };

    const setDefault = async (a) => {
        try { await axios.put(`${API_URL}/addresses/${a.id}`, { ...a, is_default: true }, { headers: authHeaders() }); reload(); }
        catch { toast.error('Không đổi được địa chỉ mặc định'); }
    };

    const remove = async (a) => {
        if (!window.confirm(`Xoá địa chỉ của ${a.customer_name}?`)) return;
        try { await axios.delete(`${API_URL}/addresses/${a.id}`, { headers: authHeaders() }); toast.success('Đã xoá địa chỉ'); reload(); }
        catch { toast.error('Không xoá được'); }
    };

    return (
        <section className="bg-white/80 rounded-[2rem] shadow-[0_20px_50px_rgba(0,0,0,0.05)] border border-white/20 p-8">
            <div className="flex items-center justify-between mb-6">
                <h2 className="flex items-center gap-2 text-lg font-bold"><MapPin size={20} className="text-indigo-600" /> Sổ địa chỉ</h2>
                {!form && (items?.length ?? 0) < 10 && (
                    <button onClick={() => setForm(EMPTY)} className="flex items-center gap-1.5 text-sm font-bold text-indigo-600 hover:text-indigo-800"><Plus size={16} /> Thêm địa chỉ</button>
                )}
            </div>

            {form && (
                <form onSubmit={save} className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6 p-4 rounded-2xl border border-slate-100">
                    <input required value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} placeholder="Họ tên người nhận" aria-label="Họ tên người nhận" className={field} />
                    <input required value={form.phone_number} onChange={(e) => setForm({ ...form, phone_number: e.target.value })} placeholder="Số điện thoại" aria-label="Số điện thoại" inputMode="tel" className={field} />
                    <textarea required rows="2" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/thành" aria-label="Địa chỉ" className={`${field} sm:col-span-2`} />
                    <label className="sm:col-span-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_default} onChange={(e) => setForm({ ...form, is_default: e.target.checked })} /> Đặt làm địa chỉ mặc định</label>
                    <div className="sm:col-span-2 flex justify-end gap-2">
                        <button type="button" onClick={() => setForm(null)} className="px-4 py-2.5 text-sm font-bold text-slate-500 hover:bg-slate-100 rounded-xl">Huỷ</button>
                        <button disabled={saving} className="px-5 py-2.5 text-sm font-bold bg-slate-900 text-white rounded-xl hover:bg-indigo-600 disabled:opacity-50">{saving ? 'Đang lưu…' : 'Lưu địa chỉ'}</button>
                    </div>
                </form>
            )}

            {items === null ? <div className="py-6 flex justify-center"><Loader2 className="animate-spin text-indigo-600" /></div>
                : items.length === 0 && !form ? <p className="text-sm text-slate-400">Chưa có địa chỉ nào. Thêm địa chỉ để đặt hàng nhanh hơn.</p>
                : (
                    <ul className="space-y-3">
                        {items.map((a) => (
                            <li key={a.id} className="flex gap-3 p-4 rounded-2xl border border-slate-100">
                                <div className="min-w-0 flex-1">
                                    <p className="font-bold text-slate-900">{a.customer_name} <span className="font-medium text-slate-500">· {a.phone_number}</span>
                                        {a.is_default && <span className="ml-2 text-[11px] font-bold text-green-700 bg-green-50 border border-green-200 rounded-full px-2 py-0.5">Mặc định</span>}</p>
                                    <p className="text-sm text-slate-600 mt-0.5">{a.address}</p>
                                    {!a.is_default && <button onClick={() => setDefault(a)} className="mt-1.5 flex items-center gap-1 text-xs font-bold text-indigo-600 hover:underline"><Star size={12} /> Đặt làm mặc định</button>}
                                </div>
                                <button onClick={() => setForm(a)} aria-label="Sửa địa chỉ" className="self-start p-2 text-slate-400 hover:text-indigo-600"><Pencil size={16} /></button>
                                <button onClick={() => remove(a)} aria-label="Xoá địa chỉ" className="self-start p-2 text-slate-400 hover:text-red-600"><Trash2 size={16} /></button>
                            </li>
                        ))}
                    </ul>
                )}
        </section>
    );
}
