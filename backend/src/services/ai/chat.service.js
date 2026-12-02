const ollama = require('./ollama');
const { parseFilters } = require('./filters');
const { applyFilters, loadCatalog } = require('./search.service');
const { activeCampaign } = require('../promotion.service');
const { policyAnswer } = require('./guardrails');

const money = (thousands) => `${(thousands * 1000).toLocaleString('vi-VN')}đ`;

// Gộp điều kiện từ các câu của khách, câu mới ghi đè câu cũ.
// Nhắc tới hãng hoặc giảm giá nghĩa là đổi chủ đề: bỏ hết điều kiện cũ.
function conversationFilters(messages) {
    let filters = {};
    for (const message of messages.filter((m) => m.role === 'user')) {
        const next = parseFilters(message.content);
        if (next.brands || next.onSale) filters = {};
        if (next.minPrice || next.maxPrice) {
            delete filters.minPrice;
            delete filters.maxPrice;
        }
        filters = { ...filters, ...next };
    }
    return filters;
}

// Câu trả lời cố định, không cần gọi model
const fixedReply = (text, products = []) => ({
    products,
    fallback: text,
    stream: async function* () { yield text; }
});

async function prepare(messages) {
    const policy = policyAnswer(messages.at(-1).content);
    if (policy) return fixedReply(policy);

    const catalog = await loadCatalog();
    const filters = conversationFilters(messages);
    const matches = applyFilters(catalog, filters);
    // Danh sách đưa cho model trùng với các thẻ hiển thị, để lời nói và thẻ khớp nhau
    const products = matches.slice(0, 4);
    const campaign = activeCampaign();

    const list = products.map((p) => {
        const sale = p.discountPercent ? ` (đang giảm ${p.discountPercent}%, giá gốc ${money(p.originalMinPrice)})` : '';
        return `- ${p.name} | ${p.brand} | giá ${money(p.minPrice)}${sale} | màu ${p.colors.join(', ')} | size ${p.sizes.join(', ')}`;
    }).join('\n');

    const system = [
        'Bạn là nhân viên tư vấn của một cửa hàng giày. Trả lời bằng tiếng Việt, thân thiện, tối đa 4 câu.',
        'Chỉ giới thiệu mẫu có trong DANH SÁCH dưới đây, giữ nguyên tên và giá. Không bịa mẫu, giá, khuyến mãi, chính sách đổi trả hay thời gian giao hàng.',
        'Nếu khách hỏi điều không có trong dữ liệu, nói là bạn không có thông tin đó.',
        'Nếu chưa rõ nhu cầu, hỏi thêm một câu (ngân sách, màu, size).',
        campaign
            ? `Chương trình đang chạy: ${campaign.name}, đến hết ngày ${new Date(campaign.end).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}.`
            : 'Hiện không có chương trình khuyến mãi.',
        filters.size ? `Size đang lọc: EU ${filters.size}.` : '',
        products.length
            ? `Có ${matches.length} mẫu phù hợp, dưới đây là ${products.length} mẫu đang hiển thị cho khách. Chỉ nhắc tên mẫu, màu, giá có trong danh sách này.\nDANH SÁCH:\n${list}`
            : 'DANH SÁCH: trống. Hãy nói thật là không có mẫu phù hợp và gợi ý khách nới điều kiện.'
    ].filter(Boolean).join('\n');

    // Câu trả lời soạn sẵn khi model chưa chạy, để khách vẫn xem được kết quả lọc
    let fallback = 'Trợ lý AI đang tạm nghỉ. Bạn cho mình biết hãng, màu, size hoặc ngân sách để mình lọc giày nhé.';
    if (Object.keys(filters).length) {
        const cheapest = applyFilters(catalog, {})[0];
        fallback = matches.length
            ? `Trợ lý AI đang tạm nghỉ, nhưng mình lọc được ${matches.length} mẫu phù hợp. Bạn xem các mẫu bên dưới nhé.`
            : `Hiện không có mẫu nào khớp yêu cầu.${cheapest ? ` Mẫu rẻ nhất đang là ${cheapest.name}, giá ${money(cheapest.minPrice)}.` : ''}`;
    }

    // Khách đang tìm theo điều kiện cụ thể: câu trả lời ghép từ dữ liệu thật. Model nhỏ hay tóm tắt sai
    // danh sách có số liệu (nói "không có giảm giá" ngay cạnh thẻ đang giảm), nên không dùng ở đây.
    const lastQuestion = messages.at(-1).content;
    if (matches.length && Object.keys(parseFilters(lastQuestion)).length) {
        const describe = (p) => `${p.name} (${money(p.minPrice)}${p.discountPercent ? `, giảm ${p.discountPercent}% từ ${money(p.originalMinPrice)}` : ''})`;
        const more = matches.length > products.length ? `, đây là ${products.length} mẫu giá thấp nhất` : '';
        return fixedReply(`Mình tìm được ${matches.length} mẫu phù hợp${more}: ${products.map(describe).join('; ')}. Bạn muốn lọc thêm theo màu, size hay ngân sách không?`, products);
    }

    // Không có mẫu khớp thì nói thẳng, tránh để model tự nghĩ ra mẫu
    if (Object.keys(filters).length && !matches.length) return fixedReply(`${fallback} Bạn thử nới ngân sách, màu hoặc size nhé.`);

    return {
        fallback,
        // Chưa có điều kiện nào thì không hiện thẻ sản phẩm
        products: Object.keys(filters).length ? products : [],
        stream: (signal) => ollama.chatStream(
            [{ role: 'system', content: system }, ...messages],
            { temperature: 0.3, maxTokens: 300, timeout: 180000, signal }
        )
    };
}

module.exports = { prepare, conversationFilters };
