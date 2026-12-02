import { useState } from 'react';
import { Ruler } from 'lucide-react';

// Size EU (kiểu Paris point): (chiều dài chân cm + 1.5cm khoảng trống) x 1.5
const suggestSize = (cm, wide) => Math.round((cm + 1.5) * 1.5) + (wide ? 1 : 0);

const readSaved = () => {
    try {
        return localStorage.getItem('footLength') || '';
    } catch {
        return '';
    }
};

export default function SizeAdvisor({ availableSizes, onPick }) {
    const [open, setOpen] = useState(false);
    const [length, setLength] = useState(readSaved);
    const [wide, setWide] = useState(false);

    const cm = parseFloat(String(length).replace(',', '.'));
    const valid = cm >= 20 && cm <= 32;
    const size = valid ? suggestSize(cm, wide) : null;
    const match = availableSizes.find((s) => String(s) === String(size));

    const handleChange = (e) => {
        setLength(e.target.value);
        localStorage.setItem('footLength', e.target.value);
    };

    return (
        <div className="mb-4">
            <button type="button" onClick={() => setOpen(!open)} className="text-sm font-semibold text-blue-700 underline flex items-center gap-1.5">
                <Ruler size={16} /> Không biết chọn size? Để chúng tôi tư vấn
            </button>
            {open && (
                <div className="mt-3 p-4 bg-white border border-slate-200 rounded-2xl space-y-3 text-sm">
                    <label className="block font-semibold">
                        Chiều dài bàn chân (cm)
                        <input type="text" inputMode="decimal" value={length} onChange={handleChange} placeholder="Ví dụ: 25.5" className="mt-1 w-full border border-slate-300 rounded-xl px-3 py-2 font-normal" />
                    </label>
                    <label className="flex items-center gap-2">
                        <input type="checkbox" checked={wide} onChange={(e) => setWide(e.target.checked)} /> Bàn chân bè ngang
                    </label>
                    {length && !valid && <p className="text-orange-600">Nhập số từ 20 đến 32 cm.</p>}
                    {valid && (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <p>Size gợi ý: <b className="text-lg">EU {size}</b></p>
                            {match !== undefined ? (
                                <button type="button" onClick={() => onPick(match)} className="bg-blue-800 text-white font-semibold px-4 py-2 rounded-full">
                                    Chọn size {size}
                                </button>
                            ) : (
                                <p className="text-slate-500">Màu này chưa có size {size}.</p>
                            )}
                        </div>
                    )}
                    <p className="text-xs text-slate-500">Đo từ gót đến đầu ngón dài nhất. Kết quả chỉ mang tính tham khảo, mỗi hãng có thể lệch nửa size.</p>
                </div>
            )}
        </div>
    );
}
