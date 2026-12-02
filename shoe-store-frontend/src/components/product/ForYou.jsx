import { useEffect, useState } from 'react';
import axios from 'axios';
import { Sparkles } from 'lucide-react';
import { API_URL } from '../../config/api';
import Reveal from '../common/Reveal';
import ProductCard from './ProductCard';

export default function ForYou() {
    const [items, setItems] = useState([]);

    useEffect(() => {
        axios.get(`${API_URL}/behavior/for-you`)
            .then((res) => setItems(res.data.data))
            .catch((error) => console.warn('Không lấy được gợi ý:', error.message));
    }, []);

    if (items.length === 0) return null;

    return (
        <section className="max-w-7xl mx-auto px-4 pt-20">
            <h2 className="text-3xl md:text-4xl font-bold flex items-center gap-3 mb-8 border-b border-slate-300 pb-4">
                <Sparkles className="text-orange-500" /> Dành riêng cho bạn
            </h2>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {items.map((item, i) => (
                    <Reveal key={item.id} delay={i * 80}>
                        <ProductCard product={item} note={item.reason} />
                    </Reveal>
                ))}
            </div>
        </section>
    );
}
