import { BRAND } from '../../config/brand';

// Logo gồm hình (public/logo.svg) và tên cửa hàng, từ cuối tô màu nhấn.
// tone="light" dùng trên nền tối.
export default function Logo({ tone = 'dark', size = 'w-10 h-10', textClass = 'text-2xl', suffix }) {
    const words = BRAND.name.split(' ');
    const last = words.length > 1 ? words.pop() : '';

    return (
        <span className="logo inline-flex items-center gap-2">
            <img src="/logo.svg" alt="" className={`logo-mark shrink-0 ${size}`} />
            <span className={`font-display font-bold tracking-tight whitespace-nowrap ${textClass} ${tone === 'light' ? 'text-white' : 'text-blue-900'}`}>
                {words.join(' ')} {last && <span className="text-orange-500">{last}</span>}
                {suffix && <span className="ml-1.5 text-[10px] align-top uppercase tracking-widest opacity-70">{suffix}</span>}
            </span>
        </span>
    );
}
