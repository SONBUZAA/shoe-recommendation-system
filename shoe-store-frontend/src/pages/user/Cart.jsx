/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect } from 'react';
import { useFallbackOnError } from '../../utils/fallbackImage';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Trash2, Plus, Minus, ShoppingBag, ArrowLeft, CreditCard } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { useCart } from '../../context/CartContext';
import { API_URL, SERVER_URL } from '../../config/api';
import { colorName } from '../../utils/colorName';
import { shippingFee, FREE_SHIPPING_FROM } from '../../utils/shipping';

const Cart = () => {
    const { updateCartCount } = useCart();
    const [cartData, setCartData] = useState(null);
    const [loading, setLoading] = useState(true);

    // Sử dụng biến môi trường từ .env
    const BASE_URL = SERVER_URL; // Lấy URL gốc (http://localhost:5000) để hiện ảnh
    const token = localStorage.getItem('token');

    // 1. Lấy dữ liệu giỏ hàng
    const fetchCart = async () => {
        try {
            const response = await axios.get(`${API_URL}/cart/`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCartData(response.data.data);
        } catch (error) {
            console.error("Lỗi lấy giỏ hàng:", error);
            toast.error("Không thể tải giỏ hàng");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCart();
    }, []);

    // 2. Cập nhật số lượng
    const updateQuantity = async (itemId, newQuantity) => {
        if (newQuantity < 1) return;
        const stock = cartData?.items?.find((i) => i.id === itemId)?.variant?.stock;
        if (stock != null && newQuantity > stock) return toast.error(`Chỉ còn ${stock} đôi trong kho`);
        try {
            await axios.put(`${API_URL}/cart/item/${itemId}`,
                { quantity: newQuantity },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            setCartData(prev => ({
                ...prev,
                items: prev.items.map(item =>
                    item.id === itemId ? { ...item, quantity: newQuantity } : item
                )
            }));
            updateCartCount();
        } catch (error) {
            toast.error("Lỗi cập nhật số lượng");
            console.log(error);

        }
    };

    // 3. Xóa sản phẩm
    const removeItem = async (itemId) => {
        toast((t) => (
            <span className="flex items-center gap-3 font-medium">
                Xóa sản phẩm này?
                <button
                    className="bg-red-500 text-white px-3 py-1 rounded-lg text-xs"
                    onClick={async () => {
                        toast.dismiss(t.id);
                        try {
                            await axios.delete(`${API_URL}/cart/item/${itemId}`, {
                                headers: { Authorization: `Bearer ${token}` }
                            });
                            setCartData(prev => ({
                                ...prev,
                                items: prev.items.filter(i => i.id !== itemId)
                            }));
                            updateCartCount();
                            toast.success("Đã xóa khỏi giỏ hàng");
                        } catch (err) {
                            toast.error("Lỗi xóa sản phẩm"); console.log(err);
                        }
                    }}
                >Xóa</button>
            </span>
        ));
    };

    // 4. Xóa sạch giỏ hàng
    const clearCart = async () => {
        if (!window.confirm("Bạn muốn làm trống giỏ hàng?")) return;
        try {
            await axios.delete(`${API_URL}/cart/clear`, {
                headers: { Authorization: `Bearer ${token}` }
            });
            setCartData({ items: [] });
            updateCartCount();
            toast.success("Giỏ hàng đã trống");
        } catch (error) {
            toast.error("Lỗi xóa giỏ hàng"); console.log(error);
        }
    };

    const formatPrice = (price) => {
        return new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(price * 1000);
    };

    const subtotal = cartData?.items?.reduce((sum, item) =>
        sum + (parseFloat(item.variant?.price || 0) * item.quantity), 0) || 0;
    const fee = shippingFee(subtotal);

    if (loading) return (
        <div className="min-h-screen flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-black"></div>
        </div>
    );

    if (!cartData || !cartData.items || cartData.items.length === 0) {
        return (
            <div className="min-h-[70vh] flex flex-col items-center justify-center gap-8 bg-white">
                <div className="relative">
                    <div className="bg-slate-50 p-12 rounded-[3rem] animate-pulse">
                        <ShoppingBag size={80} className="text-slate-200" />
                    </div>
                    <div className="absolute -top-2 -right-2 bg-red-500 w-8 h-8 rounded-full border-4 border-white"></div>
                </div>
                <div className="text-center space-y-2">
                    <h2 className="text-3xl font-black uppercase italic tracking-tighter">Giỏ hàng đang trống</h2>
                    <p className="text-slate-400 font-medium">Có vẻ như bạn chưa chọn được đôi giày nào 👟</p>
                </div>
                <Link to="/products" className="bg-black text-white px-10 py-4 rounded-2xl font-black uppercase text-sm tracking-[0.2em] hover:bg-indigo-600 transition-all shadow-2xl active:scale-95">
                    Khám phá ngay
                </Link>
            </div>
        );
    }

    return (
        <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-10 bg-white min-h-screen">
            <Toaster position="bottom-right" />

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12 border-b border-slate-100 pb-8">
                <div className="space-y-4">
                    <Link to="/products" className="inline-flex items-center gap-2 text-slate-400 hover:text-black font-bold text-xs uppercase tracking-widest transition-all">
                        <ArrowLeft size={16} /> Quay lại cửa hàng
                    </Link>
                    <h1 className="text-3xl md:text-4xl font-semibold uppercase tracking-tight">Giỏ hàng</h1>
                </div>
                <div className="flex items-center gap-4">
                    <span className="text-sm text-slate-500">{cartData.items.length} sản phẩm</span>
                    <button onClick={clearCart} className="text-sm font-medium text-slate-500 hover:text-orange-600 underline underline-offset-4 transition-colors">Xóa tất cả</button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
                {/* Danh sách sản phẩm */}
                <div className="lg:col-span-8 space-y-8">
                    {cartData.items.map((item) => (
                        <div key={item.id} className="flex flex-col sm:flex-row gap-8 pb-8 border-b border-slate-50 group">
                            {/* Ảnh sản phẩm */}
                            <div className="w-full sm:w-40 aspect-[4/5] sm:aspect-auto sm:h-52 overflow-hidden bg-slate-100 relative shrink-0">
                                <img
                                    src={item.variant?.product?.image?.startsWith('http') ? item.variant.product.image : `${BASE_URL}/${item.variant?.product?.image}`}
                                    className="w-full h-full object-cover transition-transform duration-700"
                                    alt="Product"
                                    onError={useFallbackOnError}
                                />
                                <div className="absolute inset-0 bg-black/5 group-hover:bg-transparent transition-all"></div>
                            </div>

                            {/* Chi tiết */}
                            <div className="flex-1 flex flex-col py-2">
                                <div className="flex justify-between items-start">
                                    <div>
                                        <h3 className="font-semibold text-lg text-black uppercase tracking-tight mb-2">
                                            {item.variant?.product?.name}
                                        </h3>
                                        <div className="flex items-center gap-3">
                                            <span className="px-3 py-1 border border-slate-300 text-[11px] font-medium uppercase tracking-wide text-slate-600">Size: {item.variant?.size}</span>
                                            <div className="flex items-center gap-2 px-3 py-1 border border-slate-300">
                                                <div className="w-2 h-2 rounded-full shadow-sm" style={{ backgroundColor: item.variant?.color }}></div>
                                                <span className="text-[11px] font-medium uppercase tracking-wide text-slate-600">{colorName(item.variant?.color)}</span>
                                            </div>
                                        </div>
                                    </div>
                                    <button onClick={() => removeItem(item.id)} className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all">
                                        <Trash2 size={22} />
                                    </button>
                                </div>

                                <div className="flex justify-between items-end mt-auto pt-6">
                                    {/* Bộ tăng giảm số lượng */}
                                    <div>
                                    <div className="flex items-center gap-5 border border-slate-300 px-4 h-11">
                                        <button onClick={() => updateQuantity(item.id, item.quantity - 1)} disabled={item.quantity <= 1} aria-label="Giảm số lượng" className="text-slate-400 hover:text-black transition-colors disabled:opacity-30 disabled:hover:text-slate-400"><Minus size={16} /></button>
                                        <span className="text-base font-semibold w-4 text-center">{item.quantity}</span>
                                        <button onClick={() => updateQuantity(item.id, item.quantity + 1)} disabled={item.variant?.stock != null && item.quantity >= item.variant.stock} aria-label="Tăng số lượng" className="text-slate-400 hover:text-black transition-colors disabled:opacity-30 disabled:hover:text-slate-400"><Plus size={16} /></button>
                                    </div>
                                        {item.variant?.stock != null && item.variant.stock <= 5 && (
                                            <span className="block mt-1.5 text-xs font-bold text-orange-600">{item.variant.stock === 0 ? 'Hết hàng' : `Chỉ còn ${item.variant.stock}`}</span>
                                        )}
                                    </div>
                                    <div className="text-right">
                                        <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-1">Thành tiền</p>
                                        <p className="font-semibold text-xl text-black">{formatPrice(item.variant?.price * item.quantity)}</p>
                                        {item.variant?.discountPercent > 0 && (
                                            <p className="text-xs text-slate-400"><s>{formatPrice(item.variant.originalPrice * item.quantity)}</s> <span className="text-red-600 font-bold">-{item.variant.discountPercent}%</span></p>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>

                {/* Tóm tắt đơn hàng */}
                <div className="lg:col-span-4">
                    <div className="border border-black p-8 sticky top-28">
                        <h2 className="text-lg font-semibold uppercase tracking-tight mb-8 flex items-center gap-3">
                            <CreditCard size={20} /> Tóm tắt đơn hàng
                        </h2>

                        <div className="space-y-4 mb-8 border-b border-slate-200 pb-8">
                            <div className="flex justify-between items-center">
                                <span className="text-slate-500 text-sm">Tạm tính</span>
                                <span className="font-semibold">{formatPrice(subtotal)}</span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className="text-slate-500 text-sm">Vận chuyển</span>
                                {fee === 0
                                    ? <span className="text-green-700 font-semibold text-sm">Miễn phí</span>
                                    : <span className="font-semibold">{formatPrice(fee)}</span>}
                            </div>
                            {fee > 0 && (
                                <p className="text-xs text-slate-500">Mua thêm {formatPrice(FREE_SHIPPING_FROM - subtotal)} để được miễn phí giao hàng</p>
                            )}
                        </div>

                        <div className="mb-8">
                            <p className="text-slate-500 text-sm mb-1">Tổng cộng</p>
                            <p className="text-3xl font-semibold">{formatPrice(subtotal + fee)}</p>
                        </div>

                        <Link to="/checkout" className="block w-full h-14 leading-[3.5rem] rounded-full bg-black hover:bg-orange-600 text-white font-semibold uppercase text-sm tracking-wide transition-colors text-center">
                            <span className="relative z-10">Thanh toán ngay</span>
                        </Link>

                        <div className="mt-8 flex justify-center gap-4 opacity-30 grayscale">
                            {/* Thêm các icon thanh toán nếu muốn */}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Cart;