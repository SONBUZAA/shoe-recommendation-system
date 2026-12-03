import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Sparkles, X, Loader2 } from 'lucide-react';
import { imageUrl } from '../../utils/imageUrl';
import PriceTag from '../product/PriceTag';
import { formatPrice } from '../../utils/formatPrice';
import { API_URL } from '../../config/api';

const describeFilters = (f) => [
    f.brands && `Hãng: ${f.brands.join(', ')}`,
    f.modelName && `Mẫu: ${f.modelName}`,
    f.colors && `Màu: ${f.colors.join(', ')}`,
    f.size && `Size: ${f.size}`,
    f.minPrice && `Từ ${formatPrice(f.minPrice)}`,
    f.maxPrice && `Đến ${formatPrice(f.maxPrice)}`,
    f.onSale && 'Đang giảm giá'
].filter(Boolean);

// Kết quả tìm bằng AI cho một câu mô tả (VD: giày trắng size 41 dưới 2 triệu rưỡi).
// Ô nhập nằm ở thanh tìm kiếm chung trên header, ở đây chỉ chạy và hiện kết quả.
export default function AIResults({ query, onClose }) {
    const [state, setState] = useState({ query: null, result: null, error: '' });
    const loading = state.query !== query;

    useEffect(() => {
        let alive = true;
        axios.get(`${API_URL}/ai/search`, { params: { q: query } })
            .then((res) => alive && setState({ query, result: res.data.data, error: '' }))
            .catch((err) => alive && setState({ query, result: null, error: err.response?.data?.message || 'Không tìm được, bạn thử lại sau' }));
        return () => { alive = false; };
    }, [query]);

    const { result, error } = state;
    return (
        <section className="max-w-7xl mx-auto px-4 mt-6">
            <div className="bg-blue-50 border border-blue-100 rounded-3xl p-4">
                <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                        <span className="inline-flex items-center gap-1.5 bg-blue-800 text-white rounded-full px-3 py-1"><Sparkles size={13} /> AI hiểu: “{query}”</span>
                        {loading && <Loader2 size={16} className="animate-spin text-blue-800" />}
                        {!loading && result && describeFilters(result.filters).map((text) => <span key={text} className="bg-white rounded-full px-3 py-1">{text}</span>)}
                        {!loading && result && !result.usedAI && <span className="text-slate-500 py-1">AI đang tắt, dùng bộ lọc từ khoá</span>}
                    </div>
                    <button type="button" onClick={onClose} aria-label="Đóng kết quả AI" className="shrink-0 flex items-center gap-1 text-sm font-semibold text-slate-600 hover:text-slate-900"><X size={16} /> Đóng</button>
                </div>
                {!loading && error && <p className="mt-3 text-sm text-red-600">{error}</p>}
                {!loading && result && (result.products.length === 0 ? (
                    <p className="mt-3 text-sm">
                        {result.understood ? 'Không có mẫu nào khớp. Bạn thử nới giá, màu hoặc size.' : 'Chưa hiểu yêu cầu. Bạn thử nêu hãng, màu, size hoặc giá.'}
                    </p>
                ) : (
                    <div className="mt-3 grid grid-cols-2 lg:grid-cols-4 gap-3">
                        {result.products.map((p) => (
                            <Link key={p.id} to={`/product/${p.slug}`} className="bg-white rounded-2xl p-3 hover:shadow-lg transition-shadow">
                                <div className="aspect-square rounded-xl overflow-hidden bg-slate-100">
                                    <img src={imageUrl(p.image)} alt={p.name} className="w-full h-full object-cover" />
                                </div>
                                <h3 className="mt-2 text-sm font-bold line-clamp-2">{p.name}</h3>
                                <PriceTag price={p.minPrice} original={p.originalMinPrice} percent={p.discountPercent} className="text-orange-600 font-bold" />
                            </Link>
                        ))}
                    </div>
                ))}
            </div>
        </section>
    );
}
