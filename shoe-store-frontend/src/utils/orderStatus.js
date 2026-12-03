export const STATUS = {
    pending: { label: 'Chờ xử lý', color: 'bg-amber-100 text-amber-700 border-amber-200', bar: '#f59e0b' },
    paid: { label: 'Đã thanh toán', color: 'bg-teal-100 text-teal-700 border-teal-200', bar: '#14b8a6' },
    confirmed: { label: 'Đã xác nhận', color: 'bg-blue-100 text-blue-700 border-blue-200', bar: '#3b82f6' },
    shipped: { label: 'Đang giao', color: 'bg-purple-100 text-purple-700 border-purple-200', bar: '#8b5cf6' },
    delivered: { label: 'Đã giao', color: 'bg-green-100 text-green-700 border-green-200', bar: '#22c55e' },
    cancelled: { label: 'Đã huỷ', color: 'bg-red-100 text-red-700 border-red-200', bar: '#ef4444' }
};
export const statusOf = (s) => STATUS[s] || { label: s, color: 'bg-gray-100 text-gray-600 border-gray-200', bar: '#9ca3af' };

