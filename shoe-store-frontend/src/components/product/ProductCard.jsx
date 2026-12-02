import { Link } from 'react-router-dom';
import { imageUrl } from '../../utils/imageUrl';
import PriceTag from './PriceTag';
import WishlistButton from './WishlistButton';

// Thẻ sản phẩm dùng chung cho trang chủ, danh sách, gợi ý và tìm kiếm AI
export default function ProductCard({ product, note }) {
    return (
        <div className="relative h-full group">
            <Link to={`/product/${product.slug}`} className="flex flex-col h-full bg-white text-slate-900 border border-slate-200 rounded-2xl p-3 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-blue-600">
                <div className="relative aspect-square rounded-xl overflow-hidden bg-slate-100">
                    <img src={imageUrl(product.image)} alt={product.name} loading="lazy" decoding="async" className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                    {product.totalStock === 0 && (
                        <span className="absolute bottom-2 left-2 bg-black text-white text-xs font-bold px-2 py-1 rounded">Hết hàng</span>
                    )}
                </div>
                {note && <p className="mt-3 text-xs font-semibold text-orange-600">{note}</p>}
                {product.brand && <p className="mt-3 text-xs font-bold text-blue-600 uppercase">{product.brand}</p>}
                <h3 className="mt-1 font-bold leading-snug line-clamp-2 min-h-11">{product.name}</h3>
                <div className="mt-auto pt-2">
                    <PriceTag price={product.minPrice} original={product.originalMinPrice} percent={product.discountPercent} className="text-orange-600 font-bold" />
                </div>
            </Link>
            <WishlistButton product={product} className="absolute top-5 right-5" />
        </div>
    );
}

export function ProductGridSkeleton({ count = 8 }) {
    return (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Đang tải sản phẩm">
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className="bg-white border border-slate-200 rounded-2xl p-3 space-y-3">
                    <div className="skeleton aspect-square rounded-xl" />
                    <div className="skeleton h-4 rounded w-2/3" />
                    <div className="skeleton h-4 rounded w-1/3" />
                </div>
            ))}
        </div>
    );
}
