import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Package, Clock, CheckCircle2, XCircle, ShoppingBag, Truck, CreditCard, Star, Store, ChevronDown, Loader2, Wallet } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import { imageUrl } from '../../utils/imageUrl';
import { formatPrice } from '../../utils/formatPrice';
import { colorName } from '../../utils/colorName';
import { BRAND } from '../../config/brand';

const isPaidOnline = (o) => o.payment_method === 'VNPAY' && ['paid', 'confirmed'].includes(o.status);

// Các mục đơn hàng kiểu Shopee
const TABS = [
    { key: 'all', label: 'Tất cả', test: () => true },
    { key: 'unpaid', label: 'Chờ thanh toán', test: (o) => o.status === 'pending' || (o.payment_method === 'COD' && ['paid', 'confirmed'].includes(o.status)) },
    { key: 'paid', label: 'Đã thanh toán', test: isPaidOnline },
    { key: 'shipping', label: 'Đang giao', test: (o) => o.status === 'shipped' },
    { key: 'delivered', label: 'Đã giao', test: (o) => o.status === 'delivered' },
    { key: 'cancelled', label: 'Đã huỷ', test: (o) => o.status === 'cancelled' }
];

function statusOf(order) {
    switch (order.status) {
        case 'pending':
            return order.payment_method === 'VNPAY'
                ? { label: 'Chờ thanh toán', hint: 'Thanh toán VNPAY để shop chuẩn bị hàng', color: 'text-amber-600', icon: Wallet }
                : { label: 'Chờ xác nhận', hint: 'Thanh toán khi nhận hàng (COD)', color: 'text-amber-600', icon: Clock };
        case 'paid':
        case 'confirmed':
            return order.payment_method === 'VNPAY'
                ? { label: 'Đã thanh toán', hint: 'Shop đang chuẩn bị hàng', color: 'text-blue-600', icon: CreditCard }
                : { label: 'Chờ giao hàng', hint: 'Thanh toán khi nhận hàng (COD)', color: 'text-blue-600', icon: Package };
        case 'shipped':
            return { label: 'Đang giao', hint: 'Đơn hàng đang trên đường tới bạn', color: 'text-indigo-600', icon: Truck };
        case 'delivered':
            return { label: 'Hoàn thành', hint: 'Giao hàng thành công', color: 'text-emerald-600', icon: CheckCircle2 };
        case 'cancelled':
            return { label: 'Đã huỷ', hint: 'Đơn hàng đã bị huỷ', color: 'text-rose-600', icon: XCircle };
        default:
            return { label: order.status, hint: '', color: 'text-slate-600', icon: Package };
    }
}

