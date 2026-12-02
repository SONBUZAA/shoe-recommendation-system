import Logo from '../../common/Logo';
import { Suspense, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Home, ShoppingBag, User, Search } from 'lucide-react';
import UserHeader from './userHeader';
import ChatWidget from '../../ai/ChatWidget';
import { PromoBar } from '../../promo/PromoBanner';
import { BRAND } from '../../../config/brand';

const UserLayout = () => {
    const location = useLocation();

    useEffect(() => {
        if (!location.hash) window.scrollTo(0, 0);
    }, [location.pathname, location.hash]);

    const navItems = [
        { icon: Home, label: 'Trang chủ', path: '/' },
        { icon: Search, label: 'Tìm kiếm', path: '/products' },
        { icon: ShoppingBag, label: 'Giỏ hàng', path: '/cart' },
        { icon: User, label: 'Tôi', path: '/profile' },
    ];

    return (
        <div className="flex flex-col min-h-screen bg-white">
            {/* Header - Ẩn bớt các thành phần thừa trên Mobile */}
            <PromoBar />
            <UserHeader />

            {/* Main Content */}
            <main className="flex-1 pb-20 md:pb-0">
                <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-12"><div className="skeleton h-64 rounded-3xl" /></div>}>
                    <div key={location.pathname} className="page-enter">
                        <Outlet />
                    </div>
                </Suspense>
            </main>

            <ChatWidget />

            {/* Mobile Bottom Navigation - Chỉ hiện trên màn hình < 768px */}
            <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 px-6 py-3 flex justify-between items-center z-50 shadow-[0_-4px_10px_rgba(0,0,0,0.03)]">
                {navItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = location.pathname === item.path;
                    return (
                        <Link key={item.path} to={item.path} className="flex flex-col items-center gap-1">
                            <Icon size={22} className={isActive ? 'text-blue-600' : 'text-gray-400'} />
                            <span className={`text-[10px] font-bold ${isActive ? 'text-blue-600' : 'text-gray-400'}`}>
                                {item.label}
                            </span>
                        </Link>
                    );
                })}
            </nav>

            {/* Footer - Chỉ hiện trên Desktop */}
            <footer className="hidden md:block bg-blue-950 text-blue-100 py-14">
                <div className="max-w-7xl mx-auto px-8 grid grid-cols-3 gap-8 text-sm">
                    <div>
                        <Logo tone="light" />
                        <p className="mt-2 text-blue-200">{BRAND.tagline}</p>
                    </div>
                    <div className="space-y-2">
                        <p className="font-bold text-white">Mua sắm</p>
                        <Link to="/products" className="block hover:text-white">Tất cả sản phẩm</Link>
                        <Link to="/collections" className="block hover:text-white">Bộ sưu tập</Link>
                        <Link to="/my-orders" className="block hover:text-white">Đơn hàng của tôi</Link>
                    </div>
                    <p className="self-end text-right text-blue-300">© {new Date().getFullYear()} {BRAND.name}</p>
                </div>
            </footer>
        </div>
    );
};

export default UserLayout;