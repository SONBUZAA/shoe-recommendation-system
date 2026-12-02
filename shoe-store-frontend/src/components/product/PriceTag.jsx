import { formatPrice } from '../../utils/formatPrice';

// Giá hiện tại, kèm giá gốc gạch ngang và % giảm khi có khuyến mãi
export default function PriceTag({ price, original, percent, className = '', mutedClass = 'text-slate-400' }) {
    return (
        <span className="inline-flex flex-wrap items-baseline gap-x-2">
            <span className={className}>{formatPrice(price)}</span>
            {percent > 0 && (
                <>
                    <s className={`text-xs font-medium ${mutedClass}`}>{formatPrice(original)}</s>
                    <span className="text-[11px] font-bold bg-red-600 text-white rounded px-1.5 py-0.5">-{percent}%</span>
                </>
            )}
        </span>
    );
}
