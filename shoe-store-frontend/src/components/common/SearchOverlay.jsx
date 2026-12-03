import { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Search, X, Clock, ArrowRight, Loader2, Sparkles } from 'lucide-react';
import { API_URL } from '../../config/api';
import { imageUrl } from '../../utils/imageUrl';
import { BRANDS } from '../../config/brands';
import PriceTag from '../product/PriceTag';

const KEY = 'recent-searches';
const readRecent = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const saveRecent = (q) => {
    try { localStorage.setItem(KEY, JSON.stringify([q, ...readRecent().filter((x) => x !== q)].slice(0, 6))); } catch { /* bỏ qua */ }
};

// Ô tìm kiếm nhanh: gõ là hiện gợi ý ngay, ↑↓ để chọn, Enter để xem hết kết quả, Esc để đóng
export default function SearchOverlay({ onClose }) {
    const navigate = useNavigate();
    const inputRef = useRef(null);
    const [q, setQ] = useState('');
    const [state, setState] = useState({ q: '', items: [], total: 0 });
    const [active, setActive] = useState(-1);
    const [recent, setRecent] = useState(readRecent);
    const term = q.trim();
    const loading = term.length >= 2 && state.q !== term;
    const items = term.length >= 2 && state.q === term ? state.items : [];

    useEffect(() => { inputRef.current?.focus(); }, []);

    useEffect(() => {
        const onKey = (e) => e.key === 'Escape' && onClose();
        window.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev; };
    }, [onClose]);

    useEffect(() => {
        if (term.length < 2) return;
        const controller = new AbortController();
        const timer = setTimeout(() => {
            axios.get(`${API_URL}/products/variants`, { params: { search: term, pageSize: 6 }, signal: controller.signal })
                .then((res) => { setState({ q: term, items: res.data.data, total: res.data.total }); setActive(-1); })
                .catch((err) => { if (!axios.isCancel(err)) setState({ q: term, items: [], total: 0 }); });
        }, 250);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [term]);

    const go = (path, remember) => {
        if (remember) { saveRecent(remember); setRecent(readRecent()); }
        onClose();
        navigate(path);
    };
    const seeAll = (text) => go(`/products?q=${encodeURIComponent(text)}`, text);
    const askAI = (text) => go(`/products?ai=${encodeURIComponent(text)}`, text);
    // Câu dài hoặc có size, giá, màu thì giống một lời mô tả hơn là tên sản phẩm: Enter sẽ hỏi AI
    const looksLikeRequest = term.split(/\s+/).length >= 4 || /size|\d\s*(tr|triệu|k|nghìn)|dưới|trên|khoảng|màu|giá/i.test(term);

    const onKeyDown = (e) => {
        if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, items.length - 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, -1)); }
        else if (e.key === 'Enter') {
            e.preventDefault();
            if (active >= 0 && items[active]) go(`/product/${items[active].slug}`, term);
            else if (term) (looksLikeRequest ? askAI : seeAll)(term);
        }
    };

    return (
        <div className="fixed inset-0 z-[70] bg-black/50 backdrop-blur-sm" onClick={onClose} role="dialog" aria-modal="true" aria-label="Tìm kiếm sản phẩm">
            <div className="max-w-2xl w-[calc(100%-2rem)] mx-auto mt-16 md:mt-24 bg-white rounded-3xl shadow-2xl overflow-hidden" onClick={(e) => e.stopPropagation()}>
                <div className="flex items-center gap-3 px-5 border-b border-slate-100">
                    {loading ? <Loader2 size={20} className="animate-spin text-slate-400" /> : <Search size={20} className="text-slate-400" />}
                    <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown}
                        placeholder="Tìm tên giày, hãng, hoặc mô tả: giày trắng size 41 dưới 2 triệu" aria-label="Từ khoá tìm kiếm"
                        className="flex-1 py-5 text-lg outline-none bg-transparent" />
                    <button onClick={onClose} aria-label="Đóng tìm kiếm" className="p-2 text-slate-400 hover:text-slate-700"><X size={20} /></button>
                </div>

                <div className="max-h-[65vh] overflow-y-auto">
                    {term.length < 2 && (
                        <div className="p-5 space-y-5">
                            {recent.length > 0 && (
                                <div>
                                    <div className="flex items-center justify-between mb-2">
                                        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Tìm gần đây</p>
                                        <button onClick={() => { try { localStorage.removeItem(KEY); } catch { /* bỏ qua */ } setRecent([]); }} className="text-xs font-semibold text-slate-400 hover:text-red-600">Xoá</button>
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                        {recent.map((r) => (
                                            <button key={r} onClick={() => seeAll(r)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 text-sm hover:bg-slate-200"><Clock size={13} /> {r}</button>
                                        ))}
                                    </div>
                                </div>
                            )}
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5"><Sparkles size={13} /> Thử hỏi AI</p>
                                <div className="flex flex-wrap gap-2">
                                    {['giày trắng size 41 dưới 2 triệu rưỡi', 'giày chạy bộ màu đen đang giảm giá', 'Nike màu đỏ size 42'].map((x) => (
                                        <button key={x} onClick={() => askAI(x)} className="px-3 py-1.5 rounded-full bg-blue-50 text-blue-800 text-sm font-semibold hover:bg-blue-100">{x}</button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Hãng phổ biến</p>
                                <div className="flex flex-wrap gap-2">
                                    {BRANDS.slice(0, 10).map((b) => (
                                        <button key={b} onClick={() => go(`/products?brand=${encodeURIComponent(b)}`)} className="px-3 py-1.5 rounded-full border border-slate-200 text-sm font-semibold hover:border-blue-600 hover:text-blue-700">{b}</button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}

                    {term.length >= 2 && !loading && items.length === 0 && (
                        <div className="p-8 text-center text-slate-500">
                            <p className="font-semibold">Không có kết quả cho “{term}”</p>
                            <button onClick={() => askAI(term)} className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blue-800 text-white text-sm font-bold hover:bg-blue-900"><Sparkles size={15} /> Hỏi AI về “{term}”</button>
                        </div>
                    )}

                    {items.length > 0 && (
                        <ul role="listbox">
                            {items.map((p, i) => (
                                <li key={p.id} role="option" aria-selected={active === i}>
                                    <button onClick={() => go(`/product/${p.slug}`, term)} onMouseEnter={() => setActive(i)}
                                        className={`w-full flex items-center gap-4 px-5 py-3 text-left ${active === i ? 'bg-slate-100' : 'hover:bg-slate-50'}`}>
                                        <img src={imageUrl(p.image)} alt="" className="w-14 h-14 rounded-xl object-cover bg-slate-100" />
                                        <span className="min-w-0 flex-1">
                                            {p.brand && <span className="block text-[11px] font-bold uppercase text-blue-700">{p.brand}</span>}
                                            <span className="block font-semibold text-slate-900 truncate">{p.name}</span>
                                            <PriceTag price={p.minPrice} original={p.originalMinPrice} percent={p.discountPercent} className="text-orange-600 font-bold text-sm" />
                                        </span>
                                    </button>
                                </li>
                            ))}
                            <li>
                                <button onClick={() => askAI(term)} className="w-full flex items-center gap-3 px-5 py-4 border-t border-slate-100 text-sm text-left hover:bg-blue-50">
                                    <span className="p-2 rounded-xl bg-blue-800 text-white"><Sparkles size={16} /></span>
                                    <span><b className="text-blue-800">Hỏi AI:</b> “{term}”<span className="block text-xs text-slate-500">AI hiểu cả màu, size, mức giá. VD: giày trắng size 41 dưới 2 triệu rưỡi</span></span>
                                </button>
                            </li>
                            <li>
                                <button onClick={() => seeAll(term)} className="w-full flex items-center justify-between px-5 py-4 border-t border-slate-100 text-sm font-bold text-blue-700 hover:bg-blue-50">
                                    Xem tất cả {state.total} kết quả cho “{term}” <ArrowRight size={16} />
                                </button>
                            </li>
                        </ul>
                    )}
                </div>
            </div>
        </div>
    );
}
