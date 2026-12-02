import { useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { Sparkles, X } from 'lucide-react';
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

export default function AISearch() {
    const [query, setQuery] = useState('');
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        if (!query.trim() || loading) return;
        setLoading(true);
        setError('');
        try {
            const res = await axios.get(`${API_URL}/ai/search`, { params: { q: query } });
            setResult(res.data.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Không tìm được, bạn thử lại sau');
            setResult(null);
        } finally {
            setLoading(false);
        }
    };

    return (
        <section className="max-w-7xl mx-auto px-6 mt-8">
            <form onSubmit={submit} className="flex flex-col sm:flex-row gap-3">
                <input value={query} onChange={(e) => setQuery(e.target.value)} maxLength={200} aria-label="Tìm bằng AI" placeholder="Mô tả đôi giày bạn cần: giày trắng size 41 dưới 2 triệu rưỡi" className="flex-1 border border-slate-300 rounded-full px-5 py-3 text-sm" />
                <button type="submit" disabled={loading} className="inline-flex justify-center items-center gap-2 bg-blue-800 text-white font-bold px-6 py-3 rounded-full disabled:bg-slate-400">
                    <Sparkles size={16} /> {loading ? 'Đang tìm...' : 'Tìm bằng AI'}
                </button>
            </form>
            {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
            {result && (
                <div className="mt-4 bg-blue-50 border border-blue-100 rounded-3xl p-4">
                    <div className="flex items-start justify-between gap-3">
                        <div className="flex flex-wrap gap-2 text-xs font-semibold">
                            {describeFilters(result.filters).map((text) => <span key={text} className="bg-white rounded-full px-3 py-1">{text}</span>)}
                            {!result.usedAI && <span className="text-slate-500 py-1">AI đang tắt, dùng bộ lọc từ khoá</span>}
                        </div>
                        <button type="button" onClick={() => setResult(null)} aria-label="Đóng kết quả"><X size={18} /></button>
                    </div>
                    {result.products.length === 0 ? (
                        <p className="mt-3 text-sm">
                            {result.understood ? 'Không có mẫu nào khớp. Bạn thử nới giá, màu hoặc size.' : 'Chưa hiểu yêu cầu. Bạn thử nêu hãng, màu, size hoặc giá.'}
                        </p>
                    ) : (
                        <div className="mt-3 grid grid-cols-2 lg:grid-cols-4 gap-3">
                            {result.products.map((p) => (
                                <Link key={p.id} to={`/product/${p.slug}`} className="bg-white rounded-2xl p-3">
                                    <div className="aspect-square rounded-xl overflow-hidden bg-slate-100">
                                        <img src={imageUrl(p.image)} alt={p.name} className="w-full h-full object-cover" />
                                    </div>
                                    <h3 className="mt-2 text-sm font-bold line-clamp-2">{p.name}</h3>
                                    <PriceTag price={p.minPrice} original={p.originalMinPrice} percent={p.discountPercent} className="text-orange-600 font-bold" />
                                </Link>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}
