package com.liutiudiu.shop.service.ai;

import com.liutiudiu.shop.db.Db;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

/** Công cụ AI cho admin: viết mô tả sản phẩm và phân tích bán hàng */
@Service
public class AiAdmin {
    private static final Logger log = LoggerFactory.getLogger(AiAdmin.class);
    private static final List<String> REVENUE_STATUSES = List.of("paid", "confirmed", "shipped", "delivered");

    private final Db db;
    private final Ollama ollama;

    public AiAdmin(Db db, Ollama ollama) {
        this.db = db;
        this.ollama = ollama;
    }

    public String describeProduct(String name, String brand, String notes) {
        String text = ollama.chat(List.of(
                Map.of("role", "system", "content", "Bạn viết mô tả giày bằng tiếng Việt cho web bán hàng. Viết một đoạn 3 đến 4 câu, không tiêu đề, không gạch đầu dòng. "
                        + "Nói về phong cách, cảm giác khi diện và cách phối đồ. Chỉ nhắc chất liệu hay công nghệ khi có trong GHI CHÚ. "
                        + "Không nói xuất xứ, giá, khuyến mãi, bảo hành. Chỉ dùng tiếng Việt, trừ tên riêng của hãng và mẫu."),
                Map.of("role", "user", "content", "Tên: " + name + "\nHãng: " + (brand == null || brand.isBlank() ? "không rõ" : brand)
                        + "\nGHI CHÚ: " + (notes == null || notes.isBlank() ? "không có" : notes))), Ollama.Options.of(0.4, 300, 120000));
        // Bỏ những câu nói điều người bán không cung cấp
        String cleaned = Guardrails.cleanDescription(text, notes);
        return cleaned.isEmpty() ? name + " là mẫu giày của " + (brand == null || brand.isBlank() ? "cửa hàng" : brand) + ", dễ phối cùng trang phục thường ngày." : cleaned;
    }

    private static final class Entry {
        final String name;
        int sold, views, addToCart;
        Entry(String name) { this.name = name; }
        Map<String, Object> toMap() {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", name);
            m.put("sold", sold);
            m.put("views", views);
            m.put("addToCart", addToCart);
            return m;
        }
    }

