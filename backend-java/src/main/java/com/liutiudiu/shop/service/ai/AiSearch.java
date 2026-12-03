package com.liutiudiu.shop.service.ai;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.liutiudiu.shop.db.Db;
import com.liutiudiu.shop.service.Colors;
import com.liutiudiu.shop.service.Promotions;
import com.liutiudiu.shop.web.ApiException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

/** Tìm giày bằng câu tự nhiên: luật + AI bổ sung, lọc bằng code để kết quả luôn đúng với database */
@Service
public class AiSearch {
    private static final Logger log = LoggerFactory.getLogger(AiSearch.class);

    public record Variant(double price, double originalPrice, int discountPercent, int stock, String color, String size) {}
    public record CatalogItem(int id, String name, String brand, String slug, String image, List<Variant> variants) {}

    private static final Map<String, Object> SCHEMA = Map.of(
            "type", "object",
            "properties", Map.of(
                    "brand", Map.of("type", "string", "enum", prepend("", Filters.BRANDS)),
                    "modelName", Map.of("type", "string")),
            "required", List.of("brand", "modelName"));

    private static List<String> prepend(String first, List<String> rest) {
        List<String> all = new ArrayList<>();
        all.add(first);
        all.addAll(rest);
        return all;
    }

    private final Db db;
    private final Ollama ollama;
    private final Promotions promos;
    private final ObjectMapper mapper;

    public AiSearch(Db db, Ollama ollama, Promotions promos, ObjectMapper mapper) {
        this.db = db;
        this.ollama = ollama;
        this.promos = promos;
        this.mapper = mapper;
    }

    /** Danh mục với giá đã áp khuyến mãi đang chạy */
    public List<CatalogItem> loadCatalog() {
        Promotions.Campaign campaign = promos.active();
        Map<Integer, List<Map<String, Object>>> variants = db.rows("SELECT product_id, price, stock, color, size FROM product_variants ORDER BY id")
                .stream().collect(Collectors.groupingBy(v -> (Integer) v.get("product_id"), LinkedHashMap::new, Collectors.toList()));
        List<CatalogItem> out = new ArrayList<>();
        for (Map<String, Object> p : db.rows("SELECT id, name, brand, slug, image FROM products ORDER BY id")) {
            List<Variant> vs = variants.getOrDefault((Integer) p.get("id"), List.of()).stream().map(v -> {
                Map<String, Object> price = promos.priceFor((String) p.get("slug"), (String) p.get("brand"), (Number) v.get("price"), campaign);
                return new Variant(((Number) price.get("price")).doubleValue(), ((Number) price.get("originalPrice")).doubleValue(),
                        ((Number) price.get("discountPercent")).intValue(), ((Number) v.get("stock")).intValue(),
                        Colors.name((String) v.get("color")), (String) v.get("size"));
            }).toList();
            out.add(new CatalogItem((Integer) p.get("id"), (String) p.get("name"), (String) p.get("brand"), (String) p.get("slug"), (String) p.get("image"), vs));
        }
        return out;
    }

    private static boolean colorMatches(String color, List<?> wanted) {
        return wanted.stream().anyMatch(w -> color.equals(w) || ("xanh".equals(w) && color.startsWith("xanh")));
    }

