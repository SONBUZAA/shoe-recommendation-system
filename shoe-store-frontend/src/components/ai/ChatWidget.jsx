import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Send, X } from 'lucide-react';
import { imageUrl } from '../../utils/imageUrl';
import PriceTag from '../product/PriceTag';
import { API_URL } from '../../config/api';

const GREETING = 'Chào bạn! Bạn đang tìm giày thế nào? Hãy cho mình biết màu, size hoặc ngân sách nhé.';

export default function ChatWidget() {
    const [open, setOpen] = useState(false);
    const [input, setInput] = useState('');
    const [messages, setMessages] = useState([]);
    const [busy, setBusy] = useState(false);
    const bottom = useRef(null);

    useEffect(() => {
        bottom.current?.scrollIntoView({ block: 'end' });
    }, [messages, open]);

    const updateLast = (change) =>
        setMessages((list) => [...list.slice(0, -1), change(list[list.length - 1])]);

    const send = async (e) => {
        e.preventDefault();
        const text = input.trim();
        if (!text || busy) return;

        const history = [...messages.filter((m) => m.content && !m.error), { role: 'user', content: text }];
        setMessages([...messages, { role: 'user', content: text }, { role: 'assistant', content: '' }]);
        setInput('');
        setBusy(true);
        try {
            const res = await fetch(`${API_URL}/ai/chat`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) })
            });
            if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'Không gửi được tin nhắn');

            const reader = res.body.getReader();
            const decoder = new TextDecoder();
            let buffer = '';
            let finished = false;
            for (;;) {
                const { value, done } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                const lines = buffer.split('\n');
                buffer = lines.pop();
                for (const line of lines.filter(Boolean)) {
                    const event = JSON.parse(line);
                    if (event.type === 'products') updateLast((m) => ({ ...m, products: event.products }));
                    if (event.type === 'text') updateLast((m) => ({ ...m, content: m.content + event.text }));
                    if (event.type === 'error') throw new Error(event.message);
                    if (event.type === 'done') finished = true;
                }
            }
            if (!finished) throw new Error('Câu trả lời bị ngắt giữa chừng');
        } catch (error) {
            updateLast((m) => ({ ...m, content: error.message, error: true }));
        } finally {
            setBusy(false);
        }
    };

    if (!open) {
        return (
            <button type="button" onClick={() => setOpen(true)} aria-label="Mở trợ lý tư vấn giày" className="fixed right-4 bottom-20 md:bottom-6 z-50 bg-blue-800 text-white rounded-full shadow-xl p-4 flex items-center gap-2 font-bold">
                <MessageCircle size={24} /> <span className="hidden md:inline">Tư vấn giày</span>
            </button>
        );
    }

    return (
        <div className="fixed right-2 left-2 md:left-auto md:right-6 bottom-20 md:bottom-6 z-50 md:w-96 h-[32rem] max-h-[75vh] bg-white border border-slate-200 rounded-3xl shadow-2xl flex flex-col overflow-hidden">
            <div className="bg-blue-900 text-white px-4 py-3 flex items-center justify-between">
                <div>
                    <p className="font-bold">Trợ lý tư vấn giày</p>
                    <p className="text-xs text-blue-200">AI có thể nhầm, giá đúng xem ở thẻ sản phẩm</p>
                </div>
                <button type="button" onClick={() => setOpen(false)} aria-label="Đóng"><X size={20} /></button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 space-y-3 text-sm" aria-live="polite">
                <p className="bg-slate-100 rounded-2xl p-3 mr-8">{GREETING}</p>
                {messages.map((m, i) => (
                    <div key={i} className={m.role === 'user' ? 'ml-8 flex justify-end' : 'mr-8 space-y-2'}>
                        <p className={`rounded-2xl p-3 whitespace-pre-line ${m.role === 'user' ? 'bg-blue-800 text-white' : m.error ? 'bg-red-50 text-red-700' : 'bg-slate-100'}`}>
                            {m.content || 'Đang soạn câu trả lời...'}
                        </p>
                        {m.products?.map((p) => (
                            <Link key={p.id} to={`/product/${p.slug}`} onClick={() => setOpen(false)} className="flex gap-3 border border-slate-200 rounded-2xl p-2 hover:border-blue-600">
                                <img src={imageUrl(p.image)} alt={p.name} className="w-14 h-14 object-cover rounded-xl bg-slate-100" />
                                <div className="min-w-0">
                                    <p className="font-bold truncate">{p.name}</p>
                                    <PriceTag price={p.minPrice} original={p.originalMinPrice} percent={p.discountPercent} className="text-orange-600 font-bold" />
                                </div>
                            </Link>
                        ))}
                    </div>
                ))}
                <div ref={bottom} />
            </div>

            <form onSubmit={send} className="p-3 border-t border-slate-100 flex gap-2">
                <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={600} placeholder="Ví dụ: giày đen size 42 dưới 2 triệu" aria-label="Nội dung tin nhắn" className="flex-1 min-w-0 border border-slate-300 rounded-full px-4 py-2 text-sm" />
                <button type="submit" disabled={busy || !input.trim()} aria-label="Gửi" className="bg-blue-800 text-white rounded-full p-3 disabled:bg-slate-300"><Send size={16} /></button>
            </form>
        </div>
    );
}
