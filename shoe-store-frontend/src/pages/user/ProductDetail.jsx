/* eslint-disable react-hooks/exhaustive-deps */
import React, { useState, useEffect } from 'react';
import { useFallbackOnError } from '../../utils/fallbackImage';
import { useParams, useNavigate, Link } from 'react-router-dom';
import axios from 'axios';
import { ShoppingCart, ChevronRight, ShieldCheck, Truck, Plus, Minus } from 'lucide-react';
import toast, { Toaster } from 'react-hot-toast';
import { useCart } from '../../context/CartContext';
import RecommendationList from '../../components/product/RecommendationList';
import SizeAdvisor from '../../components/product/SizeAdvisor';
import WishlistButton from '../../components/product/WishlistButton';
import PriceTag from '../../components/product/PriceTag';
import { colorName } from '../../utils/colorName';
import ProductReviews from '../../components/review/ProductReviews';
import StarRating from '../../components/review/StarRating';
import { API_URL, SERVER_URL } from '../../config/api';

const ProductDetail = () => {
    const { slug } = useParams();
    const navigate = useNavigate();
    const { updateCartCount } = useCart();

    // Biến môi trường
    const BASE_URL = SERVER_URL;

    const [product, setProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [quantity, setQuantity] = useState(1);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const [selectedColor, setSelectedColor] = useState(null);
    const [selectedSize, setSelectedSize] = useState(null);
    const [currentVariant, setCurrentVariant] = useState(null);
    const [tab, setTab] = useState(() => (window.location.hash === '#reviews' ? 'reviews' : 'description'));
    const [reviewSummary, setReviewSummary] = useState(null);
    const openReviews = () => {
        setTab('reviews');
        document.getElementById('product-tabs')?.scrollIntoView({ behavior: 'smooth' });
    };

    // 1. Lấy chi tiết sản phẩm
    useEffect(() => {
        const fetchProductDetail = async () => {
            setLoading(true);
            try {
                const response = await axios.get(`${API_URL}/products/detail/${slug}`);
                const data = response.data.data;
                setProduct(data);

                if (data.variants && data.variants.length > 0) {
                    // Chọn màu đầu tiên mặc định
                    setSelectedColor(data.variants[0].color);
                    // Track view cho sản phẩm tổng quát hoặc biến thể đầu
                    trackUserAction(data.variants[0].id, 'view');
                }
            } catch (error) {
                console.error("Lỗi lấy chi tiết sản phẩm:", error);
                toast.error("Không thể tải thông tin sản phẩm");
            } finally {
                setLoading(false);
            }
        };
        fetchProductDetail();
        window.scrollTo(0, 0); // Cuộn lên đầu trang khi đổi slug
    }, [slug]);

    // 2. Tìm biến thể khớp với Màu và Size
    useEffect(() => {
        if (product && selectedColor && selectedSize) {
            const variant = product.variants.find(
                v => v.color === selectedColor && v.size === selectedSize
            );
            setCurrentVariant(variant);

            // Nếu tìm thấy biến thể cụ thể, track view cho biến thể đó
            if (variant) {
                trackUserAction(variant.id, 'view');
            }
        } else {
            setCurrentVariant(null);
        }
    }, [selectedColor, selectedSize, product]);

    // Hàm trackUserAction (Gửi dữ liệu về AI Recommendation)
    const trackUserAction = async (variant_id, action) => {
        try {
            await axios.post(`${API_URL}/behavior/track`, {
                variant_id,
                action
            });
        } catch (err) {
            console.warn("Tracking hint:", action, err.message);
        }
    };

    const handleAddToCart = async () => {
        if (!currentVariant) {
            toast.error("Vui lòng chọn Kích cỡ!");
            document.getElementById('size-picker')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
        }

        const token = localStorage.getItem('token');
        if (!token) {
            navigate('/auth/login', { state: { message: 'Vui lòng đăng nhập để mua hàng', from: { pathname: `/product/${slug}` } } });
            return;
        }

        try {
            setIsSubmitting(true);
            const response = await axios.post(
                `${API_URL}/cart/add`,
                { variant_id: currentVariant.id, quantity: quantity },
                { headers: { Authorization: `Bearer ${token}` } }
            );

            if (response.data) {
                toast.success("Đã thêm vào giỏ hàng!");
                updateCartCount();
                trackUserAction(currentVariant.id, 'add_to_cart');
            }
        } catch (error) {
            toast.error(error.response?.data?.message || "Lỗi khi thêm vào giỏ hàng");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (loading) return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
            <p className="text-xs font-black uppercase tracking-[0.3em] text-slate-400 animate-pulse">Loading Sneaker...</p>
        </div>
    );

    if (!product) return <div className="min-h-screen flex items-center justify-center font-bold">Không tìm thấy sản phẩm.</div>;

    const colors = [...new Set(product.variants.map(v => v.color))];
    const sizesForColor = product.variants
        .filter(v => v.color === selectedColor)
        .map(v => ({ size: v.size, stock: v.stock }))
        .sort((a, b) => a.size.localeCompare(b.size, undefined, { numeric: true }));

    return (
        <div className="max-w-[1440px] mx-auto px-4 md:px-8 py-8 lg:py-12">
            <Toaster position="bottom-right" reverseOrder={false} />

            {/* Breadcrumb - Minimalist style */}
            <nav className="flex items-center gap-3 text-[11px] font-medium uppercase tracking-widest text-slate-500 mb-8">
                <Link to="/" className="hover:text-blue-600 transition-colors">Home</Link>
                <ChevronRight size={10} />
                <Link to="/products" className="hover:text-blue-600 transition-colors">Shop</Link>
                <ChevronRight size={10} />
                <span className="text-slate-900 truncate">{product.name}</span>
            </nav>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-start">
                {/* Ảnh sản phẩm - Sticky on Desktop */}
                <div className="lg:sticky lg:top-28 aspect-[4/5] overflow-hidden bg-slate-100">
                    <img
                        src={product.image?.startsWith('http') ? product.image : `${BASE_URL}/${product.image}`}
                        alt={product.name}
                        className="w-full h-full object-cover"
                        onError={useFallbackOnError}
                    />
                </div>

                {/* Thông tin chi tiết */}
                <div className="flex flex-col">
                    <div className="mb-10">
                        <div className="flex items-center justify-between mb-4">
                            <span className="text-[11px] font-medium uppercase tracking-widest text-slate-500">
                                {product.brand ? `${product.brand} · ` : ''}Chính hãng 100%
                            </span>
                            <WishlistButton
                                product={{
                                    id: product.id,
                                    name: product.name,
                                    slug: product.slug,
                                    image: product.image,
                                    minPrice: product.variants.length ? Math.min(...product.variants.map((v) => parseFloat(v.price))) : 0,
                                }}
                            />
                        </div>
                        <h1 className="text-3xl lg:text-4xl font-semibold text-black uppercase tracking-tight mb-4">
                            {product.name}
                        </h1>
                        {reviewSummary?.total > 0 && (
                            <button onClick={openReviews} className="-mt-2 mb-5 flex items-center gap-2 text-sm text-slate-500 hover:text-fuchsia-600">
                                <span className="font-bold text-amber-500 underline underline-offset-4">{reviewSummary.average.toFixed(1)}</span>
                                <StarRating value={reviewSummary.average} size={15} />
                                <span className="text-slate-300">|</span>
                                <span><b className="text-slate-800 underline underline-offset-4">{reviewSummary.total}</b> đánh giá</span>
                            </button>
                        )}
                        <div className="flex items-center gap-4">
                            <PriceTag
                                price={(currentVariant || product.variants[0])?.price}
                                original={(currentVariant || product.variants[0])?.originalPrice}
                                percent={(currentVariant || product.variants[0])?.discountPercent}
                                className="text-2xl font-semibold text-black"
                            />
                            {!currentVariant && (
                                <span className="text-xs text-slate-500">
                                    Chọn size để cập nhật giá
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Chọn Màu */}
                    <div className="mb-8">
                        <div className="flex justify-between items-center mb-4">
                            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Màu sắc: <span className="text-black ml-2">{colorName(selectedColor)}</span></p>
                        </div>
                        <div className="flex flex-wrap gap-4">
                            {colors.map(color => (
                                <button
                                    key={color}
                                    aria-label={colorName(color)}
                                    title={colorName(color)}
                                    onClick={() => { setSelectedColor(color); setSelectedSize(null); }}
                                    className={`w-11 h-11 rounded-full border p-1 transition-colors ${selectedColor === color ? 'border-black' : 'border-slate-200 hover:border-slate-500'}`}
                                >
                                    <div className="w-full h-full rounded-full border border-slate-200" style={{ backgroundColor: color }} />
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Chọn Size */}
                    <div className="mb-10">
                        <div className="flex justify-between items-center mb-4">
                            <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">Kích cỡ US/EU</p>
                        </div>
                        <SizeAdvisor
                            availableSizes={sizesForColor.filter((s) => s.stock > 0).map((s) => s.size)}
                            onPick={setSelectedSize}
                        />
                        <div id="size-picker" className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                            {sizesForColor.map(({ size, stock }) => (
                                <button
                                    key={size}
                                    disabled={stock === 0}
                                    onClick={() => setSelectedSize(size)}
                                    className={`h-12 text-sm font-medium transition-colors border flex flex-col items-center justify-center
                                        ${stock === 0 ? 'bg-slate-50 border-slate-200 text-slate-300 line-through cursor-not-allowed' :
                                            selectedSize === size ? 'bg-black border-black text-white' : 'bg-white border-slate-300 text-black hover:border-black'}`}
                                >
                                    {size}
                                    {stock < 5 && stock > 0 && <span className="text-[8px] font-normal opacity-70">Sắp hết</span>}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Số lượng & Nút Add */}
                    <div className="flex flex-col sm:flex-row gap-4 mb-12">
                        <div className="flex items-center justify-between border border-slate-300 h-14 px-2 w-full sm:w-40">
                            <button
                                onClick={() => setQuantity(prev => Math.max(1, prev - 1))}
                                className="w-10 h-10 flex items-center justify-center hover:bg-slate-100"
                            >
                                <Minus size={14} strokeWidth={3} />
                            </button>
                            <span className="font-semibold text-lg">{quantity}</span>
                            <button
                                onClick={() => setQuantity(prev => Math.min(currentVariant?.stock || 99, prev + 1))}
                                className="w-10 h-10 flex items-center justify-center hover:bg-slate-100"
                            >
                                <Plus size={14} strokeWidth={3} />
                            </button>
                        </div>

                        <button
                            onClick={handleAddToCart}
                            disabled={currentVariant?.stock === 0 || isSubmitting}
                            className="flex-1 h-14 rounded-full bg-black text-white font-semibold uppercase text-sm tracking-wide hover:bg-orange-600 transition-colors flex items-center justify-center gap-3 disabled:bg-slate-200 disabled:text-slate-400"
                        >
                            {isSubmitting ? (
                                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                            ) : (
                                <><ShoppingCart size={18} /> {currentVariant?.stock === 0 ? 'Hết hàng' : currentVariant ? 'Thêm vào giỏ' : 'Chọn size để mua'}</>
                            )}
                        </button>
                    </div>

                    {/* Chính sách - Card style */}
                    <div className="grid grid-cols-2 gap-4 pt-6 border-t border-slate-200">
                        <div className="flex flex-col gap-2">
                            <div className="text-black">
                                <Truck size={16} />
                            </div>
                            <p className="text-xs font-semibold uppercase tracking-wide">Miễn phí giao hàng</p>
                            <p className="text-xs text-slate-500">Cho hóa đơn từ 2.000.000đ</p>
                        </div>
                        <div className="flex flex-col gap-2">
                            <div className="text-black">
                                <ShieldCheck size={16} />
                            </div>
                            <p className="text-xs font-semibold uppercase tracking-wide">Bảo hành 12 tháng</p>
                            <p className="text-xs text-slate-500">Cam kết hàng Auth 100%</p>
                        </div>
                    </div>
                </div>
            </div>

            {/* Mô tả / Đánh giá */}
            <div className="mt-20" id="product-tabs">
                <div className="flex gap-10 border-b border-slate-200 mb-10">
                    {[['description', 'Mô tả chi tiết'], ['reviews', `Đánh giá (${reviewSummary?.total ?? 0})`]].map(([key, label]) => (
                        <button
                            key={key}
                            onClick={() => setTab(key)}
                            className={`pb-4 -mb-px border-b-2 text-sm font-semibold uppercase tracking-wide transition-colors ${tab === key ? 'border-black text-black' : 'border-transparent text-slate-400 hover:text-black'}`}
                        >
                            {label}
                        </button>
                    ))}
                </div>
                <div className={tab === 'description' ? 'max-w-4xl' : 'hidden'}>
                    <div className="text-slate-600 leading-relaxed text-sm whitespace-pre-line">
                        {product.description}
                    </div>
                </div>
                {/* Luôn gắn để lấy số đánh giá cho tab, chỉ ẩn khi xem mô tả */}
                <div className={tab === 'reviews' ? 'page-enter max-w-5xl' : 'hidden'}>
                    <ProductReviews productId={product.id} onSummary={setReviewSummary} />
                </div>

                {/* HỆ THỐNG GỢI Ý - Truyền variant ID hiện tại */}
                <div className="mt-20">
                    <RecommendationList
                        currentVariantId={currentVariant?.id || product.variants[0]?.id}
                    />
                </div>
            </div>
        </div>
    );
};

export default ProductDetail;