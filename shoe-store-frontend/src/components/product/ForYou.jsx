import { useEffect, useState } from 'react';
import axios from 'axios';
import { API_URL } from '../../config/api';
import Reveal from '../common/Reveal';
import ProductCard from './ProductCard';
import SectionHeading from '../common/SectionHeading';

export default function ForYou() {
    const [items, setItems] = useState([]);

    useEffect(() => {
        axios.get(`${API_URL}/behavior/for-you`)
            .then((res) => setItems(res.data.data))
            .catch((error) => console.warn('Không lấy được gợi ý:', error.message));
    }, []);

    if (items.length === 0) return null;

    return (
        <section className="max-w-[1440px] mx-auto px-4 md:px-8 pt-16">
            <SectionHeading title="Dành riêng cho bạn" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-4 gap-y-10">
                {items.map((item, i) => (
                    <Reveal key={item.id} delay={i * 80}>
                        <ProductCard product={item} note={item.reason} />
                    </Reveal>
                ))}
            </div>
        </section>
    );
}
