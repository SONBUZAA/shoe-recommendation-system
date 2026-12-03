import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Camera, X, Loader2, CheckCircle2, ArrowLeft, Store } from 'lucide-react';
import axiosClient from '../../api/axiosClient';
import StarRating from '../../components/review/StarRating';
import { RATING_LABELS } from '../../utils/ratingLabels';
import { imageUrl } from '../../utils/imageUrl';
import { BRAND } from '../../config/brand';

const MAX_IMAGES = 5;
const DETAIL_FIELDS = [
    { key: 'match', label: 'Đúng với mô tả', placeholder: 'để lại đánh giá' },
    { key: 'material', label: 'Chất liệu', placeholder: 'để lại đánh giá' },
    { key: 'fit', label: 'Form giày', placeholder: 'để lại đánh giá' }
];

const emptyDraft = () => ({ rating: 5, comment: '', details: {}, tags: [], files: [], showName: true });

// Trang đánh giá sản phẩm của một đơn đã giao (giống Shopee)
export default function ReviewOrder() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [order, setOrder] = useState(null);
    const [drafts, setDrafts] = useState({});
    const [error, setError] = useState('');
    const [saving, setSaving] = useState(false);
    const [done, setDone] = useState(false);

    useEffect(() => {
        axiosClient.get(`/reviews/order/${id}`)
            .then((res) => {
                setOrder(res.data.data);
                setDrafts(Object.fromEntries(res.data.data.items.filter((i) => !i.review).map((i) => [i.orderItemId, emptyDraft()])));
            })
            .catch((err) => setError(err.response?.data?.message || 'Không tải được đơn hàng'));
    }, [id]);

    // Dọn link xem trước ảnh khi rời trang
    const draftsRef = useRef(drafts);
    draftsRef.current = drafts;
    useEffect(() => () => Object.values(draftsRef.current).forEach((d) => d.files.forEach((f) => URL.revokeObjectURL(f.preview))), []);

    const update = (itemId, patch) => setDrafts((all) => ({ ...all, [itemId]: { ...all[itemId], ...patch } }));

    const submit = async () => {
        setSaving(true);
        setError('');
        try {
            for (const [itemId, d] of Object.entries(drafts)) {
                const form = new FormData();
                form.append('order_item_id', itemId);
                form.append('rating', d.rating);
                form.append('comment', d.comment);
                form.append('details', JSON.stringify(d.details));
                form.append('tags', JSON.stringify(d.tags));
                form.append('anonymous', String(!d.showName));
                d.files.forEach((f) => form.append('images', f.file));
                await axiosClient.post('/reviews', form, { headers: { 'Content-Type': 'multipart/form-data' } });
                // Đã gửi xong sản phẩm này: bỏ khỏi danh sách chờ để bấm lại không gửi trùng
                setDrafts((all) => { const next = { ...all }; delete next[itemId]; return next; });
            }
            setDone(true);
            setTimeout(() => navigate('/my-orders?tab=delivered'), 1800);
        } catch (err) {
            setError(err.response?.data?.message || 'Không gửi được đánh giá, vui lòng thử lại');
        } finally {
            setSaving(false);
        }
    };

    if (done) return (
        <div className="page-enter min-h-[60vh] flex flex-col items-center justify-center text-center px-4">
            <div className="w-20 h-20 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center animate-bounce"><CheckCircle2 size={42} /></div>
            <h2 className="mt-5 text-2xl font-bold">Cảm ơn bạn đã đánh giá!</h2>
            <p className="mt-2 text-slate-500">Đánh giá của bạn giúp người mua khác chọn giày dễ hơn.</p>
        </div>
    );

    if (!order) return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-4 text-center">
            {error ? <><p className="text-rose-600 font-semibold">{error}</p><Link to="/my-orders" className="text-blue-600 font-bold hover:underline">Về đơn mua</Link></> : <Loader2 className="animate-spin text-blue-600" size={36} />}
        </div>
    );

    const pending = Object.keys(drafts).length;

    return (
        <div className="max-w-3xl mx-auto px-4 py-8">
            <button onClick={() => navigate(-1)} className="mb-4 flex items-center gap-1 text-sm text-slate-500 hover:text-blue-600"><ArrowLeft size={16} /> Trở lại</button>

            <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-100">
                    <h1 className="text-xl font-bold">Đánh giá sản phẩm</h1>
                    <p className="text-sm text-slate-500 flex items-center gap-1 mt-0.5"><Store size={14} /> {BRAND.name} · Đơn #{order.id}</p>
                </div>

                <div className="divide-y divide-slate-100">
                    {order.items.map((item) => (
                        <div key={item.orderItemId} className="px-6 py-6">
                            <div className="flex gap-3 mb-5">
                                <img src={imageUrl(item.product?.image)} alt="" className="w-16 h-16 rounded-lg object-cover border border-slate-100" />
                                <div>
                                    <p className="font-semibold">{item.product?.name}</p>
                                    <p className="text-xs text-slate-500 mt-1">Phân loại hàng: {item.variant}</p>
                                </div>
                            </div>
                            {item.review
                                ? <ReviewedView review={item.review} />
                                : <ReviewForm draft={drafts[item.orderItemId]} tags={order.tags} onChange={(patch) => update(item.orderItemId, patch)} />}
                        </div>
                    ))}
                </div>

                {error && <p role="alert" className="mx-6 mb-4 p-3 rounded-xl bg-rose-50 text-rose-700 text-sm font-semibold">{error}</p>}

                <div className="sticky bottom-0 flex justify-end gap-3 px-6 py-4 bg-white border-t border-slate-100">
                    <button onClick={() => navigate('/my-orders?tab=delivered')} className="px-8 py-3 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-100">TRỞ LẠI</button>
                    {pending > 0 && (
                        <button onClick={submit} disabled={saving} className="min-w-[150px] px-8 py-3 rounded-xl text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 flex items-center justify-center gap-2">
                            {saving ? <Loader2 size={18} className="animate-spin" /> : 'HOÀN THÀNH'}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}

function ReviewForm({ draft, tags, onChange }) {
    const fileInput = useRef(null);
    const [fileError, setFileError] = useState('');
    if (!draft) return null;

    const addFiles = (list) => {
        setFileError('');
        const ok = [...list].filter((f) => ['image/jpeg', 'image/png'].includes(f.type) && f.size <= 5 * 1024 * 1024);
        if (ok.length < list.length) setFileError('Chỉ nhận ảnh JPG/PNG, mỗi ảnh tối đa 5MB');
        const room = MAX_IMAGES - draft.files.length;
        if (ok.length > room) setFileError(`Tối đa ${MAX_IMAGES} ảnh`);
        onChange({ files: [...draft.files, ...ok.slice(0, room).map((file) => ({ file, preview: URL.createObjectURL(file) }))] });
    };
    const removeFile = (i) => {
        URL.revokeObjectURL(draft.files[i].preview);
        onChange({ files: draft.files.filter((_, j) => j !== i) });
    };
    const toggleTag = (t) => onChange({ tags: draft.tags.includes(t) ? draft.tags.filter((x) => x !== t) : [...draft.tags, t] });

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4">
                <span className="text-sm font-medium w-40">Chất lượng sản phẩm</span>
                <StarRating value={draft.rating} onChange={(rating) => onChange({ rating })} size={30} />
                <span className="text-sm font-semibold text-amber-500">{RATING_LABELS[draft.rating]}</span>
            </div>

            <div className="flex flex-wrap gap-2">
                {tags.map((t) => (
                    <button key={t} type="button" onClick={() => toggleTag(t)}
                        className={`px-3 py-1.5 rounded-full text-xs border transition-colors ${draft.tags.includes(t) ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200 text-slate-600 hover:border-blue-300'}`}>
                        {t}
                    </button>
                ))}
            </div>

            <div className="rounded-xl bg-slate-50 p-4 space-y-2">
                {DETAIL_FIELDS.map((f) => (
                    <label key={f.key} className="flex items-center gap-2 text-sm border-b border-slate-200 pb-2">
                        <span className="text-slate-500 whitespace-nowrap">{f.label}:</span>
                        <input
                            value={draft.details[f.key] || ''}
                            maxLength={100}
                            onChange={(e) => onChange({ details: { ...draft.details, [f.key]: e.target.value } })}
                            placeholder={f.placeholder}
                            className="flex-1 bg-transparent outline-none placeholder:text-slate-300"
                        />
                    </label>
                ))}
                <textarea
                    value={draft.comment}
                    maxLength={1000}
                    onChange={(e) => onChange({ comment: e.target.value })}
                    rows={4}
                    placeholder="Hãy chia sẻ những điều bạn thích về sản phẩm này với những người mua khác nhé."
                    className="w-full bg-transparent outline-none text-sm resize-none pt-1 placeholder:text-slate-400"
                />
                <p className="text-right text-[11px] text-slate-400">{draft.comment.length}/1000</p>
            </div>

            <div className="flex flex-wrap gap-3">
                {draft.files.map((f, i) => (
                    <div key={f.preview} className="relative w-20 h-20">
                        <img src={f.preview} alt="" className="w-full h-full rounded-lg object-cover border border-slate-200" />
                        <button type="button" onClick={() => removeFile(i)} aria-label="Xoá ảnh" className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-slate-900/80 text-white flex items-center justify-center"><X size={14} /></button>
                    </div>
                ))}
                {draft.files.length < MAX_IMAGES && (
                    <button type="button" onClick={() => fileInput.current?.click()} className="w-20 h-20 rounded-lg border-2 border-dashed border-blue-300 text-blue-600 flex flex-col items-center justify-center text-[11px] hover:bg-blue-50">
                        <Camera size={22} /> Thêm ảnh
                        <span className="text-slate-400">{draft.files.length}/{MAX_IMAGES}</span>
                    </button>
                )}
                <input ref={fileInput} type="file" accept="image/jpeg,image/png" multiple hidden onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }} />
            </div>
            {fileError && <p className="text-xs text-rose-600">{fileError}</p>}

            <label className="flex items-center justify-between gap-4 pt-2 cursor-pointer">
                <span className="text-sm">
                    Hiển thị tên đăng nhập trên đánh giá này
                    <span className="block text-xs text-slate-400">{draft.showName ? 'Tên của bạn sẽ hiển thị' : 'Tên của bạn sẽ hiển thị dạng K*****g'}</span>
                </span>
                <span className="relative inline-flex">
                    <input type="checkbox" className="peer sr-only" checked={draft.showName} onChange={(e) => onChange({ showName: e.target.checked })} />
                    <span className="w-11 h-6 rounded-full bg-slate-200 peer-checked:bg-blue-600 transition-colors" />
                    <span className="absolute left-0.5 top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
                </span>
            </label>
        </div>
    );
}

function ReviewedView({ review }) {
    return (
        <div className="rounded-xl bg-emerald-50/50 border border-emerald-100 p-4 text-sm space-y-2">
            <div className="flex items-center gap-2"><StarRating value={review.rating} /> <span className="font-semibold text-amber-500">{RATING_LABELS[review.rating]}</span> <span className="ml-auto text-xs text-emerald-600 font-semibold">Đã đánh giá</span></div>
            {Object.entries(review.details || {}).map(([k, v]) => (
                <p key={k} className="text-slate-500">{DETAIL_FIELDS.find((f) => f.key === k)?.label}: <span className="text-slate-800">{v}</span></p>
            ))}
            {review.comment && <p className="text-slate-800 whitespace-pre-line">{review.comment}</p>}
            {review.tags?.length > 0 && <p className="text-xs text-blue-600">{review.tags.join(' · ')}</p>}
            {review.images?.length > 0 && (
                <div className="flex gap-2 flex-wrap">{review.images.map((src) => <img key={src} src={imageUrl(src)} alt="" className="w-16 h-16 rounded-lg object-cover" />)}</div>
            )}
        </div>
    );
}
