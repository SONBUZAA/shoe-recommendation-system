import { useState } from 'react';
import axios from 'axios';
import { API_URL } from '../../config/api';

// Ô đăng ký nhận tin giữa trang, ngay trên chân trang
export default function NewsletterSignup() {
    const [email, setEmail] = useState('');
    const [state, setState] = useState({ busy: false, ok: false, message: '' });

    const submit = async (e) => {
        e.preventDefault();
        setState({ busy: true, ok: false, message: '' });
        try {
            const res = await axios.post(`${API_URL}/newsletter`, { email });
            setState({ busy: false, ok: true, message: res.data.message });
            setEmail('');
        } catch (err) {
            setState({ busy: false, ok: false, message: err.response?.data?.message || 'Không đăng ký được, thử lại sau' });
        }
    };

    return (
        <section className="border-t border-slate-200 bg-white" aria-labelledby="newsletter-title">
            <div className="max-w-xl mx-auto px-4 py-16 text-center">
                <h2 id="newsletter-title" className="text-2xl md:text-3xl font-semibold uppercase tracking-tight">Theo dõi chúng tôi</h2>
                <p className="mt-3 text-sm text-slate-600">Sẵn sàng khám phá mẫu giày mới nhất, các bộ sưu tập đặc biệt và khuyến mãi độc quyền!</p>
                <form onSubmit={submit} className="mt-8 flex flex-col items-center gap-3">
                    <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Nhập email của bạn" aria-label="Email nhận tin" autoComplete="email"
                        className="w-full max-w-sm h-12 px-4 border border-slate-300 outline-none focus:border-black text-sm" />
                    <button disabled={state.busy} className="w-full max-w-sm h-12 rounded-full bg-black text-white text-sm font-semibold hover:bg-orange-600 disabled:opacity-50 transition-colors">
                        {state.busy ? 'Đang gửi…' : 'Tôi muốn nhận tin'}
                    </button>
                    {state.message && <p role="status" className={`text-sm font-medium ${state.ok ? 'text-green-700' : 'text-orange-600'}`}>{state.message}</p>}
                </form>
            </div>
        </section>
    );
}
