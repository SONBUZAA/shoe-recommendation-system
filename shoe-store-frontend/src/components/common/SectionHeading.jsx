import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';

// Tiêu đề mỗi khu vực: chữ in hoa và liên kết "Xem tất cả" gạch chân
export default function SectionHeading({ title, to, linkLabel = 'Xem tất cả' }) {
    return (
        <div className="flex items-end justify-between mb-8">
            <h2 className="text-2xl md:text-3xl font-semibold uppercase tracking-tight">{title}</h2>
            {to && <Link to={to} className="text-sm font-medium underline underline-offset-4 hover:text-orange-600 flex items-center gap-1.5">{linkLabel} <ArrowRight size={14} /></Link>}
        </div>
    );
}
