import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axiosClient from '../api/axiosClient';
import AuthShell from '../components/common/AuthShell';
import ForgotPassword from '../components/common/ForgotPassword';
import {
    Mail, Lock, ArrowRight, Loader2,
    Eye, EyeOff, UserPlus,
    LogIn, CheckCircle2
} from 'lucide-react';

export default function Auth({ onLoginSuccess }) {
    const navigate = useNavigate();
    const location = useLocation();
    const [mode, setMode] = useState('login');
    const [loading, setLoading] = useState(false);
    const [isSuccess, setIsSuccess] = useState(false);
    // Trang khác chuyển sang kèm lời nhắn (ví dụ: cần đăng nhập để mua hàng)
    const [error, setError] = useState(location.state?.message || '');
    const [showPassword, setShowPassword] = useState(false);

    const [rememberMe, setRememberMe] = useState(() => {
        return !!localStorage.getItem('rememberedEmail');
    });

    const [formData, setFormData] = useState(() => {
        const savedEmail = localStorage.getItem('rememberedEmail');
        return {
            first_name: '',
            last_name: '',
            email: savedEmail || '',
            password: ''
        };
    });

    const handleChange = (e) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');

        const endpoint = mode === 'login' ? '/auth/login' : '/auth/register';
        const payload = mode === 'login'
            ? { email: formData.email, password: formData.password }
            : formData;

        try {
            // Sử dụng axiosClient đã cấu hình sẵn baseURL
            const res = await axiosClient.post(endpoint, payload);
            const { success, user } = res.data;

            if (success && user && user.role?.code === 'admin') {
                setError('Tài khoản quản trị vui lòng đăng nhập tại trang /admin/login');
                setLoading(false);
            } else if (success && user) {
                // 1. Lưu thông tin vào Storage
                localStorage.setItem('token', 'session'); // chỉ là cờ đã đăng nhập; token thật nằm trong cookie HttpOnly
                localStorage.setItem('user', JSON.stringify(user));

                if (mode === 'login' && rememberMe) {
                    localStorage.setItem('rememberedEmail', formData.email);
                } else {
                    localStorage.removeItem('rememberedEmail');
                }

                // 2. Hiệu ứng thành công
                setIsSuccess(true);

                // 3. Điều hướng sau 1.5s
                setTimeout(() => {
                    if (onLoginSuccess) onLoginSuccess(user);

                    // Quay lại trang khách đang xem trước khi đăng nhập
                    navigate(location.state?.from?.pathname || '/', { replace: true });
                }, 1500);
            } else if (mode === 'register') {
                setMode('login');
                setError('Đăng ký thành công! Mời bạn đăng nhập.');
                setLoading(false);
            }
        } catch (err) {
            // Lấy message lỗi từ backend trả về
            setError(err.response?.data?.message || 'Email hoặc mật khẩu không đúng');
            setLoading(false);
        }
    };

    const isLogin = mode === 'login';
    const switchMode = (next) => { setMode(next); setError(''); };

    return (
        <AuthShell
            badge="Sneaker cho mọi phong cách"
            title={isLogin ? 'Đón đầu xu hướng giày' : 'Gia nhập hội mê giày'}
            subtitle={isLogin ? 'Đăng nhập để lưu giỏ hàng, theo dõi đơn và nhận gợi ý hợp gu.' : 'Tạo tài khoản chỉ mất một phút.'}
        >
            {isSuccess ? (
                <div className="page-enter flex flex-col items-center py-16 text-center">
                    <div className="w-24 h-24 bg-green-100 text-green-600 rounded-full flex items-center justify-center animate-bounce">
                        <CheckCircle2 size={48} />
                    </div>
                    <h2 className="mt-6 text-2xl font-bold">Đăng nhập thành công!</h2>
                    <p className="mt-2 text-slate-500">Đang đưa bạn đến cửa hàng...</p>
                </div>
            ) : mode === 'forgot' ? (
                <ForgotPassword
                    initialEmail={formData.email}
                    onBack={() => switchMode('login')}
                    onDone={(email, message) => {
                        setFormData({ ...formData, email, password: '' });
                        setMode('login');
                        setError(message);
                    }}
                />
            ) : (
                <>
                    {/* Chuyển giữa đăng nhập và đăng ký, nền trượt theo tab đang chọn */}
                    <div className="relative grid grid-cols-2 bg-slate-100 p-1.5 rounded-2xl mb-6">
                        <span className={`absolute inset-y-1.5 left-1.5 w-[calc(50%-0.375rem)] bg-white rounded-xl shadow transition-transform duration-300 ${isLogin ? '' : 'translate-x-full'}`} />
                        <button type="button" onClick={() => switchMode('login')} aria-pressed={isLogin} className={`relative flex items-center justify-center gap-2 py-3 font-bold ${isLogin ? 'text-fuchsia-600' : 'text-slate-500'}`}>
                            <LogIn size={18} /> Đăng nhập
                        </button>
                        <button type="button" onClick={() => switchMode('register')} aria-pressed={!isLogin} className={`relative flex items-center justify-center gap-2 py-3 font-bold ${!isLogin ? 'text-fuchsia-600' : 'text-slate-500'}`}>
                            <UserPlus size={18} /> Đăng ký
                        </button>
                    </div>

                    <h2 className="mb-5 text-2xl font-bold text-center">{isLogin ? 'Chào mừng trở lại!' : 'Bắt đầu ngay hôm nay'}</h2>

                    {error && (
                        <p role="alert" className="page-enter mb-4 p-3 bg-amber-50 text-amber-700 text-sm font-semibold rounded-xl">{error}</p>
                    )}

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {!isLogin && (
                            <div className="page-enter grid grid-cols-2 gap-3">
                                <label className="block text-sm font-semibold">
                                    Họ
                                    <input name="first_name" value={formData.first_name} onChange={handleChange} required className="auth-input mt-1 px-4" placeholder="Nguyễn" />
                                </label>
                                <label className="block text-sm font-semibold">
                                    Tên
                                    <input name="last_name" value={formData.last_name} onChange={handleChange} required className="auth-input mt-1 px-4" placeholder="Hào" />
                                </label>
                            </div>
                        )}

                        <label className="block text-sm font-semibold">
                            Email
                            <span className="relative block mt-1">
                                <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                                <input name="email" type="email" value={formData.email} onChange={handleChange} required autoComplete="username" className="auth-input pl-11 pr-4" placeholder="name@email.com" />
                            </span>
                        </label>

                        <label className="block text-sm font-semibold">
                            Mật khẩu
                            <span className="relative block mt-1">
                                <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                                <input name="password" type={showPassword ? 'text' : 'password'} value={formData.password} onChange={handleChange} required autoComplete={isLogin ? 'current-password' : 'new-password'} minLength={isLogin ? undefined : 8} className="auth-input pl-11 pr-12" placeholder={isLogin ? '••••••••' : 'Ít nhất 8 ký tự, gồm chữ và số'} />
                                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-fuchsia-600">
                                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                                </button>
                            </span>
                        </label>

                        {isLogin && (
                            <div className="flex items-center justify-between">
                                <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                                    <input type="checkbox" className="w-4 h-4 accent-fuchsia-600" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} />
                                    Lưu thông tin
                                </label>
                                <button type="button" onClick={() => switchMode('forgot')} className="text-sm font-semibold text-fuchsia-600 hover:underline">Quên mật khẩu?</button>
                            </div>
                        )}

                        <button type="submit" disabled={loading} className="auth-button">
                            {loading ? <Loader2 className="animate-spin" /> : <>{isLogin ? 'Đăng nhập ngay' : 'Tạo tài khoản'} <ArrowRight size={20} /></>}
                        </button>
                    </form>
                </>
            )}
        </AuthShell>
    );
}
