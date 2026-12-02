import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowRight } from 'lucide-react';
import { imageUrl } from '../../utils/imageUrl';
import { API_URL } from '../../config/api';


export default function Collections() {
    const [brands, setBrands] = useState(null);

    useEffect(() => {
        axios.get(`${API_URL}/products/brands`)
            .then((res) => setBrands(res.data.data))
            .catch((error) => {
                console.error('Lỗi lấy danh sách hãng:', error);
                setBrands([]);
            });
    }, []);

    return (
        <div className="max-w-7xl mx-auto px-4 py-12 min-h-[60vh]">
            <h1 className="text-4xl md:text-5xl font-bold">Chọn theo hãng</h1>
            <p className="mt-2 mb-10 text-slate-500">Mỗi hãng một cá tính. Bạn hợp với hãng nào?</p>

            {brands === null ? (
                <p className="text-slate-500">Đang tải...</p>
            ) : brands.length === 0 ? (
                <p className="text-slate-500">Chưa có hãng nào.</p>
            ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {brands.map((brand) => (
                        <Link key={brand.name} to={`/products?brand=${encodeURIComponent(brand.name)}`} className="group bg-white border border-slate-200 rounded-3xl p-3 transition duration-300 hover:-translate-y-1 hover:shadow-xl hover:border-blue-600">
                            <div className="aspect-4/3 rounded-2xl overflow-hidden bg-slate-100">
                                <img src={imageUrl(brand.image)} alt={brand.name} loading="lazy" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                            </div>
                            <div className="flex items-center justify-between px-2 py-3">
                                <div>
                                    <h2 className="text-2xl font-bold">{brand.name}</h2>
                                    <p className="text-sm text-slate-500">{brand.count} mẫu</p>
                                </div>
                                <ArrowRight className="text-orange-500" />
                            </div>
                        </Link>
                    ))}
                </div>
            )}
        </div>
    );
}