const MyOrders = () => {
    const navigate = useNavigate();
    const [searchParams, setSearchParams] = useSearchParams();
    const tab = TABS.find((t) => t.key === searchParams.get('tab')) || TABS[0];
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(null);   // id đơn đang xử lý
    const [notice, setNotice] = useState(null);

    const load = useCallback(async () => {
        try {
            const res = await axiosClient.get('/orders/my-orders');
            setOrders(res.data.data);
        } catch (error) {
            console.error('Lỗi lấy đơn hàng:', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { load(); }, [load]);

    // Gọi một thao tác trên đơn rồi tải lại danh sách
    const act = async (orderId, path, { confirm, success, goTab } = {}) => {
        if (confirm && !window.confirm(confirm)) return;
        setBusy(orderId);
        setNotice(null);
        try {
            const res = await axiosClient.post(`/orders/${orderId}/${path}`, path === 'simulate-shipping' ? { step: 'shipped' } : {});
            if (res.data.paymentUrl) {
                window.location.href = res.data.paymentUrl;
                return;
            }
            await load();
            if (success) setNotice({ type: 'ok', text: success });
            if (goTab) setSearchParams({ tab: goTab });
        } catch (error) {
            setNotice({ type: 'error', text: error.response?.data?.message || 'Có lỗi xảy ra, vui lòng thử lại' });
        } finally {
            setBusy(null);
        }
    };

    if (loading) return (
        <div className="min-h-[60vh] flex items-center justify-center">
            <Loader2 className="animate-spin text-black" size={36} />
        </div>
    );

    const shown = orders.filter(tab.test);

    return (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10">
            <div className="flex items-center gap-3 mb-6">
                <div className="bg-black text-white p-3"><ShoppingBag size={24} /></div>
                <div>
                    <h1 className="text-3xl font-semibold uppercase tracking-tight">Đơn mua</h1>
                    <p className="text-slate-400 text-sm">Theo dõi, thanh toán và đánh giá đơn hàng của bạn</p>
                </div>
            </div>

            {/* Thanh mục kiểu Shopee, dính trên cùng khi cuộn */}
            <div className="sticky top-20 z-20 -mx-4 sm:mx-0 bg-white border-b sm:border border-slate-300 overflow-x-auto">
                <div className="flex min-w-max">
                    {TABS.map((t) => {
                        const count = orders.filter(t.test).length;
                        const active = t.key === tab.key;
                        return (
                            <button
                                key={t.key}
                                onClick={() => setSearchParams(t.key === 'all' ? {} : { tab: t.key })}
                                className={`relative flex-1 px-5 py-4 text-sm font-semibold whitespace-nowrap transition-colors ${active ? 'text-black' : 'text-slate-500 hover:text-black'}`}
                            >
                                {t.label}
                                {t.key !== 'all' && count > 0 && <span className="ml-1 text-xs">({count})</span>}
                                <span className={`absolute inset-x-3 bottom-0 h-0.5 bg-black transition-transform duration-300 ${active ? 'scale-x-100' : 'scale-x-0'}`} />
                            </button>
                        );
                    })}
                </div>
            </div>

            {notice && (
                <p role="status" className={`page-enter mt-4 p-3 rounded-xl text-sm font-semibold ${notice.type === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}>{notice.text}</p>
            )}

            {shown.length === 0 ? (
                <div className="page-enter mt-4 text-center py-20 bg-white border border-slate-300">
                    <Package size={56} className="mx-auto text-slate-200 mb-4" />
                    <p className="text-slate-500 mb-6">Chưa có đơn hàng nào {tab.key !== 'all' && `trong mục "${tab.label}"`}</p>
                    <Link to="/products" className="inline-block bg-black text-white px-8 py-3 rounded-full font-semibold uppercase text-sm hover:bg-orange-600">Mua sắm ngay</Link>
                </div>
            ) : (
                <div className="mt-4 space-y-4">
                    {shown.map((order) => (
                        <OrderCard
                            key={order.id}
                            order={order}
                            busy={busy === order.id}
                            onAct={act}
                            onReview={() => navigate(`/orders/${order.id}/review`)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

function OrderCard({ order, busy, onAct, onReview }) {
    const [open, setOpen] = useState(false);
    const s = statusOf(order);
    const Icon = s.icon;
    const unreviewed = order.items?.some((i) => !i.review);
    const btn = 'px-5 py-2.5 rounded-full text-sm font-semibold transition-colors disabled:opacity-50';
    const primary = `${btn} bg-black text-white hover:bg-orange-600`;
    const secondary = `${btn} border border-slate-300 text-black hover:border-black`;

    return (
        <div className="page-enter bg-white border border-slate-300 overflow-hidden">
            {/* Đầu thẻ: tên shop + trạng thái */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 border-b border-slate-100">
                <div className="flex items-center gap-2 font-bold text-sm">
                    <Store size={16} /> {BRAND.name}
                    <span className="text-xs font-normal text-slate-400">· Đơn #{order.id}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                    <span className="hidden sm:inline text-slate-400">{s.hint}</span>
                    <span className="hidden sm:inline text-slate-200">|</span>
                    <span className={`flex items-center gap-1 font-bold uppercase ${s.color}`}><Icon size={15} /> {s.label}</span>
                </div>
            </div>

            {/* Sản phẩm */}
            <div className="divide-y divide-slate-50">
                {order.items?.map((item) => (
                    <Link key={item.id} to={`/product/${item.variant?.product?.slug}`} className="flex gap-4 px-5 py-4 hover:bg-slate-50/70">
                        <img src={imageUrl(item.variant?.product?.image)} alt="" className="w-20 h-24 object-cover bg-slate-100" />
                        <div className="flex-1 min-w-0">
                            <p className="font-semibold text-slate-900 line-clamp-2">{item.variant?.product?.name}</p>
                            <p className="mt-1 text-xs text-slate-500">Phân loại: {colorName(item.variant?.color)}, size {item.variant?.size}</p>
                            <p className="text-xs text-slate-500">x{item.quantity}</p>
                            {item.review && (
                                <p className="mt-1 flex items-center gap-1 text-xs text-amber-500">
                                    {Array.from({ length: item.review.rating }, (_, i) => <Star key={i} size={12} fill="currentColor" />)}
                                    <span className="ml-1 text-slate-400">Đã đánh giá</span>
                                </p>
                            )}
                        </div>
                        <p className="font-semibold text-black whitespace-nowrap">{formatPrice(item.price)}</p>
                    </Link>
                ))}
            </div>

            {open && <OrderDetail order={order} />}

            {/* Chân thẻ: tổng tiền + thao tác */}
            <div className="px-5 py-4 bg-white border-t border-slate-200">
                {Number(order.discount) > 0 && (
                    <p className="text-right text-sm text-green-600 mb-1">Đã giảm {formatPrice(order.discount)} với mã <b>{order.coupon_code}</b></p>
                )}
                {Number(order.shipping_fee) > 0 && (
                    <p className="text-right text-sm text-slate-500 mb-1">Phí giao hàng {formatPrice(order.shipping_fee)}</p>
                )}
                <div className="flex items-center justify-end gap-2 mb-4 text-sm">
                    <span className="text-slate-500">Thành tiền:</span>
                    <span className="text-2xl font-semibold text-black">{formatPrice(order.total_price)}</span>
                </div>
                <div className="flex flex-wrap items-center justify-end gap-3">
                    <button onClick={() => setOpen(!open)} className="mr-auto flex items-center gap-1 text-sm text-slate-500 hover:text-black">
                        {open ? 'Ẩn chi tiết' : 'Xem chi tiết'} <ChevronDown size={16} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
                    </button>

                    {order.status === 'pending' && order.payment_method === 'VNPAY' && (
                        <button disabled={busy} onClick={() => onAct(order.id, 'pay')} className={primary}>
                            {busy ? <Loader2 size={16} className="animate-spin" /> : 'Thanh toán ngay'}
                        </button>
                    )}
                    {order.status === 'pending' && (
                        <button disabled={busy} onClick={() => onAct(order.id, 'cancel', { confirm: 'Bạn chắc chắn muốn huỷ đơn này?', success: `Đã huỷ đơn #${order.id}` })} className={secondary}>
                            Huỷ đơn
                        </button>
                    )}
                    {import.meta.env.DEV && ['pending', 'paid', 'confirmed'].includes(order.status) && !(order.status === 'pending' && order.payment_method === 'VNPAY') && (
                        <button disabled={busy} onClick={() => onAct(order.id, 'simulate-shipping', { success: `Đơn #${order.id} đang được giao`, goTab: 'shipping' })} title="Chỉ hiện khi chạy thử trên máy" className={`${btn} border border-dashed border-indigo-300 text-indigo-600 hover:bg-indigo-50`}>
                            <Truck size={15} className="inline -mt-0.5 mr-1" /> Giả lập: giao hàng
                        </button>
                    )}
                    {order.status === 'shipped' && (
                        <button disabled={busy} onClick={() => onAct(order.id, 'confirm-received', { confirm: 'Bạn đã nhận được hàng và hài lòng với sản phẩm?', success: `Cảm ơn bạn! Đơn #${order.id} đã chuyển sang mục Đã giao, hãy đánh giá sản phẩm nhé.`, goTab: 'delivered' })} className={primary}>
                            {busy ? <Loader2 size={16} className="animate-spin" /> : 'Đã nhận được hàng'}
                        </button>
                    )}
                    {order.status === 'delivered' && (
                        <button onClick={onReview} className={unreviewed ? primary : secondary}>
                            {unreviewed ? <><Star size={15} className="inline -mt-0.5 mr-1" fill="currentColor" />Đánh giá</> : 'Xem đánh giá'}
                        </button>
                    )}
                    {['delivered', 'cancelled'].includes(order.status) && order.items?.[0]?.variant?.product?.slug && (
                        <Link to={`/product/${order.items[0].variant.product.slug}`} className={secondary}>Mua lại</Link>
                    )}
                </div>
            </div>
        </div>
    );
}

const fmtTime = (d) => (d ? new Date(d).toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }) : '');

// Chi tiết: hành trình đơn + địa chỉ nhận hàng
function OrderDetail({ order }) {
    const rank = { pending: 0, paid: 1, confirmed: 1, shipped: 2, delivered: 3 }[order.status] ?? 0;
    const steps = [
        { label: 'Đặt hàng', icon: ShoppingBag, time: order.createdAt },
        { label: order.payment_method === 'VNPAY' ? 'Đã thanh toán' : 'Đã xác nhận', icon: order.payment_method === 'VNPAY' ? CreditCard : Package },
        { label: 'Đang giao', icon: Truck, time: order.shipped_at },
        { label: 'Đã giao', icon: CheckCircle2, time: order.delivered_at }
    ];

    return (
        <div className="page-enter px-5 py-6 border-t border-dashed border-slate-200 bg-slate-50/50">
            {order.status !== 'cancelled' && (
                <div className="relative flex justify-between mb-6">
                    <div className="absolute left-[12.5%] right-[12.5%] top-5 h-1 bg-slate-200 rounded-full">
                        <div className="h-full bg-emerald-500 rounded-full transition-all duration-700" style={{ width: `${(rank / 3) * 100}%` }} />
                    </div>
                    {steps.map((step, i) => {
                        const StepIcon = step.icon;
                        const done = i <= rank;
                        return (
                            <div key={step.label} className="relative z-10 flex w-1/4 flex-col items-center text-center">
                                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${done ? 'bg-emerald-500 text-white' : 'bg-white border-2 border-slate-200 text-slate-300'} ${i === rank && order.status === 'shipped' ? 'ring-4 ring-emerald-200 animate-pulse' : ''}`}>
                                    <StepIcon size={18} />
                                </div>
                                <p className={`mt-2 text-xs font-bold ${done ? 'text-slate-900' : 'text-slate-400'}`}>{step.label}</p>
                                {done && step.time && <p className="text-[10px] text-slate-400">{fmtTime(step.time)}</p>}
                            </div>
                        );
                    })}
                </div>
            )}
            <div className="grid sm:grid-cols-2 gap-4 text-sm">
                <div className="p-4 bg-white rounded-xl border border-slate-100">
                    <p className="font-bold mb-1">Địa chỉ nhận hàng</p>
                    <p className="text-slate-600">{order.customer_name} · {order.phone_number}</p>
                    <p className="text-slate-500">{order.address}</p>
                    {order.note && <p className="mt-1 text-slate-400 italic">Ghi chú: {order.note}</p>}
                </div>
                <div className="p-4 bg-white rounded-xl border border-slate-100">
                    <p className="font-bold mb-1">Thanh toán & vận chuyển</p>
                    <p className="text-slate-600">{order.payment_method === 'VNPAY' ? 'VNPAY (thanh toán online)' : 'Thanh toán khi nhận hàng'}</p>
                    <p className="text-slate-500">Đặt lúc {fmtTime(order.createdAt)}</p>
                    {order.tracking_code && <p className="text-slate-500">Mã vận đơn: <Link to={`/track?code=${order.tracking_code}`} className="font-bold text-blue-600 hover:underline">{order.tracking_code}</Link></p>}
                </div>
            </div>
        </div>
    );
}

export default MyOrders;
