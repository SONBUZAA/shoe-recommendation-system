import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquareText, Loader2, ChevronLeft, ChevronRight, PenLine } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import StarRating from './StarRating';
import { imageUrl } from '../../utils/imageUrl';

const DETAIL_LABELS = { match: 'Đúng với mô tả', material: 'Chất liệu', fit: 'Form giày' };
const fmt = (d) => new Date(d).toLocaleString('vi-VN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });

// Khu "Đánh giá sản phẩm" kiểu Shopee: điểm trung bình, bộ lọc, danh sách, nút viết đánh giá
export default function ProductReviews({ productId, onSummary }) {
    const [query, setQuery] = useState({ star: null, filter: null, page: 1 });
    const [data, setData] = useState(null);
    const [loadedKey, setLoadedKey] = useState(null);
    const [pendingOrder, setPendingOrder] = useState(null);
    // Đang tải khi kết quả hiện có chưa khớp sản phẩm/bộ lọc đang chọn
    const key = JSON.stringify([productId, query]);
    const loading = loadedKey !== key;

    useEffect(() => {
        const controller = new AbortController();
        const params = { page: query.page, ...(query.star && { star: query.star }), ...(query.filter && { filter: query.filter }) };
        axiosClient.get(`/reviews/product/${productId}`, { params, signal: controller.signal })
            .then((res) => { setData(res.data.data); onSummary?.(res.data.data.summary); })
            .catch(() => {})
            .finally(() => { if (!controller.signal.aborted) setLoadedKey(key); });
        return () => controller.abort();
    }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

    // Khách đã nhận hàng mà chưa đánh giá thì hiện nút "Đánh giá sản phẩm"
    useEffect(() => {
        if (!localStorage.getItem('token')) return;
        axiosClient.get(`/reviews/product/${productId}/pending`).then((res) => setPendingOrder(res.data.data?.orderId || null)).catch(() => {});
    }, [productId]);

    const summary = data?.summary;
    const pick = (patch) => setQuery({ star: null, filter: null, ...patch, page: 1 });
    const filterBtn = (active) => `px-4 py-2 rounded-lg border text-sm transition-colors ${active ? 'border-blue-600 text-blue-600 bg-white' : 'border-slate-200 bg-white text-slate-700 hover:border-blue-300'}`;

    return (
        <section id="reviews" className="scroll-mt-28">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 className="text-lg font-black uppercase tracking-wide">Đánh giá sản phẩm</h2>
                {pendingOrder && (
                    <Link to={`/orders/${pendingOrder}/review`} className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-bold hover:bg-blue-700 shadow-lg shadow-blue-100">
                        <PenLine size={16} /> Đánh giá sản phẩm
                    </Link>
                )}
            </div>

            {summary && (
                <div className="flex flex-col md:flex-row md:items-center gap-6 p-6 rounded-2xl bg-blue-50/60 border border-blue-100 mb-6">
                    <div className="text-center md:w-40 shrink-0">
                        <p className="text-blue-600"><span className="text-4xl font-black">{summary.total ? summary.average.toFixed(1) : '0'}</span> <span className="text-lg">trên 5</span></p>
                        <StarRating value={summary.average} size={20} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <button onClick={() => pick({})} className={filterBtn(!query.star && !query.filter)}>Tất cả</button>
                        {[5, 4, 3, 2, 1].map((s) => (
                            <button key={s} onClick={() => pick({ star: s })} className={filterBtn(query.star === s)}>{s} Sao ({summary.byStar[s]})</button>
                        ))}
                        <button onClick={() => pick({ filter: 'comment' })} className={filterBtn(query.filter === 'comment')}>Có bình luận ({summary.withComment})</button>
                        <button onClick={() => pick({ filter: 'photo' })} className={filterBtn(query.filter === 'photo')}>Có hình ảnh ({summary.withPhotos})</button>
                    </div>
                </div>
            )}

            {loading && !data ? (
                <div className="py-16 flex justify-center"><Loader2 className="animate-spin text-blue-600" /></div>
            ) : data?.items.length ? (
                <div className={`divide-y divide-slate-100 transition-opacity ${loading ? 'opacity-50' : ''}`}>
                    {data.items.map((r) => <ReviewItem key={r.id} review={r} />)}
                </div>
            ) : (
                <div className="py-14 text-center text-slate-400">
                    <MessageSquareText size={44} className="mx-auto mb-3 text-slate-200" />
                    {summary?.total ? 'Không có đánh giá phù hợp với bộ lọc' : 'Chưa có đánh giá nào. Hãy là người đầu tiên đánh giá sản phẩm này!'}
                </div>
            )}

            {data?.totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 mt-6">
                    <button disabled={query.page <= 1} onClick={() => setQuery({ ...query, page: query.page - 1 })} aria-label="Trang trước" className="p-2 rounded-lg border border-slate-200 disabled:opacity-40"><ChevronLeft size={18} /></button>
                    <span className="text-sm text-slate-500">{query.page} / {data.totalPages}</span>
                    <button disabled={query.page >= data.totalPages} onClick={() => setQuery({ ...query, page: query.page + 1 })} aria-label="Trang sau" className="p-2 rounded-lg border border-slate-200 disabled:opacity-40"><ChevronRight size={18} /></button>
                </div>
            )}
        </section>
    );
}

function ReviewItem({ review }) {
    const [zoom, setZoom] = useState(null);
    return (
        <article className="flex gap-4 py-6">
            {review.avatar
                ? <img src={imageUrl(review.avatar)} alt="" className="w-10 h-10 rounded-full object-cover shrink-0" />
                : <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-orange-500 text-white flex items-center justify-center font-bold shrink-0">{review.author[0]?.toUpperCase()}</div>}
            <div className="flex-1 min-w-0">
                <p className="text-sm font-medium">{review.author}</p>
                <StarRating value={review.rating} size={13} />
                <p className="text-xs text-slate-400 mt-1">{fmt(review.createdAt)}{review.variant && ` | Phân loại hàng: ${review.variant}`}</p>

                <div className="mt-3 space-y-1 text-sm">
                    {Object.entries(review.details || {}).map(([k, v]) => (
                        <p key={k}><span className="text-slate-400">{DETAIL_LABELS[k] || k}: </span>{v}</p>
                    ))}
                    {review.comment && <p className="text-slate-800 whitespace-pre-line leading-relaxed">{review.comment}</p>}
                </div>

                {review.tags?.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mt-3">
                        {review.tags.map((t) => <span key={t} className="px-2.5 py-1 rounded-full bg-slate-100 text-xs text-slate-600">{t}</span>)}
                    </div>
                )}

                {review.images?.length > 0 && (
                    <>
                        <div className="flex flex-wrap gap-2 mt-3">
                            {review.images.map((src) => (
                                <button key={src} onClick={() => setZoom(zoom === src ? null : src)} className={`w-20 h-20 rounded-lg overflow-hidden border-2 ${zoom === src ? 'border-blue-500' : 'border-transparent'}`}>
                                    <img src={imageUrl(src)} alt="Ảnh đánh giá" className="w-full h-full object-cover" />
                                </button>
                            ))}
                        </div>
                        {zoom && <img src={imageUrl(zoom)} alt="Ảnh đánh giá phóng to" onClick={() => setZoom(null)} className="page-enter mt-3 max-h-96 rounded-xl cursor-zoom-out" />}
                    </>
                )}
            </div>
        </article>
    );
}
