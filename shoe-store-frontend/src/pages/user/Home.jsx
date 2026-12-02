import { useState, useEffect } from 'react';
import { ArrowRight, ArrowUpRight, ShieldCheck, Truck, Headphones } from 'lucide-react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { API_URL } from '../../config/api';
import { BRAND } from '../../config/brand';
import { BRANDS } from '../../config/brands';
import { imageUrl } from '../../utils/imageUrl';
import Reveal from '../../components/common/Reveal';
import ForYou from '../../components/product/ForYou';
import PriceTag from '../../components/product/PriceTag';
import ProductCard, { ProductGridSkeleton } from '../../components/product/ProductCard';
import PromoBanner from '../../components/promo/PromoBanner';

const PERKS = [
    { icon: Truck, title: 'Giao hàng nhanh', text: 'Miễn phí cho đơn từ 2 triệu' },
    { icon: ShieldCheck, title: 'Bảo hành 12 tháng', text: 'Cam kết chính hãng' },
    { icon: Headphones, title: 'Hỗ trợ 24/7', text: 'Tư vấn size tận tình' },
];

// Ô ảnh lớn đầu trang, tự đổi sản phẩm sau vài giây
function Showcase({ products }) {
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        if (paused || products.length < 2 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
        const timer = setInterval(() => setIndex((i) => (i + 1) % products.length), 4000);
        return () => clearInterval(timer);
    }, [paused, products.length]);

    const current = products[index % (products.length || 1)];
    if (!current) return <div className="lg:col-span-5 skeleton rounded-3xl min-h-80" />;

    return (
        <Link
            to={`/product/${current.slug}`}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            className="lg:col-span-5 group relative bg-orange-100 rounded-3xl overflow-hidden min-h-80"
        >
            {products.map((product, i) => (
                <img
                    key={product.id}
                    src={imageUrl(product.image)}
                    alt={i === index ? product.name : ''}
                    loading={i === 0 ? 'eager' : 'lazy'}
                    className={`absolute inset-0 w-full h-full object-cover transition duration-1000 group-hover:scale-105 ${i === index ? 'opacity-100' : 'opacity-0'}`}
                />
            ))}
            <div className="absolute bottom-4 left-4 right-4 bg-white rounded-2xl p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                    <p className="font-display font-bold truncate">{current.name}</p>
                    <PriceTag price={current.minPrice} original={current.originalMinPrice} percent={current.discountPercent} className="text-orange-600 font-semibold" />
                </div>
                <ArrowUpRight className="shrink-0" />
            </div>
        </Link>
    );
}

const Home = () => {
    const [products, setProducts] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        axios.get(`${API_URL}/products/variants`)
            .then((res) => setProducts(res.data.data))
            .catch((error) => console.error('Lỗi lấy dữ liệu trang chủ:', error))
            .finally(() => setLoading(false));
    }, []);

    return (
        <div>
            <PromoBanner />

            <section className="max-w-7xl mx-auto px-4 pt-8 grid lg:grid-cols-12 gap-4">
                <div className="lg:col-span-7 bg-blue-900 text-white rounded-3xl p-8 md:p-14 flex flex-col justify-between gap-10">
                    <p className="text-blue-200 text-sm font-semibold">{BRAND.tagline}</p>
                    <h1 className="text-5xl md:text-7xl font-bold leading-[1.05]">
                        Đôi giày hợp bạn,<br />
                        <span className="text-orange-300">không cần giống ai.</span>
                    </h1>
                    <div className="flex flex-wrap gap-3">
                        <Link to="/products" className="inline-flex items-center gap-2 bg-orange-500 hover:bg-orange-600 px-7 py-4 rounded-full font-bold transition-colors">
                            Khám phá ngay <ArrowRight size={18} />
                        </Link>
                        <Link to="/collections" className="inline-flex items-center border border-blue-400 hover:bg-blue-800 px-7 py-4 rounded-full font-bold transition-colors">
                            Bộ sưu tập
                        </Link>
                    </div>
                </div>
                <Showcase products={products.slice(0, 5)} />
            </section>

            <section className="max-w-7xl mx-auto px-4 mt-4 grid md:grid-cols-3 gap-4">
                {PERKS.map((perk, i) => {
                    const Icon = perk.icon;
                    return (
                        <Reveal key={perk.title} delay={i * 80}>
                            <div className="bg-white border border-slate-200 rounded-2xl p-5 flex items-center gap-4">
                                <Icon className="text-blue-600 shrink-0" size={26} />
                                <div>
                                    <p className="font-bold text-sm">{perk.title}</p>
                                    <p className="text-sm text-slate-500">{perk.text}</p>
                                </div>
                            </div>
                        </Reveal>
                    );
                })}
            </section>

            {/* Dải hãng chạy ngang, dừng khi rê chuột. Bản sao thứ hai chỉ để chạy liền mạch */}
            <section className="max-w-7xl mx-auto px-4 mt-4">
                <div className="marquee">
                    <div className="marquee-track">
                        {[0, 1].map((copy) => (
                            <div key={copy} className={`flex gap-3 pr-3 ${copy ? 'marquee-copy' : ''}`} aria-hidden={copy === 1}>
                                {BRANDS.map((name) => (
                                    <Link key={name} to={`/products?brand=${encodeURIComponent(name)}`} tabIndex={copy ? -1 : 0} className="shrink-0 bg-white border border-slate-200 rounded-2xl px-8 py-5 font-display font-bold text-lg whitespace-nowrap hover:bg-blue-900 hover:text-white transition-colors">
                                        {name}
                                    </Link>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <ForYou />

            <section className="max-w-7xl mx-auto px-4 py-20">
                <div className="flex items-end justify-between mb-8 border-b border-slate-300 pb-4">
                    <h2 className="text-3xl md:text-4xl font-bold">Mới về kệ</h2>
                    <Link to="/products" className="flex items-center gap-2 font-semibold text-blue-700 hover:text-orange-600">
                        Xem tất cả <ArrowRight size={16} />
                    </Link>
                </div>

                {loading ? (
                    <ProductGridSkeleton count={4} />
                ) : products.length === 0 ? (
                    <p className="text-slate-500">Chưa có sản phẩm nào.</p>
                ) : (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        {products.map((product, i) => (
                            <Reveal key={product.id} delay={(i % 4) * 80}>
                                <ProductCard product={product} />
                            </Reveal>
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
};

export default Home;
