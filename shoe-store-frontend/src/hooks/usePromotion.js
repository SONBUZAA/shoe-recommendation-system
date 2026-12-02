import { useEffect, useState } from 'react';
import axios from 'axios';
import { API_URL } from '../config/api';


export function usePromotion() {
    const [promotion, setPromotion] = useState(null);

    useEffect(() => {
        axios.get(`${API_URL}/promotions`)
            .then((res) => setPromotion(res.data.data))
            .catch((error) => console.warn('Không tải được khuyến mãi:', error.message));
    }, []);

    return promotion;
}
