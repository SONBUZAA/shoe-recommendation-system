const searchService = require('../services/ai/search.service');
const chatService = require('../services/ai/chat.service');
const adminService = require('../services/ai/admin.service');

const fail = (res, error) => {
    console.error('[AI]', error.cause?.message || error);
    res.status(error.status || 500).json({ success: false, message: error.status ? error.message : 'Lỗi hệ thống' });
};

// Chỉ nhận vai user/assistant để khách không chèn được lệnh hệ thống
function cleanMessages(input) {
    if (!Array.isArray(input)) return null;
    const messages = input.slice(-8)
        .filter((m) => ['user', 'assistant'].includes(m?.role) && typeof m.content === 'string' && m.content.trim())
        .map((m) => ({ role: m.role, content: m.content.slice(0, 600) }));
    return messages.at(-1)?.role === 'user' ? messages : null;
}

module.exports = {
    async search(req, res) {
        const query = String(req.query.q || '').trim().slice(0, 200);
        if (!query) return res.status(400).json({ success: false, message: 'Hãy nhập nội dung cần tìm' });
        try {
            res.json({ success: true, data: await searchService.search(query) });
        } catch (error) {
            fail(res, error);
        }
    },

    // Trả về từng dòng JSON: products, rồi các đoạn chữ, cuối cùng là done hoặc error
    async chat(req, res) {
        const messages = cleanMessages(req.body?.messages);
        if (!messages) return res.status(400).json({ success: false, message: 'Tin nhắn không hợp lệ' });

        const abort = new AbortController();
        res.on('close', () => abort.abort());
        const send = (event) => res.write(`${JSON.stringify(event)}\n`);
        try {
            const { products, stream, fallback } = await chatService.prepare(messages);
            res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
            send({ type: 'products', products });
            let started = false;
            try {
                for await (const text of stream(abort.signal)) {
                    started = true;
                    send({ type: 'text', text });
                }
            } catch (error) {
                // Model chưa chạy: trả lời bằng kết quả lọc. Đứt giữa chừng thì báo lỗi.
                if (started || abort.signal.aborted || error.status !== 503) throw error;
                console.warn('[AI chat]', error.cause?.message || error.message);
                send({ type: 'text', text: fallback });
            }
            send({ type: 'done' });
            res.end();
        } catch (error) {
            if (abort.signal.aborted) return;
            if (!res.headersSent) return fail(res, error);
            console.error('[AI]', error.cause?.message || error);
            send({ type: 'error', message: error.status ? error.message : 'Lỗi hệ thống' });
            res.end();
        }
    },

    async describe(req, res) {
        const { name, brand, notes } = req.body || {};
        if (!String(name || '').trim()) return res.status(400).json({ success: false, message: 'Hãy nhập tên sản phẩm trước' });
        try {
            const description = await adminService.describeProduct({
                name: String(name).slice(0, 200),
                brand: String(brand || '').slice(0, 50),
                notes: String(notes || '').slice(0, 800)
            });
            res.json({ success: true, data: { description } });
        } catch (error) {
            fail(res, error);
        }
    },

    async salesReport(req, res) {
        const days = Math.min(Math.max(parseInt(req.query.days) || 30, 1), 365);
        try {
            res.json({ success: true, data: await adminService.salesReport(days) });
        } catch (error) {
            fail(res, error);
        }
    }
};
