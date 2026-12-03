import { Suspense, useEffect } from 'react';
import { Outlet, Link, useLocation } from 'react-router-dom';
import { Home, ShoppingBag, User, Search } from 'lucide-react';
import UserHeader from './userHeader';
import UserFooter from './UserFooter';
import ChatWidget from '../../ai/ChatWidget';
import { PromoBar } from '../../promo/PromoBanner';

const UserLayout = () => {
    const location = useLocation();

    useEffect(() => {
        if (!location.hash) window.scrollTo(0, 0);
    }, [location.pathname, location.hash]);

    const navItems = [
        { icon: Home, label: 'Trang chủ', path: '/' },
        { icon: Search, label: 'Tìm kiếm', path: '/products', opensSearch: true },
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
                    if (item.opensSearch) {
                        return (
                            <button key={item.path} type="button" onClick={() => window.dispatchEvent(new Event('open-search'))} className="flex flex-col items-center gap-1">
                                <Icon size={22} className="text-gray-400" />
                                <span className="text-[10px] font-bold text-gray-400">{item.label}</span>
                            </button>
                        );
                    }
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

            <UserFooter />
        </div>
    );
};

export default UserLayout;