    private static String squash(String text) {
        return text.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]", "");
    }

    private static int number(Object o) {
        return o instanceof Number n ? n.intValue() : 0;
    }

    /** Lọc bằng code. Kết quả: các mẫu còn hàng, rẻ nhất trước. */
    @SuppressWarnings("unchecked")
    public static List<Map<String, Object>> applyFilters(List<CatalogItem> catalog, Map<String, Object> f) {
        List<String> brands = (List<String>) f.get("brands");
        List<String> colors = (List<String>) f.get("colors");
        String modelName = (String) f.get("modelName"), size = (String) f.get("size");
        boolean onSale = Boolean.TRUE.equals(f.get("onSale"));
        int minPrice = number(f.get("minPrice")), maxPrice = number(f.get("maxPrice"));

        List<Map<String, Object>> results = new ArrayList<>();
        for (CatalogItem product : catalog) {
            if (brands != null && !brands.isEmpty() && !brands.contains(product.brand())) continue;
            if (modelName != null && !squash(product.name()).contains(squash(modelName))) continue;
            List<Variant> variants = product.variants().stream().filter(v -> v.stock() > 0
                    && (colors == null || colors.isEmpty() || colorMatches(v.color(), colors))
                    && (size == null || v.size().equals(size))
                    && (!onSale || v.discountPercent() > 0)
                    && (minPrice == 0 || v.price() >= minPrice)
                    && (maxPrice == 0 || v.price() <= maxPrice)).toList();
            if (variants.isEmpty()) continue;
            Variant cheapest = variants.stream().reduce((a, b) -> b.price() < a.price() ? b : a).get();
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", product.id());
            item.put("name", product.name());
            item.put("brand", product.brand());
            item.put("slug", product.slug());
            item.put("image", product.image());
            item.put("minPrice", cheapest.price());
            item.put("originalMinPrice", cheapest.originalPrice());
            item.put("discountPercent", cheapest.discountPercent());
            item.put("colors", variants.stream().map(Variant::color).distinct().toList());
            item.put("sizes", variants.stream().map(Variant::size).distinct().sorted().toList());
            results.add(item);
        }
        results.sort(Comparator.comparingDouble(m -> ((Number) m.get("minPrice")).doubleValue()));
        return results;
    }

    /** AI bổ sung những gì luật không bắt được (gõ sai tên hãng, gọi tắt tên mẫu); giá, size, màu chỉ lấy từ luật */
    private Map<String, Object> aiFilters(String query) throws Exception {
        String answer = ollama.chat(List.of(
                Map.of("role", "system", "content", "Trích thông tin từ câu tìm giày của khách. Chỉ điền điều khách nói rõ, không đoán, không có thì để chuỗi rỗng. "
                        + "brand: hãng khách nhắc tới, kể cả gõ sai chính tả. modelName: tên dòng giày khách nhắc, ví dụ \"Air Force\" hoặc \"Samba\"."),
                Map.of("role", "user", "content", query)), Ollama.Options.of(0, 60, 45000).withFormat(SCHEMA));
        return mapper.readValue(answer, mapper.getTypeFactory().constructMapType(HashMap.class, String.class, Object.class));
    }

    /** Tên mẫu AI đưa ra chỉ được dùng khi khách thực sự gõ nó và có trong danh mục */
    private static String validModelName(String name, String query, List<CatalogItem> catalog) {
        String key = squash(name == null ? "" : name);
        if (key.length() < 3 || !squash(query).contains(key)) return null;
        if (Filters.BRANDS.stream().anyMatch(b -> squash(b).equals(key))) return null;
        return catalog.stream().anyMatch(p -> squash(p.name()).contains(key)) ? name : null;
    }

    public Map<String, Object> search(String query) {
        List<CatalogItem> catalog = loadCatalog();
        Map<String, Object> filters = Filters.parse(query);
        boolean usedAI = false;
        try {
            Map<String, Object> extra = aiFilters(query);
            usedAI = true;
            Object brand = extra.get("brand");
            if (!filters.containsKey("brands") && brand instanceof String b && Filters.BRANDS.contains(b)) filters.put("brands", List.of(b));
            String modelName = validModelName((String) extra.get("modelName"), query, catalog);
            if (modelName != null) filters.put("modelName", modelName);
        } catch (ApiException e) {
            log.warn("[AI search] dùng bộ lọc từ khoá: {}", e.getCause() != null ? e.getCause().getMessage() : e.getMessage());
        } catch (Exception e) {
            log.warn("[AI search] dùng bộ lọc từ khoá: {}", e.getMessage());
        }
        // Dò thẳng trong danh mục khi model không nhận ra tên dòng giày
        if (!filters.containsKey("modelName")) {
            String modelName = Guardrails.modelFromQuery(query, catalog.stream().map(CatalogItem::name).toList(), Filters.BRANDS);
            if (modelName != null) filters.put("modelName", modelName);
        }
        boolean understood = !filters.isEmpty();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("filters", filters);
        out.put("usedAI", usedAI);
        out.put("understood", understood);
        out.put("products", understood ? applyFilters(catalog, filters) : List.of());
        return out;
    }
}
