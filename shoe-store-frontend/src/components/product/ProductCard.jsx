import { Link } from 'react-router-dom';
import { imageUrl } from '../../utils/imageUrl';
import PriceTag from './PriceTag';
import WishlistButton from './WishlistButton';

// Thẻ sản phẩm kiểu thời trang tối giản: ảnh dọc, không viền, chữ gọn. Dùng chung cho trang chủ, danh sách, gợi ý
export default function ProductCard({ product, note }) {
    return (
        <div className="relative h-full group">
            <Link to={`/product/${product.slug}`} className="flex flex-col h-full text-black">
                <div className="relative aspect-[4/5] overflow-hidden bg-slate-100">
                    <img src={imageUrl(product.image)} alt={product.name} loading="lazy" decoding="async" className="w-full h-full object-cover" />
                    {product.discountPercent > 0 && product.totalStock !== 0 && (
                        <span className="absolute top-3 left-3 bg-orange-600 text-white text-[11px] font-bold px-2 py-1">-{product.discountPercent}%</span>
                    )}
                    {product.totalStock === 0 && (
                        <span className="absolute bottom-3 left-3 bg-black text-white text-[11px] font-semibold uppercase tracking-wide px-2.5 py-1">Hết hàng</span>
                    )}
                </div>
                <div className="pt-3 flex flex-col flex-1">
                    {note && <p className="text-[11px] font-semibold text-orange-600 mb-1">{note}</p>}
                    {product.brand && <p className="text-[11px] font-medium uppercase tracking-widest text-slate-500">{product.brand}</p>}
                    <h3 className="mt-0.5 text-sm font-medium leading-snug line-clamp-2 group-hover:underline underline-offset-4">{product.name}</h3>
                    <div className="mt-auto pt-2">
                        <PriceTag price={product.minPrice} original={product.originalMinPrice} percent={0} className={`text-sm font-semibold ${product.discountPercent > 0 ? 'text-orange-600' : 'text-black'}`} />
                        {product.discountPercent > 0 && <s className="ml-2 text-xs text-slate-400">{new Intl.NumberFormat('vi-VN', { style: 'currency', currency: 'VND' }).format(product.originalMinPrice * 1000)}</s>}
                    </div>
                </div>
            </Link>
            <WishlistButton product={product} className="absolute top-3 right-3 !p-2 !shadow-none opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity" />
        </div>
    );
}

export function ProductGridSkeleton({ count = 8 }) {
    return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-10" aria-label="Đang tải sản phẩm">
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className="space-y-3">
                    <div className="skeleton aspect-[4/5]" />
                    <div className="skeleton h-3 w-1/3" />
                    <div className="skeleton h-4 w-2/3" />
                    <div className="skeleton h-4 w-1/3" />
                </div>
            ))}
        </div>
    );
}
