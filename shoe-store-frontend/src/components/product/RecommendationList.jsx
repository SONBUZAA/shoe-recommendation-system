import React, { useState, useEffect } from 'react';
import { FALLBACK_IMAGE } from '../../utils/fallbackImage';
import axios from 'axios';
import { Link } from 'react-router-dom';
import { imageUrl } from '../../utils/imageUrl';
import PriceTag from './PriceTag';
import { API_URL } from '../../config/api';

const RecommendationList = ({ currentVariantId }) => {
    const [recommendations, setRecommendations] = useState([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        const fetchRecs = async () => {
            if (!currentVariantId || currentVariantId === 'undefined') return;

            try {
                setLoading(true);
                // Gọi API lấy gợi ý
                const res = await axios.get(`${API_URL}/behavior/recommendations/${currentVariantId}`);
                // Gợi ý theo từng biến thể nên cùng một đôi giày có thể xuất hiện nhiều lần: giữ một mục cho mỗi sản phẩm
                const seen = new Set();
                setRecommendations(res.data.data.filter((r) => {
                    const key = r.variant?.product?.slug;
                    if (!key || seen.has(key)) return false;
                    seen.add(key);
                    return true;
                }));
            } catch (err) {
                console.error("Lỗi API Recommendation:", err.message);
            } finally {
                setLoading(false);
            }
        };
        fetchRecs();
    }, [currentVariantId]);

    if (loading) return <div className="py-10 text-center italic text-gray-400">Đang tìm sản phẩm bạn có thể thích...</div>;
    if (recommendations.length === 0) return null;

    return (
        <div className="mt-20">
            <h2 className="text-2xl font-black mb-8 italic uppercase tracking-tighter">Có thể bạn cũng thích</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {recommendations.map((item) => {
                    const variant = item.variant;
                    const prod = variant?.product;

                    // Xử lý logic ảnh: ưu tiên ảnh từ variant hoặc ảnh chính của product
                    const rawImg = prod?.image;
                    const imgUrl = imageUrl(rawImg) || FALLBACK_IMAGE;

                    return (
                        <Link
                            to={`/product/${prod?.slug}`}
                            key={item.variant_id}
                            className="group bg-white p-4 rounded-2rem border border-gray-100 hover:shadow-2xl hover:shadow-blue-100 transition-all duration-500"
                        >
                            <div className="aspect-square rounded-2xl overflow-hidden bg-gray-50 mb-4">
                                <img
                                    src={imgUrl}
                                    alt={prod?.name}
                                    loading="lazy"
                                    className="w-full h-full object-cover transition-transform duration-500"
                                />
                            </div>
                            <h3 className="font-bold text-gray-900 line-clamp-1">{prod?.name}</h3>
                            <div className="mt-1">
                                <PriceTag price={variant?.price} original={variant?.originalPrice} percent={variant?.discountPercent} className="text-blue-600 font-black" />
                            </div>
                            <div className="mt-2 text-[10px] text-gray-300 uppercase font-bold tracking-widest">
                                Gợi ý dựa trên sở thích
                            </div>
                        </Link>
                    );
                })}
            </div>
        </div>
    );
};

export default RecommendationList;