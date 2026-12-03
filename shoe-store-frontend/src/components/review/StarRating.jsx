import React, { useState } from 'react';
import { Star } from 'lucide-react';
import { RATING_LABELS } from '../../utils/ratingLabels';

// Hiển thị sao; có onChange thì bấm chọn được (rê chuột xem trước)
export default function StarRating({ value = 0, onChange, size = 18, className = '' }) {
    const [hover, setHover] = useState(0);
    const shown = hover || value;
    const stars = [1, 2, 3, 4, 5];

    if (!onChange) {
        return (
            <span className={`inline-flex gap-0.5 ${className}`} aria-label={`${value} trên 5 sao`}>
                {stars.map((n) => {
                    // Phần được tô của ngôi sao này (4.5 sao: ngôi thứ 5 tô một nửa)
                    const part = Math.max(0, Math.min(1, value - n + 1));
                    return (
                        <span key={n} className="relative inline-block" style={{ width: size, height: size }}>
                            <Star size={size} fill="currentColor" className="absolute inset-0 text-slate-200" />
                            <span className="absolute inset-0 overflow-hidden" style={{ width: `${part * 100}%` }}>
                                <Star size={size} fill="currentColor" className="text-amber-400" />
                            </span>
                        </span>
                    );
                })}
            </span>
        );
    }

    return (
        <span className={`inline-flex gap-1 ${className}`} onMouseLeave={() => setHover(0)} role="radiogroup" aria-label="Chọn số sao">
            {stars.map((n) => (
                <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={value === n}
                    aria-label={`${n} sao: ${RATING_LABELS[n]}`}
                    onMouseEnter={() => setHover(n)}
                    onClick={() => onChange(n)}
                    className={`transition-transform hover:scale-125 ${n <= shown ? 'text-amber-400' : 'text-slate-200'}`}
                >
                    <Star size={size} fill="currentColor" />
                </button>
            ))}
        </span>
    );
}
