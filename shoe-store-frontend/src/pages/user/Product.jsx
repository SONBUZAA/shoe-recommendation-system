import { useState, useEffect } from 'react';
import axios from 'axios';
import { PackageOpen, ArrowUpDown, X } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { API_URL } from '../../config/api';
import { BRANDS } from '../../config/brands';
import AIResults from '../../components/ai/AISearch';
import Pagination from '../../components/common/Pagination';
import Reveal from '../../components/common/Reveal';
import ProductCard, { ProductGridSkeleton } from '../../components/product/ProductCard';

const PAGE_SIZE = 12;
const SORTS = [
    { value: '', label: 'Mới nhất' },
    { value: 'price_asc', label: 'Giá thấp đến cao' },
    { value: 'price_desc', label: 'Giá cao đến thấp' }
];
// Khoảng giá tính theo nghìn đồng, khớp với giá lưu trong hệ thống
const PRICES = [
    { label: 'Dưới 1,5 triệu', min: '', max: '1500' },
    { label: '1,5 – 3 triệu', min: '1500', max: '3000' },
    { label: '3 – 5 triệu', min: '3000', max: '5000' },
    { label: 'Trên 5 triệu', min: '5000', max: '' }
];

const Product = () => {
    const [result, setResult] = useState({ key: null, products: [], total: 0 });
    const [searchParams, setSearchParams] = useSearchParams();
    // Từ khoá lấy từ địa chỉ (?q=) để ô tìm kiếm ở header chuyển sang đây và có thể chia sẻ
    const searchTerm = searchParams.get('q') || '';
    const aiQuery = searchParams.get('ai') || ''; // câu mô tả gửi cho AI từ thanh tìm kiếm
    const brand = searchParams.get('brand') || '';
    const sort = searchParams.get('sort') || '';
    const minPrice = searchParams.get('min') || '';
    const maxPrice = searchParams.get('max') || '';
    const inStock = searchParams.get('stock') === '1';
    // Đổi một tham số lọc, giữ nguyên các tham số còn lại
    const setParam = (changes) => {
        const next = new URLSearchParams(searchParams);
        Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
        setSearchParams(next, { replace: 'q' in changes }); // gõ từ khoá không làm đầy lịch sử trình duyệt
    };
    const hasFilter = searchTerm || brand || sort || minPrice || maxPrice || inStock;
    // Số trang gắn với bộ lọc: đổi hãng hay từ khoá thì tự về trang 1
    const filterKey = `${brand}|${searchTerm}|${sort}|${minPrice}|${maxPrice}|${inStock}`;
    const [paging, setPaging] = useState({ filterKey, page: 1 });
    const currentPage = paging.filterKey === filterKey ? paging.page : 1;
    const requestKey = `${filterKey}|${currentPage}`;
    const loading = result.key !== requestKey;
    const { products, total } = result;

    useEffect(() => {
        // Chờ người dùng gõ xong, và huỷ yêu cầu cũ để kết quả không bị ghi đè sai thứ tự
        const controller = new AbortController();
        const timer = setTimeout(async () => {
            try {
                const res = await axios.get(`${API_URL}/products/variants`, {
                    params: { page: currentPage, pageSize: PAGE_SIZE, search: searchTerm || undefined, brand: brand || undefined, sort: sort || undefined, minPrice: minPrice || undefined, maxPrice: maxPrice || undefined, inStock: inStock ? 1 : undefined },
                    signal: controller.signal
                });
                setResult({ key: requestKey, products: res.data.data, total: res.data.total });
            } catch (error) {
                if (axios.isCancel(error)) return;
                console.error('Lỗi khi tải sản phẩm:', error);
                setResult({ key: requestKey, products: [], total: 0 });
            }
        }, searchTerm ? 400 : 0);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [currentPage, searchTerm, brand, sort, minPrice, maxPrice, inStock, requestKey]);

    const changePage = (page) => {
        setPaging({ filterKey, page });
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    return (
        <div className="min-h-screen pb-24">
            <div className="bg-blue-900 text-white">
                <div className="max-w-7xl mx-auto px-4 py-12 flex flex-col md:flex-row md:items-end justify-between gap-6">
                    <div>
                        <h1 key={brand} className="page-enter text-4xl md:text-6xl font-bold">{brand || 'Tất cả sản phẩm'}</h1>
                        <p className="mt-2 text-blue-200">{loading ? 'Đang tải...' : searchTerm ? `${total} mẫu giày cho “${searchTerm}”` : `${total} mẫu giày`}</p>
                    </div>
                </div>
            </div>

            {aiQuery && <AIResults query={aiQuery} onClose={() => setParam({ ai: '' })} />}

            {/* Lọc theo hãng, cuộn ngang trên màn hình nhỏ */}
            <div className="max-w-7xl mx-auto px-4 mt-6 flex gap-2 overflow-x-auto md:flex-wrap pb-2">
                {['', ...BRANDS].map((item) => (
                    <button
                        key={item || 'all'}
                        type="button"
                        onClick={() => setParam({ brand: item })}
                        aria-pressed={brand === item}
                        className={`shrink-0 px-5 py-2.5 rounded-full border text-sm font-bold transition-all active:scale-95 ${brand === item ? 'bg-blue-800 border-blue-800 text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-blue-600'}`}
                    >
                        {item || 'Tất cả'}
                    </button>
                ))}
            </div>

            {/* Sắp xếp và lọc giá, lưu trên địa chỉ để chia sẻ hoặc quay lại đúng bộ lọc */}
            <div className="max-w-7xl mx-auto px-4 mt-3 flex flex-wrap items-center gap-2">
                <label className="flex items-center gap-2 text-sm font-semibold text-slate-600 bg-white border border-slate-200 rounded-full pl-4 pr-2 py-1.5">
                    <ArrowUpDown size={15} />
                    <select value={sort} onChange={(e) => setParam({ sort: e.target.value })} aria-label="Sắp xếp" className="bg-transparent font-bold text-slate-900 outline-none cursor-pointer py-1">
                        {SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                    </select>
                </label>
                {PRICES.map((p) => {
                    const active = minPrice === p.min && maxPrice === p.max;
                    return (
                        <button key={p.label} type="button" aria-pressed={active} onClick={() => setParam(active ? { min: '', max: '' } : { min: p.min, max: p.max })}
                            className={`px-4 py-2 rounded-full border text-sm font-semibold transition-all active:scale-95 ${active ? 'bg-orange-500 border-orange-500 text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-orange-400'}`}>
                            {p.label}
                        </button>
                    );
                })}
                <label className="flex items-center gap-2 px-4 py-2 rounded-full border border-slate-200 bg-white text-sm font-semibold text-slate-700 cursor-pointer">
                    <input type="checkbox" checked={inStock} onChange={(e) => setParam({ stock: e.target.checked ? '1' : '' })} /> Còn hàng
                </label>
                {hasFilter && (
                    <button type="button" onClick={() => setSearchParams({})} className="flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-red-600">
                        <X size={14} /> Xoá bộ lọc
                    </button>
                )}
            </div>

            <div className="max-w-7xl mx-auto px-4 mt-6">
                {loading ? (
                    <ProductGridSkeleton count={PAGE_SIZE} />
                ) : products.length > 0 ? (
                    <>
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                            {products.map((product, i) => (
                                <Reveal key={product.id} delay={(i % 4) * 70}>
                                    <ProductCard product={product} />
                                </Reveal>
                            ))}
                        </div>
                        <div className="mt-12 flex justify-center">
                            <Pagination currentPage={currentPage} totalPages={Math.ceil(total / PAGE_SIZE) || 1} onPageChange={changePage} />
                        </div>
                    </>
                ) : (
                    <div className="flex flex-col items-center py-24 text-slate-400">
                        <PackageOpen size={56} strokeWidth={1} />
                        <p className="mt-4 font-semibold">Không tìm thấy sản phẩm phù hợp</p>
                        {hasFilter && <button type="button" onClick={() => setSearchParams({})} className="mt-3 text-sm font-bold text-blue-700 hover:underline">Xoá bộ lọc</button>}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Product;
