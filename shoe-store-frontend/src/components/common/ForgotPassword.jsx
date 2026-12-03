import React, { useState } from 'react';
import axiosClient from '../../api/axiosClient';
import { Mail, Lock, KeyRound, ArrowLeft, ArrowRight, Loader2, Eye, EyeOff } from 'lucide-react';

// Quên mật khẩu: bước 1 nhập email nhận mã, bước 2 nhập mã và mật khẩu mới
export default function ForgotPassword({ initialEmail = '', onBack, onDone }) {
    const [step, setStep] = useState('email');
    const [email, setEmail] = useState(initialEmail);
    const [code, setCode] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [info, setInfo] = useState('');
    const [devCode, setDevCode] = useState('');

    const sendCode = async (e) => {
        e?.preventDefault();
        setLoading(true);
        setError('');
        try {
            const res = await axiosClient.post('/auth/forgot-password', { email });
            setInfo(res.data.message);
            setDevCode(res.data.devCode || '');
            setStep('reset');
        } catch (err) {
            setError(err.response?.data?.message || 'Không gửi được mã, vui lòng thử lại');
        } finally {
            setLoading(false);
        }
    };

    const reset = async (e) => {
        e.preventDefault();
        if (password !== confirm) return setError('Hai mật khẩu không khớp');
        setLoading(true);
        setError('');
        try {
            const res = await axiosClient.post('/auth/reset-password', { email, code, password });
            onDone(email, res.data.message);
        } catch (err) {
            setError(err.response?.data?.message || 'Không đặt lại được mật khẩu');
            setLoading(false);
        }
    };

    return (
        <div className="page-enter">
            <button type="button" onClick={onBack} className="mb-4 flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-fuchsia-600">
                <ArrowLeft size={16} /> Quay lại đăng nhập
            </button>
            <h2 className="mb-2 text-2xl font-bold text-center">Quên mật khẩu</h2>
            <p className="mb-5 text-sm text-center text-slate-500">
                {step === 'email' ? 'Nhập email đã đăng ký, chúng tôi sẽ gửi mã xác nhận 6 số.' : `Nhập mã đã gửi tới ${email} và đặt mật khẩu mới.`}
            </p>

            {error && <p role="alert" className="page-enter mb-4 p-3 bg-amber-50 text-amber-700 text-sm font-semibold rounded-xl">{error}</p>}
            {step === 'reset' && info && !error && <p className="mb-4 p-3 bg-sky-50 text-sky-700 text-sm rounded-xl">{info}</p>}
            {step === 'reset' && devCode && (
                <p className="mb-4 p-3 bg-fuchsia-50 text-fuchsia-700 text-sm rounded-xl">
                    Mã thử nghiệm: <b className="text-lg tracking-[0.3em]">{devCode}</b>
                </p>
            )}

            {step === 'email' ? (
                <form onSubmit={sendCode} className="space-y-4">
                    <label className="block text-sm font-semibold">
                        Email
                        <span className="relative block mt-1">
                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" className="auth-input pl-11 pr-4" placeholder="name@email.com" />
                        </span>
                    </label>
                    <button type="submit" disabled={loading} className="auth-button">
                        {loading ? <Loader2 className="animate-spin" /> : <>Gửi mã xác nhận <ArrowRight size={20} /></>}
                    </button>
                </form>
            ) : (
                <form onSubmit={reset} className="space-y-4">
                    <label className="block text-sm font-semibold">
                        Mã xác nhận
                        <span className="relative block mt-1">
                            <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                            <input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} required inputMode="numeric" autoComplete="one-time-code" className="auth-input pl-11 pr-4 tracking-[0.3em]" placeholder="000000" />
                        </span>
                    </label>
                    <label className="block text-sm font-semibold">
                        Mật khẩu mới
                        <span className="relative block mt-1">
                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                            <input type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" className="auth-input pl-11 pr-12" placeholder="Ít nhất 8 ký tự, gồm chữ và số" />
                            <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-fuchsia-600">
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </span>
                    </label>
                    <label className="block text-sm font-semibold">
                        Nhập lại mật khẩu mới
                        <span className="relative block mt-1">
                            <Lock className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                            <input type={showPassword ? 'text' : 'password'} value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password" className="auth-input pl-11 pr-4" placeholder="••••••••" />
                        </span>
                    </label>
                    <button type="submit" disabled={loading || code.length !== 6} className="auth-button">
                        {loading ? <Loader2 className="animate-spin" /> : <>Đặt lại mật khẩu <ArrowRight size={20} /></>}
                    </button>
                    <button type="button" onClick={() => sendCode()} disabled={loading} className="w-full text-sm font-semibold text-fuchsia-600 hover:underline disabled:opacity-50">
                        Chưa nhận được mã? Gửi lại
                    </button>
                </form>
            )}
        </div>
    );
}
