// Gọi model chạy trên máy qua Ollama (https://ollama.com)
const baseUrl = () => process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const model = () => process.env.OLLAMA_MODEL || 'qwen2.5:3b';

class AIUnavailableError extends Error {
    constructor(cause) {
        super('AI chưa sẵn sàng. Hãy kiểm tra Ollama đang chạy và đã tải model.');
        this.status = 503;
        this.cause = cause;
    }
}

async function request(messages, { stream = false, format, temperature = 0.3, maxTokens = 400, timeout = 120000, signal } = {}) {
    let res;
    try {
        res = await fetch(`${baseUrl()}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model: model(),
                messages,
                stream,
                format,
                keep_alive: '10m',
                options: { temperature, num_predict: maxTokens, num_ctx: 4096 }
            }),
            signal: AbortSignal.any([AbortSignal.timeout(timeout), ...(signal ? [signal] : [])])
        });
    } catch (error) {
        throw new AIUnavailableError(error);
    }
    if (!res.ok) throw new AIUnavailableError(new Error(`Ollama ${res.status}: ${await res.text()}`));
    return res;
}

async function chat(messages, options) {
    const res = await request(messages, options);
    const data = await res.json();
    return data.message.content.trim();
}

// Trả về từng đoạn chữ ngay khi model sinh ra
async function* chatStream(messages, options) {
    const res = await request(messages, { ...options, stream: true });
    const decoder = new TextDecoder();
    let buffer = '';
    for await (const chunk of res.body) {
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const line of lines) {
            if (!line.trim()) continue;
            const data = JSON.parse(line);
            if (data.error) throw new AIUnavailableError(new Error(data.error));
            if (data.message?.content) yield data.message.content;
        }
    }
}

module.exports = { chat, chatStream, AIUnavailableError };
