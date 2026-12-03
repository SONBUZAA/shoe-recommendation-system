import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePromotion } from '../../hooks/usePromotion';
import { imageUrl } from '../../utils/imageUrl';
import PriceTag from '../product/PriceTag';
import SectionHeading from '../common/SectionHeading';

const date = (value) => new Date(value).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' });

function Countdown({ end }) {
    const [now, setNow] = useState(() => Date.now());
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(timer);
    }, []);

    const left = Math.max(0, Math.floor((new Date(end) - now) / 1000));
    const parts = [
        ['Ngày', Math.floor(left / 86400)],
        ['Giờ', Math.floor(left / 3600) % 24],
        ['Phút', Math.floor(left / 60) % 60],
        ['Giây', left % 60]
    ];
    return (
        <div className="flex items-center gap-x-3 gap-y-1 flex-wrap tabular-nums" aria-label="Thời gian còn lại">
            {parts.map(([label, value], i) => (
                <div key={label} className="flex items-baseline gap-1">
                    <span className="text-xl md:text-3xl font-semibold">{String(value).padStart(2, '0')}</span>
                    <span className="text-[11px] uppercase tracking-wider opacity-70">{label}</span>
                    {i < parts.length - 1 && <span className="ml-1 md:ml-2 opacity-40">/</span>}
                </div>
            ))}
        </div>
    );
}

// Dải thông báo mỏng trên đầu mọi trang
export function PromoBar() {
    const promotion = usePromotion();
    const active = promotion?.active;
    if (!active) {
        return <p className="bg-black text-white text-center text-[11px] tracking-wide font-medium py-2 px-4">Miễn phí giao hàng cho đơn từ 2 triệu · Đổi size trong 7 ngày</p>;
    }
    return (
        <Link to="/#khuyen-mai" className="block bg-orange-600 text-white text-center text-xs font-semibold tracking-wide py-2 px-4">
            {active.name} · {active.headline} · đến hết {date(active.end)}
        </Link>
    );
}

export default function PromoBanner() {
    const promotion = usePromotion();
    const { active, next, products = [] } = promotion || {};

    if (!active) {
        if (!next) return null;
        return (
            <section id="khuyen-mai" className="max-w-[1440px] mx-auto px-4 md:px-8 pt-8">
                <p className="border border-black p-4 text-sm font-medium">
                    Sắp diễn ra: {next.name} ({next.headline}) từ ngày {date(next.start)}.
                </p>
            </section>
        );
    }

    return (
        <section id="khuyen-mai">
            {/* Dải đếm ngược */}
            <div className="bg-black text-white">
                <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <p className="text-sm font-medium uppercase tracking-wide">
                        {active.name} <span className="opacity-60">· {date(active.start)} đến {date(active.end)}</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                        <span className="text-xs uppercase tracking-wider opacity-70 whitespace-nowrap">Kết thúc sau</span>
                        <Countdown end={active.end} />
                    </div>
                </div>
            </div>

            {products.length > 0 && (
                <div className="max-w-[1440px] mx-auto px-4 md:px-8 pt-14">
                    <SectionHeading title={`Đang giảm giá · ${active.headline}`} to="/products" linkLabel="Mua ngay" />
                    <div className="flex gap-4 overflow-x-auto pb-4 [scrollbar-width:thin]">
                        {products.map((p) => (
                            <Link key={p.id} to={`/product/${p.slug}`} className="group shrink-0 w-44 md:w-56">
                                <div className="relative aspect-[4/5] overflow-hidden bg-slate-100">
                                    <img src={imageUrl(p.image)} alt={p.name} loading="lazy" className="w-full h-full object-cover" />
                                    <span className="absolute top-3 left-3 bg-orange-600 text-white text-[11px] font-bold px-2 py-1">-{p.discountPercent}%</span>
                                </div>
                                <h3 className="mt-3 text-sm font-medium line-clamp-2 group-hover:underline underline-offset-4">{p.name}</h3>
                                <PriceTag price={p.minPrice} original={p.originalMinPrice} percent={0} className="text-sm font-semibold text-orange-600" />
                                <s className="ml-2 text-xs text-slate-400">{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(p.originalMinPrice * 1000)}</s>
                            </Link>
                        ))}
                    </div>
                </div>
            )}
        </section>
    );
}
