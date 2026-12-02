import { Heart } from 'lucide-react';
import { useWishlist } from '../../utils/wishlist';

export default function WishlistButton({ product, className = '' }) {
    const { has, toggle } = useWishlist();
    const active = has(product.id);

    return (
        <button
            type="button"
            aria-label={active ? 'Bỏ yêu thích' : 'Thêm vào yêu thích'}
            aria-pressed={active}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(product); }}
            className={`z-10 p-2.5 rounded-full bg-white shadow ${active ? 'text-orange-500' : 'text-slate-500 hover:text-orange-500'} ${className}`}
        >
            <Heart size={18} fill={active ? 'currentColor' : 'none'} />
        </button>
    );
}
