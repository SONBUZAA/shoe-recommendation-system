import { Link } from 'react-router-dom';
import { useWishlist } from '../../utils/wishlist';
import { imageUrl } from '../../utils/imageUrl';
import { formatPrice } from '../../utils/formatPrice';
import WishlistButton from '../../components/product/WishlistButton';

export default function Wishlist() {
    const { items } = useWishlist();

    return (
        <div className="max-w-7xl mx-auto px-4 py-12 min-h-[60vh]">
            <h1 className="text-4xl font-bold mb-8">Yêu thích ({items.length})</h1>
            {items.length === 0 ? (
                <p className="text-slate-500">
                    Bạn chưa lưu đôi nào. <Link to="/products" className="text-blue-700 font-semibold underline">Xem sản phẩm</Link>
                </p>
            ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    {items.map((item) => (
                        <div key={item.id} className="relative">
                            <Link to={`/product/${item.slug}`} className="block bg-white border border-slate-200 rounded-2xl p-3 h-full">
                                <div className="aspect-square rounded-xl overflow-hidden bg-slate-100">
                                    <img src={imageUrl(item.image)} alt={item.name} loading="lazy" className="w-full h-full object-cover" />
                                </div>
                                <h3 className="mt-3 font-bold leading-snug">{item.name}</h3>
                                {item.minPrice > 0 && (
                                    <p className="text-orange-600 font-bold">{formatPrice(item.minPrice)}</p>
                                )}
                            </Link>
                            <WishlistButton product={item} className="absolute top-5 right-5" />
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
