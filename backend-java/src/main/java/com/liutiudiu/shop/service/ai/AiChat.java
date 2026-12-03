package com.liutiudiu.shop.service.ai;

import com.liutiudiu.shop.service.Promotions;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.function.Consumer;
import java.util.stream.Collectors;

/** Chat tư vấn giày. Giá, size, chính sách lấy từ code; model chỉ lo câu tư vấn tự do. */
@Service
public class AiChat {
    /** Phần chuẩn bị cho một lượt trả lời: thẻ sản phẩm, câu dự phòng và cách sinh chữ */
    public interface Prepared {
        List<Map<String, Object>> products();
        String fallback();
        /** Sinh chữ, gọi onText cho từng đoạn. Ném Ollama.Unavailable nếu model chưa chạy. */
        void stream(Consumer<String> onText) throws IOException;
    }

    private static final DateTimeFormatter DATE = DateTimeFormatter.ofPattern("dd/MM/yyyy").withZone(ZoneId.of("Asia/Ho_Chi_Minh"));

    private final Ollama ollama;
    private final AiSearch search;
    private final Promotions promos;

    public AiChat(Ollama ollama, AiSearch search, Promotions promos) {
        this.ollama = ollama;
        this.search = search;
        this.promos = promos;
    }

    private static String money(double thousands) {
        return String.format("%,d", Math.round(thousands * 1000)).replace(',', '.') + "đ";
    }

    private static String num(Object value) {
        double d = ((Number) value).doubleValue();
        return String.valueOf(d);
    }

    private static double d(Object value) {
        return ((Number) value).doubleValue();
    }

    /** Gộp điều kiện từ các câu của khách, câu mới ghi đè câu cũ. Nhắc tới hãng hoặc giảm giá nghĩa là đổi chủ đề. */
    public static Map<String, Object> conversationFilters(List<Map<String, String>> messages) {
        Map<String, Object> filters = new LinkedHashMap<>();
        for (Map<String, String> message : messages) {
            if (!"user".equals(message.get("role"))) continue;
            Map<String, Object> next = Filters.parse(message.get("content"));
            if (next.containsKey("brands") || next.containsKey("onSale")) filters.clear();
            if (next.containsKey("minPrice") || next.containsKey("maxPrice")) {
                filters.remove("minPrice");
                filters.remove("maxPrice");
            }
            filters.putAll(next);
        }
        return filters;
    }

    private static Prepared fixed(String text, List<Map<String, Object>> products) {
        return new Prepared() {
            public List<Map<String, Object>> products() { return products; }
            public String fallback() { return text; }
            public void stream(Consumer<String> onText) { onText.accept(text); }
        };
    }

