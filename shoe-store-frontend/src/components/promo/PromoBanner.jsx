import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Zap } from 'lucide-react';
import { usePromotion } from '../../hooks/usePromotion';
import { imageUrl } from '../../utils/imageUrl';
import PriceTag from '../product/PriceTag';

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
        <div className="flex gap-2" aria-label="Thời gian còn lại">
            {parts.map(([label, value]) => (
                <div key={label} className="bg-white text-black rounded-xl px-3 py-2 text-center min-w-16">
                    <p className="text-2xl font-black tabular-nums">{String(value).padStart(2, '0')}</p>
                    <p className="text-[10px] font-bold uppercase text-slate-500">{label}</p>
                </div>
            ))}
        </div>
    );
}

// Dải thông báo mỏng trên đầu mọi trang
export function PromoBar() {
    const promotion = usePromotion();
    const active = promotion?.active;
    if (!active) return null;
    return (
        <Link to="/#khuyen-mai" className="block bg-black text-white text-center text-xs md:text-sm font-bold py-2 px-4">
            <span className="text-yellow-300">{active.name}</span> · {active.headline} · đến hết {date(active.end)}
        </Link>
    );
}

export default function PromoBanner() {
    const promotion = usePromotion();
    const { active, next, products = [] } = promotion || {};

    if (!active) {
        if (!next) return null;
        return (
            <section id="khuyen-mai" className="max-w-7xl mx-auto px-4 pt-6">
                <p className="bg-yellow-100 border border-yellow-300 rounded-2xl p-4 font-semibold">
                    Sắp diễn ra: {next.name} ({next.headline}) từ ngày {date(next.start)}.
                </p>
            </section>
        );
    }

    return (
        <section id="khuyen-mai" className="max-w-7xl mx-auto px-4 pt-6">
            <div className="bg-black text-white rounded-3xl p-6 md:p-10">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div>
                        <p className="inline-flex items-center gap-2 text-yellow-300 font-bold text-sm uppercase tracking-widest">
                            <Zap size={16} /> {date(active.start)} đến {date(active.end)}
                        </p>
                        <h2 className="text-4xl md:text-6xl font-black uppercase leading-none mt-2">{active.name}</h2>
                        <p className="text-2xl md:text-3xl font-bold text-red-500 mt-2">{active.headline}</p>
                    </div>
                    <div className="space-y-3">
                        <p className="text-sm text-slate-300 font-semibold">Kết thúc sau</p>
                        <Countdown end={active.end} />
                        <Link to="/products" className="inline-flex items-center gap-2 bg-yellow-300 text-black px-6 py-3 rounded-full font-bold">
                            Mua ngay <ArrowRight size={18} />
                        </Link>
                    </div>
                </div>

                {products.length > 0 && (
                    <div className="mt-8 flex gap-4 overflow-x-auto pb-3 [scrollbar-width:thin] [scrollbar-color:rgba(255,255,255,0.35)_transparent]">
                        {products.map((p) => (
                            <Link key={p.id} to={`/product/${p.slug}`} className="shrink-0 w-48 bg-white text-slate-900 rounded-2xl p-3">
                                <div className="aspect-square rounded-xl overflow-hidden bg-slate-100">
                                    <img src={imageUrl(p.image)} alt={p.name} className="w-full h-full object-cover" />
                                </div>
                                <h3 className="mt-2 text-sm font-bold line-clamp-2 min-h-10">{p.name}</h3>
                                <PriceTag price={p.minPrice} original={p.originalMinPrice} percent={p.discountPercent} className="font-bold text-red-600" />
                            </Link>
                        ))}
                    </div>
                )}
            </div>
        </section>
    );
}
