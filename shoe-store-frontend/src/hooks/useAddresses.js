import { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import { API_URL } from '../config/api';

// Danh sách địa chỉ của khách: null khi đang tải, [] khi chưa có hoặc lỗi
export function useAddresses() {
    const [items, setItems] = useState(null);
    const reload = useCallback(
        () => axios.get(`${API_URL}/addresses`, { headers: { Authorization: `Bearer ${localStorage.getItem('token')}` } })
            .then((res) => setItems(res.data.data))
            .catch(() => setItems([])),
        []
    );
    useEffect(() => { reload(); }, [reload]);
    return [items, reload];
}