    /** Mọi con số được tính ở đây, AI chỉ diễn giải */
    public Map<String, Object> salesStats(int days) {
        Instant since = Instant.now().minus(days, ChronoUnit.DAYS);
        List<Map<String, Object>> variants = db.rows("SELECT v.id, v.product_id, v.stock, v.size, p.name FROM product_variants v JOIN products p ON p.id = v.product_id ORDER BY v.id");
        Map<Integer, Map<String, Object>> byId = variants.stream().collect(Collectors.toMap(v -> (Integer) v.get("id"), v -> v));

        List<Map<String, Object>> orders = db.rows("SELECT id, status, total_price FROM orders WHERE created_at >= :since", "since", since);
        List<Map<String, Object>> valid = orders.stream().filter(o -> REVENUE_STATUSES.contains(o.get("status"))).toList();

        Map<Integer, Entry> perProduct = new LinkedHashMap<>();
        java.util.function.Function<Integer, Entry> entry = variantId -> {
            Map<String, Object> variant = byId.get(variantId);
            return variant == null ? null : perProduct.computeIfAbsent((Integer) variant.get("product_id"), k -> new Entry((String) variant.get("name")));
        };
        if (!valid.isEmpty()) {
            String ids = Db.inList(valid.stream().map(o -> (Integer) o.get("id")).toList());
            for (Map<String, Object> item : db.rows("SELECT variant_id, quantity FROM order_items WHERE order_id IN (" + ids + ")")) {
                Entry e = entry.apply((Integer) item.get("variant_id"));
                if (e != null) e.sold += ((Number) item.get("quantity")).intValue();
            }
        }
        for (Map<String, Object> b : db.rows("SELECT variant_id, action FROM user_behavior WHERE created_at >= :since", "since", since)) {
            Entry e = entry.apply((Integer) b.get("variant_id"));
            if (e == null) continue;
            if ("view".equals(b.get("action"))) e.views++;
            if ("add_to_cart".equals(b.get("action"))) e.addToCart++;
        }

        java.util.function.Function<java.util.function.ToIntFunction<Entry>, List<Map<String, Object>>> top = key -> perProduct.values().stream()
                .filter(p -> key.applyAsInt(p) > 0).sorted((a, b) -> key.applyAsInt(b) - key.applyAsInt(a)).limit(5).map(Entry::toMap).toList();

        BigDecimal revenue = valid.stream().map(o -> new BigDecimal(String.valueOf(o.get("total_price")))).reduce(BigDecimal.ZERO, BigDecimal::add);
        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("days", days);
        stats.put("totalOrders", orders.size());
        stats.put("validOrders", valid.size());
        stats.put("cancelledOrders", orders.stream().filter(o -> "cancelled".equals(o.get("status"))).count());
        stats.put("revenue", revenue.doubleValue());
        stats.put("bestSellers", top.apply(e -> e.sold));
        stats.put("mostViewed", top.apply(e -> e.views));
        stats.put("lowStock", variants.stream().filter(v -> ((Number) v.get("stock")).intValue() <= 3).limit(10)
                .map(v -> Map.of("name", v.get("name"), "size", v.get("size"), "stock", v.get("stock"))).toList());
        return stats;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> salesReport(int days) {
        Map<String, Object> stats = salesStats(days);
        List<Map<String, Object>> best = (List<Map<String, Object>>) stats.get("bestSellers");
        List<Map<String, Object>> viewed = (List<Map<String, Object>>) stats.get("mostViewed");
        List<Map<String, Object>> low = (List<Map<String, Object>>) stats.get("lowStock");
        String revenue = String.format("%,d", Math.round(((Number) stats.get("revenue")).doubleValue() * 1000)).replace(',', '.');

        List<String> lines = List.of(
                "Khoảng thời gian: " + days + " ngày gần đây",
                "Tổng đơn: " + stats.get("totalOrders") + "; đơn tính doanh thu: " + stats.get("validOrders") + "; đơn huỷ: " + stats.get("cancelledOrders"),
                "Doanh thu: " + revenue + " đồng",
                "Bán chạy: " + (best.isEmpty() ? "chưa có" : best.stream().map(p -> p.get("name") + " (" + p.get("sold") + " đôi)").collect(Collectors.joining(", "))),
                "Được xem nhiều: " + (viewed.isEmpty() ? "chưa có" : viewed.stream().map(p -> p.get("name") + " (" + p.get("views") + " lượt xem, " + p.get("sold") + " đôi bán)").collect(Collectors.joining(", "))),
                "Sắp hết hàng: " + (low.isEmpty() ? "không có" : low.stream().map(v -> v.get("name") + " size " + v.get("size") + " còn " + v.get("stock")).collect(Collectors.joining(", "))));

        // Không có AI thì vẫn trả số liệu
        String summary = null;
        try {
            summary = ollama.chat(List.of(
                    Map.of("role", "system", "content", "Bạn là trợ lý phân tích bán hàng. Dựa trên SỐ LIỆU, viết tiếng Việt: 2 câu tóm tắt rồi tối đa 3 gạch đầu dòng đề xuất việc nên làm. "
                            + "Không bịa số, không tự tính thêm phần trăm, không so sánh với kỳ trước. Nếu dữ liệu quá ít để kết luận, nói rõ điều đó."),
                    Map.of("role", "user", "content", "SỐ LIỆU:\n" + String.join("\n", lines))), Ollama.Options.of(0.2, 350, 180000));
        } catch (Exception e) {
            log.warn("[AI report] {}", e.getCause() != null ? e.getCause().getMessage() : e.getMessage());
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("stats", stats);
        out.put("summary", summary);
        return out;
    }
}
