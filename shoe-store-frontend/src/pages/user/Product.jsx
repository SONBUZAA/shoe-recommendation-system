import { useState, useEffect } from 'react';
import axios from 'axios';
import { Search, PackageOpen } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { API_URL } from '../../config/api';
import { BRANDS } from '../../config/brands';
import AISearch from '../../components/ai/AISearch';
import Pagination from '../../components/common/Pagination';
import Reveal from '../../components/common/Reveal';
import ProductCard, { ProductGridSkeleton } from '../../components/product/ProductCard';

const PAGE_SIZE = 12;

const Product = () => {
    const [result, setResult] = useState({ key: null, products: [], total: 0 });
    const [searchTerm, setSearchTerm] = useState('');
    const [searchParams, setSearchParams] = useSearchParams();
    const brand = searchParams.get('brand') || '';
    // Số trang gắn với bộ lọc: đổi hãng hay từ khoá thì tự về trang 1
    const filterKey = `${brand}|${searchTerm}`;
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
                    params: { page: currentPage, pageSize: PAGE_SIZE, search: searchTerm || undefined, brand: brand || undefined },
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
    }, [currentPage, searchTerm, brand, requestKey]);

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
                        <p className="mt-2 text-blue-200">{loading ? 'Đang tải...' : `${total} mẫu giày`}</p>
                    </div>
                    <div className="relative w-full md:w-96">
                        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
                        <input
                            type="search"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Tìm theo tên sản phẩm"
                            aria-label="Tìm theo tên sản phẩm"
                            className="w-full bg-white text-slate-900 rounded-full pl-11 pr-5 py-3 text-sm outline-none focus:ring-4 focus:ring-orange-300"
                        />
                    </div>
                </div>
            </div>

            <AISearch />

            {/* Lọc theo hãng, cuộn ngang trên màn hình nhỏ */}
            <div className="max-w-7xl mx-auto px-4 mt-6 flex gap-2 overflow-x-auto md:flex-wrap pb-2">
                {['', ...BRANDS].map((item) => (
                    <button
                        key={item || 'all'}
                        type="button"
                        onClick={() => setSearchParams(item ? { brand: item } : {})}
                        aria-pressed={brand === item}
                        className={`shrink-0 px-5 py-2.5 rounded-full border text-sm font-bold transition-all active:scale-95 ${brand === item ? 'bg-blue-800 border-blue-800 text-white' : 'bg-white border-slate-200 text-slate-700 hover:border-blue-600'}`}
                    >
                        {item || 'Tất cả'}
                    </button>
                ))}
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
                    </div>
                )}
            </div>
        </div>
    );
};

export default Product;
