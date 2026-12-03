/* eslint-disable no-unused-vars */
import Logo from '../../common/Logo';
import SearchOverlay from '../../common/SearchOverlay';
import React, { useState, useMemo, useEffect } from 'react';
import {
    ShoppingBag, User, Search, Menu, Settings, LogOut, X, ChevronRight,
    ClipboardList, Heart, UserCircle, Phone
} from 'lucide-react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useCart } from '../../../context/CartContext';
import { useWishlist } from '../../../utils/wishlist';
import { imageUrl } from '../../../utils/imageUrl';
import { BRANDS } from '../../../config/brands';
import { CONTACT } from '../../../config/brand';
import { logout } from '../../../utils/logout';

const NAV = [['/products', 'Sản phẩm'], ['/collections', 'Bộ sưu tập'], ['/track', 'Tra cứu đơn']];

// Header kiểu thời trang tối giản: nút Menu bên trái, logo ở giữa, tìm kiếm / tài khoản / giỏ hàng bên phải
const UserHeader = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const { cartCount, updateCartCount } = useCart();
    const { items: wishlist } = useWishlist();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);

    // Phím / mở ô tìm kiếm (khi không đang gõ trong ô nhập khác); thanh dưới trên điện thoại cũng gửi sự kiện này
    useEffect(() => {
        const onKey = (e) => {
            if (e.key !== '/' || e.ctrlKey || e.metaKey || /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName)) return;
            e.preventDefault();
            setSearchOpen(true);
        };
        const open = () => setSearchOpen(true);
        window.addEventListener('keydown', onKey);
        window.addEventListener('open-search', open);
        return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('open-search', open); };
    }, []);

    useEffect(() => {
        updateCartCount();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [location.pathname]);

    // Khoá cuộn trang và cho phép Esc đóng khi menu đang mở
    useEffect(() => {
        if (!isMenuOpen) return undefined;
        const onKey = (e) => e.key === 'Escape' && setIsMenuOpen(false);
        window.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
    }, [isMenuOpen]);

    const user = useMemo(() => {
        try {
            const userData = localStorage.getItem('user');
            return userData ? JSON.parse(userData) : null;
        } catch {
            return null;
        }
    }, []);

    const handleLogout = async () => {
        await logout();
        navigate('/auth/login');
        window.location.reload();
    };

    const closeMenu = () => setIsMenuOpen(false);
    const iconBtn = 'relative p-2.5 rounded-full text-black hover:bg-slate-100 transition-colors';

    return (
        <>
            <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
                <div className="px-4 md:px-8 h-16 md:h-[72px] grid grid-cols-[1fr_auto_1fr] items-center gap-4">
                    {/* Trái: Menu + điều hướng nhanh */}
                    <div className="flex items-center gap-5">
                        <button onClick={() => setIsMenuOpen(true)} aria-label="Mở menu" aria-expanded={isMenuOpen}
                            className="flex items-center gap-2 h-10 px-4 rounded-full border border-black text-sm font-semibold hover:bg-black hover:text-white transition-colors">
                            <Menu size={18} /> <span className="hidden sm:inline">Menu</span>
                        </button>
                        <nav className="hidden xl:flex items-center gap-6 text-sm font-medium uppercase tracking-wide">
                            {NAV.map(([to, label]) => (
                                <Link key={to} to={to} className={`py-1 border-b-2 transition-colors ${location.pathname === to ? 'border-black' : 'border-transparent hover:border-slate-300'}`}>{label}</Link>
                            ))}
                        </nav>
                    </div>

                    {/* Giữa: logo */}
                    <Link to="/" className="justify-self-center" aria-label="Trang chủ">
                        <Logo size="w-8 h-8 md:w-9 md:h-9" textClass="text-lg md:text-xl" />
                    </Link>

                    {/* Phải: tìm kiếm, tài khoản, yêu thích, giỏ hàng */}
                    <div className="flex items-center justify-end gap-0.5 md:gap-1">
                        <button type="button" onClick={() => setSearchOpen(true)} aria-label="Tìm kiếm sản phẩm" title="Tìm kiếm (phím /)"
                            className="hidden lg:flex items-center gap-2 h-10 w-56 xl:w-72 px-4 mr-2 rounded-full bg-slate-100 hover:bg-slate-200 text-sm text-slate-500 text-left transition-colors">
                            <Search size={16} className="shrink-0 text-black" />
                            <span className="flex-1 truncate">Tìm giày, hãng, mô tả…</span>
                            <kbd className="text-[10px] font-semibold border border-slate-300 rounded px-1.5">/</kbd>
                        </button>
                        <button type="button" onClick={() => setSearchOpen(true)} aria-label="Tìm kiếm sản phẩm" className={`${iconBtn} lg:hidden`}>
                            <Search size={20} />
                        </button>

                        <div className="hidden md:block relative group">
                            {user ? (
                                <>
                                    <Link to="/profile" aria-label="Tài khoản" className={`${iconBtn} flex`}>
                                        {user.image ? <img src={imageUrl(user.image)} alt="" className="w-5 h-5 rounded-full object-cover" /> : <User size={20} />}
                                    </Link>
                                    <div className="absolute right-0 top-full w-64 bg-white border border-slate-200 shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-opacity duration-200 z-50">
                                        <div className="px-4 py-3 border-b border-slate-100">
                                            <p className="text-[11px] uppercase tracking-wider text-slate-500">Đăng nhập với</p>
                                            <p className="text-sm font-semibold truncate">{user.email}</p>
                                        </div>
                                        <div className="py-1 text-sm">
                                            {user.role?.code === 'admin' && (
                                                <Link to="/admin" className="flex items-center gap-3 px-4 py-2.5 font-semibold text-orange-600 hover:bg-slate-50"><Settings size={16} /> Quản trị hệ thống</Link>
                                            )}
                                            <Link to="/profile" className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50"><UserCircle size={16} /> Hồ sơ và địa chỉ</Link>
                                            <Link to="/my-orders" className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50"><ClipboardList size={16} /> Đơn hàng của tôi</Link>
                                            <button onClick={handleLogout} className="w-full flex items-center gap-3 px-4 py-2.5 text-left text-slate-600 hover:bg-slate-50"><LogOut size={16} /> Đăng xuất</button>
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <Link to="/auth/login" aria-label="Đăng nhập" className={`${iconBtn} flex`}><User size={20} /></Link>
                            )}
                        </div>

                        <Link to="/wishlist" aria-label="Yêu thích" className={iconBtn}>
                            <Heart size={20} />
                            {wishlist.length > 0 && <span className="absolute top-1 right-0.5 bg-black text-white text-[9px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center font-bold">{wishlist.length}</span>}
                        </Link>
                        <Link to="/cart" aria-label="Giỏ hàng" className={iconBtn}>
                            <ShoppingBag size={20} />
                            {cartCount > 0 && <span className="absolute top-1 right-0.5 bg-orange-600 text-white text-[9px] min-w-4 h-4 px-1 rounded-full flex items-center justify-center font-bold">{cartCount}</span>}
                        </Link>
                    </div>
                </div>
            </header>

            {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}

            {/* Menu bên trái: điều hướng chính, danh sách hãng, tài khoản */}
            <div className={`fixed inset-0 bg-black/50 z-[60] transition-opacity duration-300 ${isMenuOpen ? 'opacity-100 visible' : 'opacity-0 invisible'}`} onClick={closeMenu} />
            <aside aria-label="Menu" aria-hidden={!isMenuOpen}
                className={`fixed top-0 left-0 bottom-0 w-[88%] max-w-md bg-white z-[70] transition-transform duration-300 ease-out flex flex-col ${isMenuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
                <div className="flex items-center justify-between px-6 h-16 border-b border-slate-200 shrink-0">
                    <Logo size="w-8 h-8" textClass="text-lg" />
                    <button onClick={closeMenu} aria-label="Đóng menu" className="p-2 rounded-full hover:bg-slate-100"><X size={22} /></button>
                </div>

                <div className="flex-1 overflow-y-auto px-6 py-6">
                    <ul className="space-y-1">
                        {[['/', 'Trang chủ'], ...NAV, ['/wishlist', 'Yêu thích']].map(([to, label]) => (
                            <li key={to}>
                                <Link to={to} onClick={closeMenu} className="flex items-center justify-between py-3 text-2xl font-semibold uppercase tracking-tight hover:text-orange-600 transition-colors">
                                    {label} <ChevronRight size={20} className="text-slate-300" />
                                </Link>
                            </li>
                        ))}
                    </ul>

                    <p className="mt-8 mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Thương hiệu</p>
                    <ul className="grid grid-cols-2 gap-x-6 gap-y-1">
                        {BRANDS.map((b) => (
                            <li key={b}><Link to={`/products?brand=${encodeURIComponent(b)}`} onClick={closeMenu} className="block py-1.5 text-sm text-slate-700 hover:text-black hover:underline underline-offset-4">{b}</Link></li>
                        ))}
                    </ul>

                    <p className="mt-8 mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Tài khoản</p>
                    <ul className="space-y-1 text-sm">
                        <li><Link to="/profile" onClick={closeMenu} className="block py-1.5 hover:underline underline-offset-4">Hồ sơ và sổ địa chỉ</Link></li>
                        <li><Link to="/my-orders" onClick={closeMenu} className="block py-1.5 hover:underline underline-offset-4">Đơn hàng của tôi</Link></li>
                        <li><Link to="/cart" onClick={closeMenu} className="block py-1.5 hover:underline underline-offset-4">Giỏ hàng ({cartCount})</Link></li>
                        {user?.role?.code === 'admin' && <li><Link to="/admin" onClick={closeMenu} className="block py-1.5 font-semibold text-orange-600 hover:underline underline-offset-4">Quản trị hệ thống</Link></li>}
                    </ul>
                </div>

                <div className="px-6 py-5 border-t border-slate-200 space-y-3 shrink-0">
                    {user ? (
                        <button onClick={handleLogout} className="w-full h-12 rounded-full border border-black text-sm font-semibold hover:bg-black hover:text-white transition-colors flex items-center justify-center gap-2"><LogOut size={16} /> Đăng xuất</button>
                    ) : (
                        <Link to="/auth/login" onClick={closeMenu} className="w-full h-12 rounded-full bg-black text-white text-sm font-semibold flex items-center justify-center gap-2 hover:bg-slate-800"><User size={16} /> Đăng nhập / Đăng ký</Link>
                    )}
                    <a href={`tel:${CONTACT.phone.replace(/\s/g, '')}`} className="flex items-center justify-center gap-2 text-sm text-slate-600 hover:text-black"><Phone size={14} /> Hotline {CONTACT.phone}</a>
                </div>
            </aside>
        </>
    );
};

export default UserHeader;
