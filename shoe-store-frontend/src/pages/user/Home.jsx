import { useState, useEffect } from 'react';
import { ArrowRight } from 'lucide-react';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { API_URL } from '../../config/api';
import { BRAND } from '../../config/brand';
import { BRANDS } from '../../config/brands';
import { imageUrl } from '../../utils/imageUrl';
import { usePromotion } from '../../hooks/usePromotion';
import Reveal from '../../components/common/Reveal';
import ForYou from '../../components/product/ForYou';
import ProductCard, { ProductGridSkeleton } from '../../components/product/ProductCard';
import PromoBanner from '../../components/promo/PromoBanner';
import SectionHeading from '../../components/common/SectionHeading';

// Ảnh hero toàn chiều rộng: 3 sản phẩm ghép thành một khung lớn, chữ khổng lồ màu đỏ phủ lên như trang thời trang
function Hero({ products }) {
    const promotion = usePromotion();
    const active = promotion?.active;
    const shots = products.slice(0, 3);
    return (
        <section className="relative bg-slate-200 overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-3 h-[72vh] min-h-[440px] md:h-[68vh] md:max-h-[760px]">
                {shots.length === 0
                    ? [0, 1, 2].map((i) => <div key={i} className="skeleton hidden md:block first:block" />)
                    : shots.map((p, i) => (
                        <Link key={p.id} to={`/product/${p.slug}`} aria-label={p.name} className={`relative block overflow-hidden ${i > 0 ? 'hidden md:block' : ''}`}>
                            <img src={imageUrl(p.image)} alt="" loading={i === 0 ? 'eager' : 'lazy'} className="absolute inset-0 w-full h-full object-cover object-top scale-[1.08] origin-top" />
                            <span className="absolute bottom-5 left-4 md:left-8 bg-white/90 text-black text-xs font-medium px-3 py-1.5 hidden md:block">{p.name}</span>
                        </Link>
                    ))}
            </div>
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-white/60 via-white/10 to-black/30" />
            <div className="absolute inset-x-0 top-0 pt-8 md:pt-12">
                <div className="px-4 md:px-8">

                <h1 className="font-semibold uppercase leading-[0.95] tracking-tighter text-orange-600 text-[clamp(2.25rem,7.2vw,7rem)] [text-shadow:0_1px_18px_rgba(255,255,255,0.55)]">
                    {active ? active.name : 'Bước đi theo cách của bạn'}
                </h1>
                <p className="mt-3 md:mt-5 text-orange-600 font-semibold uppercase tracking-wide text-sm md:text-xl">
                    {active ? `// ${active.headline}` : '// Everyday life on the streets'}
                </p>
                </div>
            </div>
            <div className="absolute inset-x-0 bottom-8 md:bottom-12 flex justify-center gap-3 px-4">
                <Link to="/products" className="h-12 px-8 rounded-full bg-black text-white text-sm font-semibold uppercase tracking-wide flex items-center gap-2 hover:bg-orange-600 transition-colors">
                    Mua ngay <ArrowRight size={16} />
                </Link>
                <Link to="/collections" className="h-12 px-8 rounded-full bg-white text-black text-sm font-semibold uppercase tracking-wide flex items-center hover:bg-black hover:text-white transition-colors">
                    Bộ sưu tập
                </Link>
            </div>
        </section>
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

    // Ưu tiên sản phẩm đang giảm giá cho khung hero
    const heroProducts = [...products].sort((a, b) => (b.discountPercent || 0) - (a.discountPercent || 0));

    return (
        <div>
            <Hero products={heroProducts} />
            <PromoBanner />

            {/* Mua theo thương hiệu: dải chữ chạy ngang, dừng khi rê chuột. Bản sao thứ hai chỉ để chạy liền mạch */}
            <section className="border-y border-slate-200 mt-16" aria-label="Thương hiệu">
                <div className="marquee">
                    <div className="marquee-track">
                        {[0, 1].map((copy) => (
                            <div key={copy} className="flex items-center" aria-hidden={copy === 1}>
                                {BRANDS.map((name) => (
                                    <Link key={name} to={`/products?brand=${encodeURIComponent(name)}`} tabIndex={copy ? -1 : 0}
                                        className="shrink-0 px-8 py-6 text-2xl md:text-3xl font-semibold uppercase tracking-tight whitespace-nowrap text-black/80 hover:text-orange-600 transition-colors">
                                        {name}
                                    </Link>
                                ))}
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <ForYou />

            <section className="max-w-[1440px] mx-auto px-4 md:px-8 pt-16 pb-20">
                <SectionHeading title="Mới về" to="/products" />
                {loading ? (
                    <ProductGridSkeleton count={8} />
                ) : products.length === 0 ? (
                    <p className="text-slate-500">Chưa có sản phẩm nào.</p>
                ) : (
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-10">
                        {products.slice(0, 12).map((product, i) => (
                            <Reveal key={product.id} delay={(i % 4) * 80}>
                                <ProductCard product={product} />
                            </Reveal>
                        ))}
                    </div>
                )}
                {products.length > 12 && (
                    <div className="mt-12 text-center">
                        <Link to="/products" className="inline-flex h-12 px-10 items-center rounded-full border border-black text-sm font-semibold uppercase tracking-wide hover:bg-black hover:text-white transition-colors">
                            Xem tất cả {products.length} mẫu
                        </Link>
                    </div>
                )}
            </section>

            <p className="sr-only">{BRAND.tagline}</p>
        </div>
    );
};

export default Home;
