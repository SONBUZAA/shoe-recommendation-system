package com.liutiudiu.shop.service;

import com.liutiudiu.shop.db.Db;
import org.springframework.stereotype.Service;

import java.util.*;
import java.util.stream.Collectors;

/** Theo dõi hành vi xem/thêm giỏ/mua và gợi ý sản phẩm */
@Service
public class BehaviorService {
    private static final Map<String, Integer> WEIGHT = Map.of("view", 1, "add_to_cart", 3, "purchase", 5);
    private static final int LIMIT = 4;

    private final Db db;
    private final Promotions promos;

    public BehaviorService(Db db, Promotions promos) {
        this.db = db;
        this.promos = promos;
    }

    public void track(Integer userId, int variantId, String action) {
        db.insert("INSERT INTO user_behavior (user_id, variant_id, action) VALUES (:u, :v, :a)", "u", userId, "v", variantId, "a", action);
    }

    /** "Người đã xem sản phẩm này cũng xem..." */
    public List<Map<String, Object>> recommendations(int variantId) {
        List<Integer> users = db.rows("SELECT DISTINCT user_id FROM user_behavior WHERE variant_id = :v AND user_id IS NOT NULL", "v", variantId)
                .stream().map(r -> (Integer) r.get("user_id")).toList();
        if (users.isEmpty()) return List.of();

        Promotions.Campaign campaign = promos.active();
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map<String, Object> row : db.rows(
                "SELECT b.variant_id, COUNT(b.id) AS score FROM user_behavior b WHERE b.user_id IN (" + Db.inList(users)
                        + ") AND b.variant_id <> :v GROUP BY b.variant_id ORDER BY COUNT(b.id) DESC, b.variant_id ASC LIMIT " + LIMIT, "v", variantId)) {
            Map<String, Object> v = db.row("SELECT v.*, p.name AS pname, p.image AS pimage, p.slug AS pslug, p.brand AS pbrand "
                    + "FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = :id", "id", row.get("variant_id"));
            if (v == null) continue;
            Map<String, Object> variant = new LinkedHashMap<>(v);
            variant.keySet().removeAll(List.of("pname", "pimage", "pslug", "pbrand"));
            variant.putAll(promos.priceFor((String) v.get("pslug"), (String) v.get("pbrand"), (Number) v.get("price"), campaign));
            Map<String, Object> product = new LinkedHashMap<>();
            product.put("name", v.get("pname"));
            product.put("image", v.get("pimage"));
            product.put("slug", v.get("pslug"));
            product.put("brand", v.get("pbrand"));
            variant.put("product", product);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("variant_id", row.get("variant_id"));
            item.put("score", row.get("score"));
            item.put("variant", variant);
            out.add(item);
        }
        return out;
    }

    // ================= DÀNH RIÊNG CHO BẠN =================
    private record Behavior(Integer userId, int variantId, String action) {}

    private Map<Integer, Integer> scoreByProduct(List<Behavior> rows, Map<Integer, Integer> productOf) {
        Map<Integer, Integer> scores = new LinkedHashMap<>();
        for (Behavior row : rows) {
            Integer productId = productOf.get(row.variantId());
            if (productId != null) scores.merge(productId, WEIGHT.getOrDefault(row.action(), 0), Integer::sum);
        }
        return scores;
    }

    private List<Integer> topIds(Map<Integer, Integer> scores, Set<Integer> exclude) {
        return scores.entrySet().stream().filter(e -> !exclude.contains(e.getKey()))
                .sorted((a, b) -> b.getValue() - a.getValue()).map(Map.Entry::getKey).toList();
    }

    public List<Map<String, Object>> forYou(Integer userId) {
        Map<Integer, Integer> productOf = new HashMap<>();
        db.rows("SELECT id, product_id FROM product_variants").forEach(v -> productOf.put((Integer) v.get("id"), (Integer) v.get("product_id")));
        List<Behavior> behaviors = db.rows("SELECT user_id, variant_id, action FROM user_behavior ORDER BY id").stream()
                .map(r -> new Behavior((Integer) r.get("user_id"), (Integer) r.get("variant_id"), (String) r.get("action"))).toList();

        Set<Integer> seen = behaviors.stream().filter(b -> userId != null && userId.equals(b.userId()))
                .map(b -> productOf.get(b.variantId())).filter(Objects::nonNull).collect(Collectors.toSet());

        // Người có cùng sở thích: đã tương tác với ít nhất một sản phẩm bạn quan tâm
        Set<Integer> similar = behaviors.stream()
                .filter(b -> b.userId() != null && !b.userId().equals(userId) && seen.contains(productOf.get(b.variantId())))
                .map(Behavior::userId).collect(Collectors.toSet());

        LinkedHashMap<Integer, String> picked = new LinkedHashMap<>();
        topIds(scoreByProduct(behaviors.stream().filter(b -> similar.contains(b.userId())).toList(), productOf), seen)
                .stream().limit(LIMIT).forEach(id -> picked.put(id, "Người cùng gu cũng thích"));

        addMore(picked, topIds(scoreByProduct(behaviors, productOf), seen), "Đang được quan tâm");
        List<Integer> newest = db.rows("SELECT id FROM products ORDER BY created_at DESC, id DESC LIMIT " + (LIMIT * 8)).stream()
                .map(r -> (Integer) r.get("id")).filter(id -> !seen.contains(id)).limit(LIMIT * 2L).toList();
        addMore(picked, newest, "Mới về");

        List<Map<String, Object>> out = new ArrayList<>();
        for (var entry : picked.entrySet()) {
            Map<String, Object> product = db.row("SELECT id, name, slug, brand, image FROM products WHERE id = :id", "id", entry.getKey());
            if (product == null) continue;
            List<Number> prices = db.rows("SELECT price FROM product_variants WHERE product_id = :p", "p", entry.getKey())
                    .stream().map(r -> (Number) r.get("price")).toList();
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", product.get("id"));
            item.put("name", product.get("name"));
            item.put("slug", product.get("slug"));
            item.put("image", product.get("image"));
            item.putAll(promos.priceRange((String) product.get("slug"), (String) product.get("brand"), prices));
            item.put("reason", entry.getValue());
            out.add(item);
        }
        return out;
    }

    private static void addMore(LinkedHashMap<Integer, String> picked, List<Integer> ids, String reason) {
        for (Integer id : ids) {
            if (picked.size() >= LIMIT) return;
            picked.putIfAbsent(id, reason);
        }
    }
}