    public Prepared prepare(List<Map<String, String>> messages) {
        String lastQuestion = messages.get(messages.size() - 1).get("content");
        String policy = Guardrails.policyAnswer(lastQuestion);
        if (policy != null) return fixed(policy, List.of());

        var catalog = search.loadCatalog();
        Map<String, Object> filters = conversationFilters(messages);
        List<Map<String, Object>> matches = AiSearch.applyFilters(catalog, filters);
        // Danh sách đưa cho model trùng với các thẻ hiển thị, để lời nói và thẻ khớp nhau
        List<Map<String, Object>> products = matches.stream().limit(4).toList();
        Promotions.Campaign campaign = promos.active();

        String list = products.stream().map(p -> {
            String sale = d(p.get("discountPercent")) > 0 ? " (đang giảm " + (int) d(p.get("discountPercent")) + "%, giá gốc " + money(d(p.get("originalMinPrice"))) + ")" : "";
            return "- " + p.get("name") + " | " + p.get("brand") + " | giá " + money(d(p.get("minPrice"))) + sale
                    + " | màu " + String.join(", ", (List<String>) p.get("colors")) + " | size " + String.join(", ", (List<String>) p.get("sizes"));
        }).collect(Collectors.joining("\n"));

        List<String> system = new ArrayList<>();
        system.add("Bạn là nhân viên tư vấn của một cửa hàng giày. Trả lời bằng tiếng Việt, thân thiện, tối đa 4 câu.");
        system.add("Chỉ giới thiệu mẫu có trong DANH SÁCH dưới đây, giữ nguyên tên và giá. Không bịa mẫu, giá, khuyến mãi, chính sách đổi trả hay thời gian giao hàng.");
        system.add("Nếu khách hỏi điều không có trong dữ liệu, nói là bạn không có thông tin đó.");
        system.add("Nếu chưa rõ nhu cầu, hỏi thêm một câu (ngân sách, màu, size).");
        system.add(campaign != null
                ? "Chương trình đang chạy: " + campaign.name() + ", đến hết ngày " + DATE.format(campaign.end()) + "."
                : "Hiện không có chương trình khuyến mãi.");
        if (filters.get("size") != null) system.add("Size đang lọc: EU " + filters.get("size") + ".");
        system.add(!products.isEmpty()
                ? "Có " + matches.size() + " mẫu phù hợp, dưới đây là " + products.size() + " mẫu đang hiển thị cho khách. Chỉ nhắc tên mẫu, màu, giá có trong danh sách này.\nDANH SÁCH:\n" + list
                : "DANH SÁCH: trống. Hãy nói thật là không có mẫu phù hợp và gợi ý khách nới điều kiện.");

        // Câu trả lời soạn sẵn khi model chưa chạy, để khách vẫn xem được kết quả lọc
        String fallback = "Trợ lý AI đang tạm nghỉ. Bạn cho mình biết hãng, màu, size hoặc ngân sách để mình lọc giày nhé.";
        if (!filters.isEmpty()) {
            var cheapest = AiSearch.applyFilters(catalog, Map.of()).stream().findFirst().orElse(null);
            fallback = !matches.isEmpty()
                    ? "Trợ lý AI đang tạm nghỉ, nhưng mình lọc được " + matches.size() + " mẫu phù hợp. Bạn xem các mẫu bên dưới nhé."
                    : "Hiện không có mẫu nào khớp yêu cầu." + (cheapest != null ? " Mẫu rẻ nhất đang là " + cheapest.get("name") + ", giá " + money(d(cheapest.get("minPrice"))) + "." : "");
        }

        // Khách đang tìm theo điều kiện cụ thể: câu trả lời ghép từ dữ liệu thật. Model nhỏ hay tóm tắt sai
        // danh sách có số liệu (nói "không có giảm giá" ngay cạnh thẻ đang giảm), nên không dùng ở đây.
        if (!matches.isEmpty() && !Filters.parse(lastQuestion).isEmpty()) {
            String more = matches.size() > products.size() ? ", đây là " + products.size() + " mẫu giá thấp nhất" : "";
            String described = products.stream().map(p -> p.get("name") + " (" + money(d(p.get("minPrice")))
                    + (d(p.get("discountPercent")) > 0 ? ", giảm " + (int) d(p.get("discountPercent")) + "% từ " + money(d(p.get("originalMinPrice"))) : "") + ")")
                    .collect(Collectors.joining("; "));
            return fixed("Mình tìm được " + matches.size() + " mẫu phù hợp" + more + ": " + described + ". Bạn muốn lọc thêm theo màu, size hay ngân sách không?", products);
        }

        // Không có mẫu khớp thì nói thẳng, tránh để model tự nghĩ ra mẫu
        if (!filters.isEmpty() && matches.isEmpty()) return fixed(fallback + " Bạn thử nới ngân sách, màu hoặc size nhé.", List.of());

        String finalFallback = fallback;
        String systemText = String.join("\n", system);
        // Chưa có điều kiện nào thì không hiện thẻ sản phẩm
        List<Map<String, Object>> shown = filters.isEmpty() ? List.of() : products;
        return new Prepared() {
            public List<Map<String, Object>> products() { return shown; }
            public String fallback() { return finalFallback; }
            public void stream(Consumer<String> onText) throws IOException {
                List<Map<String, String>> all = new ArrayList<>();
                all.add(Map.of("role", "system", "content", systemText));
                all.addAll(messages);
                ollama.chatStream(all, Ollama.Options.of(0.3, 300, 180000), onText);
            }
        };
    }
}
