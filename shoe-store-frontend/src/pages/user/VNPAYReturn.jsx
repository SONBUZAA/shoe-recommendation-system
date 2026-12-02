import { useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { API_URL } from '../../config/api';


export default function VNPAYReturn() {
    const [searchParams] = useSearchParams();

    useEffect(() => {
        window.location.replace(`${API_URL}/orders/vnpay-return?${searchParams.toString()}`);
    }, [searchParams]);

    return (
        <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 text-slate-500">
            <Loader2 className="animate-spin" size={32} />
            <p className="font-bold">Đang xác nhận giao dịch...</p>
        </div>
    );
}
