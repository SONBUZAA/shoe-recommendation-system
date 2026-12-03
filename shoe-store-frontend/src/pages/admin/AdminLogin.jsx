import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import ForgotPassword from '../../components/common/ForgotPassword';
import { Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import AuthShell from '../../components/common/AuthShell';

const readUser = () => {
    try {
        return JSON.parse(localStorage.getItem('user'));
    } catch {
        return null;
    }
};

export default function AdminLogin() {
    const navigate = useNavigate();
    const location = useLocation();
    const [form, setForm] = useState({ email: '', password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [forgot, setForgot] = useState(false);
    // Trang quản trị khách đang muốn mở trước khi bị yêu cầu đăng nhập
    const from = location.state?.from?.pathname;
    const target = from?.startsWith('/admin') ? from : '/admin';

    if (localStorage.getItem('token') && readUser()?.role?.code === 'admin') {
        return <Navigate to={target} replace />;
    }

    const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const submit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const { data } = await axiosClient.post('/auth/login', form);
            // Không phải quản trị viên thì không lưu phiên đăng nhập
            if (data.user?.role?.code !== 'admin') {
                setError('Tài khoản này không có quyền quản trị.');
                return;
            }
            localStorage.setItem('token', 'session'); // cờ đã đăng nhập; token thật nằm trong cookie HttpOnly
            localStorage.setItem('user', JSON.stringify(data.user));
            navigate(target, { replace: true });
        } catch (err) {
            setError(err.response?.data?.message || 'Không đăng nhập được, bạn thử lại sau');
        } finally {
            setLoading(false);
        }
    };

    return (
        <AuthShell badge="Khu vực quản trị" title="Xin chào, quản trị viên" subtitle="Quản lý sản phẩm, đơn hàng và xem phân tích bán hàng.">
            {forgot ? (
                <ForgotPassword
                    initialEmail={form.email}
                    onBack={() => setForgot(false)}
                    onDone={(email, message) => { setForm({ email, password: '' }); setForgot(false); setError(message); }}
                />
            ) : (
                <>
            <div className="text-center mb-6">
                <ShieldCheck size={44} className="mx-auto text-fuchsia-600" />
                <h2 className="mt-2 text-2xl font-bold">Đăng nhập quản trị</h2>
                <p className="text-sm text-slate-500">Chỉ dành cho quản trị viên</p>
            </div>

            <form onSubmit={submit} className="space-y-4">
                {error && <p role="alert" className="page-enter bg-red-50 text-red-700 text-sm font-semibold rounded-xl p-3">{error}</p>}
                <label className="block text-sm font-semibold">
                    Email
                    <input type="email" name="email" value={form.email} onChange={change} required autoComplete="username" className="auth-input mt-1 px-4" />
                </label>
                <label className="block text-sm font-semibold">
                    Mật khẩu
                    <span className="relative block mt-1">
                        <input type={showPassword ? 'text' : 'password'} name="password" value={form.password} onChange={change} required autoComplete="current-password" className="auth-input pl-4 pr-12" />
                        <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-fuchsia-600">
                            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                        </button>
                    </span>
                </label>
                <button type="button" onClick={() => setForgot(true)} className="block ml-auto text-sm font-semibold text-fuchsia-600 hover:underline">Quên mật khẩu?</button>
                <button type="submit" disabled={loading} className="auth-button">
                    {loading ? <Loader2 size={20} className="animate-spin" /> : 'Vào trang quản trị'}
                </button>
            </form>

            <Link to="/" className="block text-center mt-4 text-sm text-slate-500 hover:text-fuchsia-600">Về cửa hàng</Link>
                </>
            )}
        </AuthShell>
    );
}
