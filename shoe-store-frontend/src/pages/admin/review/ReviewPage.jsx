import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { Star, Search, Trash2, Loader2, MessageSquare } from 'lucide-react';
import toast from 'react-hot-toast';
import Pagination from '../../../components/common/Pagination';
import { API_URL } from '../../../config/api';
import { imageUrl } from '../../../utils/imageUrl';

const Stars = ({ n }) => (
    <span className="inline-flex">{[1, 2, 3, 4, 5].map((i) => <Star key={i} size={14} className={i <= n ? 'text-amber-400 fill-amber-400' : 'text-gray-300'} />)}</span>
);

const ReviewPage = () => {
    const [data, setData] = useState({ items: [], pages: 1, total: 0 });
    const [page, setPage] = useState(1);
    const [rating, setRating] = useState('all');
    const [search, setSearch] = useState('');
    const [term, setTerm] = useState('');
    const [loading, setLoading] = useState(true);
    const headers = { Authorization: `Bearer ${localStorage.getItem('token')}` };

    const load = useCallback(async () => {
        setLoading(true);
        try {
            const res = await axios.get(`${API_URL}/admin/reviews`, { params: { page, rating, search: term, limit: 8 }, headers });
            setData(res.data.data);
        } catch {
            toast.error('Không tải được đánh giá');
        } finally {
            setLoading(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [page, rating, term]);

    useEffect(() => { load(); }, [load]);

    const remove = async (r) => {
        if (!window.confirm(`Xoá đánh giá của ${r.anonymous ? 'khách ẩn danh' : r.email} cho "${r.product_name}"?\nHành động này không hoàn tác được.`)) return;
        try {
            await axios.delete(`${API_URL}/admin/reviews/${r.id}`, { headers });
            toast.success('Đã xoá đánh giá');
            load();
        } catch {
            toast.error('Không xoá được');
        }
    };

    return (
        <div className="space-y-5">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Đánh giá sản phẩm</h1>
                    <p className="text-sm text-gray-500">{data.total} đánh giá. Xoá những nội dung vi phạm hoặc spam.</p>
                </div>
                <form onSubmit={(e) => { e.preventDefault(); setPage(1); setTerm(search.trim()); }} className="relative w-full md:w-72">
                    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                    <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Tìm nội dung, sản phẩm, email…"
                        className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-gray-200 rounded-xl outline-none focus:border-blue-500" />
                </form>
            </div>

            <div className="flex gap-2 overflow-x-auto">
                {['all', 5, 4, 3, 2, 1].map((s) => (
                    <button key={s} onClick={() => { setRating(String(s)); setPage(1); }}
                        className={`px-4 py-2 rounded-xl text-sm font-medium border shrink-0 ${String(s) === rating ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-200 hover:border-gray-300'}`}>
                        {s === 'all' ? 'Tất cả' : `${s} sao`}
                    </button>
                ))}
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-100">
                {loading && <div className="p-10 flex justify-center"><Loader2 className="animate-spin text-blue-600" /></div>}
                {!loading && data.items.length === 0 && (
                    <div className="p-12 text-center text-gray-400"><MessageSquare className="mx-auto mb-2" />Chưa có đánh giá nào</div>
                )}
                {!loading && data.items.map((r) => (
                    <article key={r.id} className="p-5 flex gap-4">
                        <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                <Stars n={r.rating} />
                                <span className="text-sm font-semibold text-gray-900">{r.product_name}</span>
                                {r.variant_label && <span className="text-xs text-gray-400">{r.variant_label}</span>}
                            </div>
                            <p className="text-xs text-gray-500 mt-0.5">
                                {r.last_name} {r.first_name} · {r.email}{r.anonymous ? ' (đánh giá ẩn danh)' : ''} · {new Date(r.created_at).toLocaleString('vi-VN')}
                            </p>
                            {r.comment ? <p className="text-sm text-gray-800 mt-2 whitespace-pre-line">{r.comment}</p> : <p className="text-sm text-gray-400 mt-2 italic">Không có nội dung</p>}
                            {r.tags.length > 0 && <div className="flex flex-wrap gap-1.5 mt-2">{r.tags.map((t) => <span key={t} className="text-xs bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full">{t}</span>)}</div>}
                            {r.images.length > 0 && (
                                <div className="flex gap-2 mt-3">
                                    {r.images.map((im) => <a key={im} href={imageUrl(im)} target="_blank" rel="noreferrer"><img src={imageUrl(im)} alt="" onError={(e) => { e.currentTarget.style.display = 'none'; }} className="w-16 h-16 rounded-lg object-cover border border-gray-100" /></a>)}
                                </div>
                            )}
                        </div>
                        <button onClick={() => remove(r)} aria-label="Xoá đánh giá" className="self-start p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50">
                            <Trash2 size={18} />
                        </button>
                    </article>
                ))}
            </div>

            {data.pages > 1 && <div className="flex justify-center"><Pagination currentPage={page} totalPages={data.pages} onPageChange={setPage} /></div>}
        </div>
    );
};

export default ReviewPage;
