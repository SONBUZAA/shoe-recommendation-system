/* eslint-disable no-unused-vars */
import { Link } from 'react-router-dom';
import { Truck, RefreshCw, ShieldCheck, Headphones, MapPin, Phone, Mail, Clock, ArrowUp, Banknote, CreditCard } from 'lucide-react';
import Logo from '../../common/Logo';
import { BRAND, CONTACT } from '../../../config/brand';

const PROMISES = [
    { icon: Truck, title: 'Giao hàng nhanh', text: 'Miễn phí cho đơn từ 2 triệu' },
    { icon: RefreshCw, title: 'Đổi size 7 ngày', text: 'Đổi miễn phí nếu không vừa chân' },
    { icon: ShieldCheck, title: 'Bảo hành 12 tháng', text: 'Cam kết hàng chính hãng' },
    { icon: Headphones, title: 'Hỗ trợ 24/7', text: 'Tư vấn size tận tình' },
];

const COLUMNS = [
    {
        title: 'Mua sắm',
        links: [
            ['Tất cả sản phẩm', '/products'],
            ['Giày dưới 1,5 triệu', '/products?max=1500&sort=price_asc'],
            ['Bộ sưu tập', '/collections'],
            ['Nike', '/products?brand=Nike'],
            ['Adidas', '/products?brand=Adidas'],
            ['New Balance', '/products?brand=New%20Balance'],
        ],
    },
    {
        title: 'Hỗ trợ khách hàng',
        links: [
            ['Tra cứu đơn hàng', '/track'],
            ['Đơn hàng của tôi', '/my-orders'],
            ['Chọn size phù hợp', '/products'],
            ['Giỏ hàng', '/cart'],
        ],
    },
    {
        title: 'Tài khoản',
        links: [
            ['Hồ sơ & sổ địa chỉ', '/profile'],
            ['Sản phẩm yêu thích', '/wishlist'],
            ['Đăng nhập / Đăng ký', '/auth/login'],
        ],
    },
];

const POLICIES = ['Giao hàng toàn quốc, kiểm tra hàng trước khi thanh toán', 'Đổi size trong 7 ngày', 'Bảo hành 12 tháng, cam kết chính hãng', 'Thanh toán an toàn qua VNPAY'];

const Contact = ({ icon: Icon, children, href }) => {
    const body = <><Icon size={16} className="mt-0.5 shrink-0 text-orange-500" /><span>{children}</span></>;
    return href
        ? <a href={href} className="flex gap-3 hover:text-blue-700 transition-colors">{body}</a>
        : <p className="flex gap-3">{body}</p>;
};

export default function UserFooter() {
    return (
        <footer className="bg-blue-50 text-slate-700 border-t border-blue-100 mt-auto pb-16 md:pb-0">
            {/* Cam kết */}
            <div className="border-b border-blue-200/70">
                <div className="max-w-7xl mx-auto px-4 py-7 grid grid-cols-2 lg:flex lg:justify-between gap-x-6 gap-y-5">
                    {PROMISES.map(({ icon: Icon, title, text }) => (
                        <div key={title} className="flex items-start gap-3">
                            <span className="p-2.5 rounded-xl bg-white text-orange-500 shadow-sm border border-blue-100 shrink-0"><Icon size={20} /></span>
                            <div>
                                <p className="font-bold text-blue-900 text-sm">{title}</p>
                                <p className="text-xs text-slate-600 mt-0.5">{text}</p>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* Nội dung chính */}
            <div className="max-w-7xl mx-auto px-4 py-12 grid grid-cols-2 lg:grid-cols-12 gap-x-8 gap-y-10 text-sm">
                <div className="col-span-2 lg:col-span-4 space-y-5">
                    <Logo />
                    <p className="text-slate-600 max-w-xs leading-relaxed">{BRAND.tagline}. Giày chính hãng từ hơn 20 thương hiệu, tư vấn size và gợi ý riêng cho bạn bằng AI.</p>
                    <div className="space-y-3">
                        <Contact icon={MapPin}>{CONTACT.address}</Contact>
                        <Contact icon={Phone} href={`tel:${CONTACT.phone.replace(/\s/g, '')}`}>Hotline: <b className="text-blue-900">{CONTACT.phone}</b></Contact>
                        <Contact icon={Mail} href={`mailto:${CONTACT.email}`}>{CONTACT.email}</Contact>
                        <Contact icon={Clock}>{CONTACT.hours}</Contact>
                    </div>
                </div>

                {COLUMNS.map((col) => (
                    <nav key={col.title} aria-label={col.title} className="lg:col-span-2">
                        <p className="font-bold text-blue-900 mb-4">{col.title}</p>
                        <ul className="space-y-2.5">
                            {col.links.map(([label, to]) => (
                                <li key={label}><Link to={to} className="text-slate-600 hover:text-blue-700 hover:underline underline-offset-4 transition-colors">{label}</Link></li>
                            ))}
                        </ul>
                    </nav>
                ))}

                <div className="col-span-2 lg:col-span-2">
                    <p className="font-bold text-blue-900 mb-4">Chính sách</p>
                    <ul className="space-y-2.5 text-slate-600">
                        {POLICIES.map((p) => <li key={p} className="flex gap-2"><span className="text-orange-500">•</span>{p}</li>)}
                    </ul>
                </div>
            </div>

            {/* Chân dưới */}
            <div className="border-t border-blue-200/70">
                <div className="max-w-7xl mx-auto px-4 py-5 flex flex-col md:flex-row items-center justify-between gap-4 text-xs text-slate-500">
                    <div className="flex items-center gap-4">
                        <p>© {new Date().getFullYear()} {BRAND.name}. Bảo lưu mọi quyền.</p>
                        <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="inline-flex items-center gap-1.5 font-semibold text-slate-700 hover:text-blue-700">
                            Lên đầu trang <ArrowUp size={14} />
                        </button>
                    </div>
                    <div className="flex items-center gap-2 md:mr-44" aria-label="Phương thức thanh toán">
                        <span className="mr-1">Thanh toán:</span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-blue-100 text-slate-700"><Banknote size={14} /> COD</span>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-blue-100 text-slate-700"><CreditCard size={14} /> VNPAY</span>
                    </div>
                </div>
            </div>
        </footer>
    );
}
