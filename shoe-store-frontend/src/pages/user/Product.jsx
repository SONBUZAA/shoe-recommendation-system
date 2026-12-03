import { useState, useEffect } from 'react';
import axios from 'axios';
import { PackageOpen, SlidersHorizontal, X } from 'lucide-react';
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

    const [filtersOpen, setFiltersOpen] = useState(false); // chỉ dùng trên điện thoại

    const Filters = (
        <div className="space-y-8 text-sm">
            <div>
                <p className="font-semibold uppercase mb-3">Thương hiệu</p>
                <ul className="max-h-64 overflow-y-auto pr-2 space-y-1">
                    {['', ...BRANDS].map((item) => (
                        <li key={item || 'all'}>
                            <button type="button" onClick={() => setParam({ brand: item })} aria-pressed={brand === item}
                                className={`w-full text-left py-1.5 flex items-center gap-2 hover:underline underline-offset-4 ${brand === item ? 'font-semibold' : 'text-slate-600'}`}>
                                <span className={`w-3.5 h-3.5 border ${brand === item ? 'bg-black border-black' : 'border-slate-400'}`} aria-hidden="true" />
                                {item || 'Tất cả'}
                            </button>
                        </li>
                    ))}
                </ul>
            </div>
            <div>
                <p className="font-semibold uppercase mb-3">Khoảng giá</p>
                <ul className="space-y-1">
                    {PRICES.map((p) => {
                        const active = minPrice === p.min && maxPrice === p.max;
                        return (
                            <li key={p.label}>
                                <button type="button" aria-pressed={active} onClick={() => setParam(active ? { min: '', max: '' } : { min: p.min, max: p.max })}
                                    className={`w-full text-left py-1.5 flex items-center gap-2 hover:underline underline-offset-4 ${active ? 'font-semibold' : 'text-slate-600'}`}>
                                    <span className={`w-3.5 h-3.5 border ${active ? 'bg-black border-black' : 'border-slate-400'}`} aria-hidden="true" />
                                    {p.label}
                                </button>
                            </li>
                        );
                    })}
                </ul>
            </div>
            <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={inStock} onChange={(e) => setParam({ stock: e.target.checked ? '1' : '' })} className="w-4 h-4 accent-black" />
                <span className="font-semibold uppercase">Chỉ hiện còn hàng</span>
            </label>
            {hasFilter && (
                <button type="button" onClick={() => setSearchParams({})} className="flex items-center gap-1.5 font-medium underline underline-offset-4 hover:text-orange-600">
                    <X size={14} /> Xoá bộ lọc
                </button>
            )}
        </div>
    );

    return (
        <div className="min-h-screen pb-24">
            <div className="max-w-[1440px] mx-auto px-4 md:px-8 pt-10">
                <h1 key={brand} className="page-enter text-3xl md:text-5xl font-semibold uppercase tracking-tight">{brand || 'Tất cả sản phẩm'}</h1>
                <p className="mt-2 text-sm text-slate-600">{loading ? 'Đang tải...' : searchTerm ? `${total} mẫu giày cho “${searchTerm}”` : `${total} mẫu giày`}</p>
            </div>

            {aiQuery && <AIResults query={aiQuery} onClose={() => setParam({ ai: '' })} />}

            <div className="max-w-[1440px] mx-auto px-4 md:px-8 mt-8 flex flex-col lg:flex-row gap-10">
                {/* Bộ lọc: cột bên trái trên máy tính, nút bật tắt trên điện thoại */}
                <aside className="lg:w-60 shrink-0" aria-label="Bộ lọc">
                    <button type="button" onClick={() => setFiltersOpen(!filtersOpen)} aria-expanded={filtersOpen}
                        className="lg:hidden w-full h-11 border border-black flex items-center justify-center gap-2 text-sm font-semibold uppercase">
                        <SlidersHorizontal size={16} /> Bộ lọc {hasFilter && <span className="w-2 h-2 rounded-full bg-orange-600" />}
                    </button>
                    <div className={`${filtersOpen ? 'block' : 'hidden'} lg:block mt-4 lg:mt-0 lg:sticky lg:top-24`}>
                        <p className="hidden lg:block font-semibold uppercase mb-6">Bộ lọc</p>
                        {Filters}
                    </div>
                </aside>

                <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-end gap-3 pb-4 mb-6 border-b border-slate-200 text-sm">
                        <label htmlFor="sort" className="text-slate-500">Sắp xếp</label>
                        <select id="sort" value={sort} onChange={(e) => setParam({ sort: e.target.value })} className="border border-slate-300 h-10 px-3 font-medium outline-none focus:border-black bg-white">
                            {SORTS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                        </select>
                    </div>

                    {loading ? (
                        <ProductGridSkeleton count={PAGE_SIZE} />
                    ) : products.length > 0 ? (
                        <>
                            <div className="grid grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-10">
                                {products.map((product, i) => (
                                    <Reveal key={product.id} delay={(i % 3) * 70}>
                                        <ProductCard product={product} />
                                    </Reveal>
                                ))}
                            </div>
                            <div className="mt-14 flex justify-center">
                                <Pagination currentPage={currentPage} totalPages={Math.ceil(total / PAGE_SIZE) || 1} onPageChange={changePage} />
                            </div>
                        </>
                    ) : (
                        <div className="flex flex-col items-center py-24 text-slate-400">
                            <PackageOpen size={56} strokeWidth={1} />
                            <p className="mt-4 font-semibold">Không tìm thấy sản phẩm phù hợp</p>
                            {hasFilter && <button type="button" onClick={() => setSearchParams({})} className="mt-3 text-sm font-semibold text-black underline underline-offset-4">Xoá bộ lọc</button>}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default Product;
