import { Link } from 'react-router-dom';
import { Banknote, CreditCard, ArrowUp } from 'lucide-react';
import Logo from '../../common/Logo';
import NewsletterSignup from '../../common/NewsletterSignup';
import { BRAND, CONTACT } from '../../../config/brand';

const COLUMNS = [
    {
        title: BRAND.name,
        links: [['Tất cả sản phẩm', '/products'], ['Bộ sưu tập', '/collections'], ['Giày dưới 1,5 triệu', '/products?max=1500&sort=price_asc'], ['Nike', '/products?brand=Nike'], ['Adidas', '/products?brand=Adidas'], ['New Balance', '/products?brand=New%20Balance']],
    },
    {
        title: 'Hỗ trợ khách hàng',
        links: [['Tra cứu đơn hàng', '/track'], ['Đơn hàng của tôi', '/my-orders'], ['Đăng nhập / Đăng ký', '/auth/login'], ['Sản phẩm yêu thích', '/wishlist'], ['Giỏ hàng', '/cart'], ['Hồ sơ và sổ địa chỉ', '/profile']],
    },
];

const POLICIES = ['Giao hàng toàn quốc, kiểm tra hàng trước khi thanh toán', 'Đổi size trong 7 ngày', 'Bảo hành 12 tháng, cam kết chính hãng', 'Thanh toán an toàn qua VNPAY'];

// Chân trang trắng, bốn cột gọn như các trang thời trang
export default function UserFooter() {
    return (
        <footer className="mt-auto pb-20 md:pb-0 bg-white text-black">
            <NewsletterSignup />

            <div className="border-t border-slate-300">
                <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-12 grid grid-cols-2 lg:grid-cols-4 gap-x-8 gap-y-10 text-sm">
                    <div className="col-span-2 lg:col-span-1 space-y-3">
                        <p className="font-semibold uppercase">Thông tin liên hệ</p>
                        <p className="text-slate-600 leading-relaxed">{CONTACT.address}</p>
                        <p className="text-slate-600">Hotline: <a href={`tel:${CONTACT.phone.replace(/\s/g, '')}`} className="font-semibold text-black hover:underline">{CONTACT.phone}</a></p>
                        <p className="text-slate-600"><a href={`mailto:${CONTACT.email}`} className="hover:underline">{CONTACT.email}</a></p>
                        <p className="text-slate-600">{CONTACT.hours}</p>
                    </div>

                    {COLUMNS.map((col) => (
                        <nav key={col.title} aria-label={col.title}>
                            <p className="font-semibold uppercase mb-4">{col.title}</p>
                            <ul className="space-y-2.5">
                                {col.links.map(([label, to]) => (
                                    <li key={label}><Link to={to} className="text-slate-600 hover:text-black hover:underline underline-offset-4">{label}</Link></li>
                                ))}
                            </ul>
                        </nav>
                    ))}

                    <div>
                        <p className="font-semibold uppercase mb-4">Chính sách</p>
                        <ul className="space-y-2.5 text-slate-600">
                            {POLICIES.map((p) => <li key={p}>{p}</li>)}
                        </ul>
                        <p className="font-semibold uppercase mt-8 mb-3">Hình thức thanh toán</p>
                        <div className="flex gap-2" aria-label="Phương thức thanh toán">
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 text-xs"><Banknote size={14} /> COD</span>
                            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-300 text-xs"><CreditCard size={14} /> VNPAY</span>
                        </div>
                    </div>
                </div>

                <div className="border-t border-slate-200">
                    <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-6 pr-20 md:pr-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 text-xs text-slate-500">
                        <div className="flex items-center gap-4">
                            <Logo size="w-6 h-6" textClass="text-sm" />
                            <p>© {new Date().getFullYear()} {BRAND.name}. Bảo lưu mọi quyền.</p>
                        </div>
                        <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })} className="inline-flex items-center gap-1.5 whitespace-nowrap font-medium text-black hover:underline underline-offset-4 md:mr-44">
                            Lên đầu trang <ArrowUp size={14} />
                        </button>
                    </div>
                </div>
            </div>
        </footer>
    );
}
