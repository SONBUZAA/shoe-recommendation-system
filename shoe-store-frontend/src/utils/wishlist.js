import { useEffect, useState } from 'react';

const EVENT = 'wishlist-change';

// Lưu theo từng tài khoản trên trình duyệt này
const storageKey = () => {
    try {
        return `wishlist:${JSON.parse(localStorage.getItem('user'))?.id || 'guest'}`;
    } catch {
        return 'wishlist:guest';
    }
};

const read = () => {
    try {
        return JSON.parse(localStorage.getItem(storageKey())) || [];
    } catch {
        return [];
    }
};

export function useWishlist() {
    const [items, setItems] = useState(read);

    useEffect(() => {
        const sync = () => setItems(read());
        window.addEventListener(EVENT, sync);
        window.addEventListener('storage', sync);
        return () => {
            window.removeEventListener(EVENT, sync);
            window.removeEventListener('storage', sync);
        };
    }, []);

    const has = (id) => items.some((item) => item.id === id);

    const toggle = ({ id, name, slug, image, minPrice }) => {
        const current = read();
        const next = current.some((item) => item.id === id)
            ? current.filter((item) => item.id !== id)
            : [...current, { id, name, slug, image, minPrice }];
        localStorage.setItem(storageKey(), JSON.stringify(next));
        window.dispatchEvent(new Event(EVENT));
    };

    return { items, has, toggle };
}
