package com.liutiudiu.shop.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.liutiudiu.shop.config.Uploads;
import com.liutiudiu.shop.db.Db;
import com.liutiudiu.shop.web.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;

/** Đánh giá sản phẩm kiểu Shopee: sao, nhận xét, thẻ, ảnh, ẩn tên */
@Service
public class ReviewService {
    public static final List<String> TAGS = List.of("Chất lượng tốt", "Đúng mô tả", "Đi êm chân", "Đóng gói đẹp", "Giao hàng nhanh", "Đáng tiền", "Đúng size", "Màu đẹp");
    private static final List<String> DETAIL_KEYS = List.of("match", "material", "fit");
    private static final String HAS_COMMENT = "comment IS NOT NULL AND CHAR_LENGTH(comment) > 0";
    private static final String HAS_PHOTO = "images IS NOT NULL AND images NOT IN ('[]', '')";

    private final Db db;
    private final Uploads uploads;
    private final ObjectMapper mapper;

    public ReviewService(Db db, Uploads uploads, ObjectMapper mapper) {
        this.db = db;
        this.uploads = uploads;
        this.mapper = mapper;
    }

    private static String capitalize(String s) {
        return s == null || s.isEmpty() ? s : Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private static String variantLabel(Object color, Object size) {
        List<String> parts = new ArrayList<>();
        if (color != null) parts.add(Colors.name(String.valueOf(color)));
        if (size != null) parts.add("size " + size);
        return capitalize(String.join(", ", parts));
    }

    private static String maskName(String name) {
        String s = (name == null || name.isBlank() ? "Khách hàng" : name).replaceAll("\\s+", "");
        return s.length() <= 2 ? s.charAt(0) + "*" : s.charAt(0) + "*****" + s.charAt(s.length() - 1);
    }

    private <T> T json(Object value, TypeReference<T> type, T fallback) {
        try {
            return value == null ? fallback : mapper.readValue(String.valueOf(value), type);
        } catch (Exception e) {
            return fallback;
        }
    }

    private Map<String, Object> toPublic(Map<String, Object> r) {
        String name = (String.valueOf(r.get("first_name")) + " " + r.get("last_name")).trim();
        boolean anonymous = Boolean.TRUE.equals(r.get("anonymous"));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", r.get("id"));
        out.put("rating", r.get("rating"));
        out.put("comment", r.get("comment"));
        out.put("details", json(r.get("details"), new TypeReference<Map<String, Object>>() {}, Map.of()));
        out.put("tags", json(r.get("tags"), new TypeReference<List<String>>() {}, List.of()));
        out.put("images", json(r.get("images"), new TypeReference<List<String>>() {}, List.of()));
        out.put("variant", r.get("variant_label"));
        out.put("createdAt", r.get("createdAt"));
        out.put("author", anonymous ? maskName(name) : name);
        out.put("avatar", anonymous ? null : r.get("image"));
        return out;
    }

    /** Đánh giá của một sản phẩm kèm thống kê */
    public Map<String, Object> productReviews(int productId, String star, String filter, String pageRaw, String sizeRaw) {
        Map<Integer, Long> byStar = new LinkedHashMap<>();
        for (int s = 1; s <= 5; s++) byStar.put(s, 0L);
        for (Map<String, Object> row : db.rows("SELECT rating, COUNT(id) AS n FROM reviews WHERE product_id = :p GROUP BY rating", "p", productId)) {
            byStar.put(((Number) row.get("rating")).intValue(), ((Number) row.get("n")).longValue());
        }
        long total = byStar.values().stream().mapToLong(Long::longValue).sum();
        double average = total == 0 ? 0 : byStar.entrySet().stream().mapToDouble(e -> e.getKey() * (double) e.getValue()).sum() / total;

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("average", Math.round(average * 10) / 10.0);
        summary.put("total", total);
        summary.put("byStar", byStar);
        summary.put("withComment", db.count("SELECT COUNT(*) FROM reviews WHERE product_id = :p AND " + HAS_COMMENT, "p", productId));
        summary.put("withPhotos", db.count("SELECT COUNT(*) FROM reviews WHERE product_id = :p AND " + HAS_PHOTO, "p", productId));

        StringBuilder where = new StringBuilder(" WHERE r.product_id = :p");
        int starNumber = com.liutiudiu.shop.web.Api.toInt(star, 0);
        if (starNumber >= 1 && starNumber <= 5) where.append(" AND r.rating = ").append(starNumber);
        if ("comment".equals(filter)) where.append(" AND r.comment IS NOT NULL AND CHAR_LENGTH(r.comment) > 0");
        if ("photo".equals(filter)) where.append(" AND r.images IS NOT NULL AND r.images NOT IN ('[]', '')");

        int size = Math.min(com.liutiudiu.shop.web.Api.toInt(sizeRaw, 6), 20);
        if (size <= 0) size = 6;
        int page = Math.max(com.liutiudiu.shop.web.Api.toInt(pageRaw, 1), 1);
        long count = db.count("SELECT COUNT(*) FROM reviews r" + where, "p", productId);
        List<Map<String, Object>> rows = db.rows("SELECT r.*, u.first_name, u.last_name, u.image FROM reviews r JOIN users u ON u.id = r.user_id" + where
                + " ORDER BY r.created_at DESC, r.id DESC LIMIT :lim OFFSET :off", "p", productId, "lim", size, "off", (page - 1) * size);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("summary", summary);
        out.put("items", rows.stream().map(this::toPublic).toList());
        out.put("page", page);
        out.put("totalPages", Math.max((long) Math.ceil(count / (double) size), 1));
        return out;
    }

    /** Đơn đã giao của khách kèm trạng thái đánh giá từng sản phẩm */
    public Map<String, Object> orderForReview(int userId, int orderId) {
        Map<String, Object> order = db.row("SELECT id, status, delivered_at FROM orders WHERE id = :id AND user_id = :u", "id", orderId, "u", userId);
        if (order == null) throw ApiException.notFound("Không tìm thấy đơn hàng");
        if (!"delivered".equals(order.get("status"))) throw new ApiException("Chỉ đánh giá được đơn đã giao");

        List<Map<String, Object>> items = new ArrayList<>();
        for (Map<String, Object> r : db.rows(
                "SELECT i.id AS item_id, i.quantity, v.size, v.color, p.id AS p_id, p.name, p.slug, p.image, rv.id AS rv_id, rv.rating, rv.comment, rv.details, rv.tags, rv.images, rv.anonymous "
                        + "FROM order_items i LEFT JOIN product_variants v ON v.id = i.variant_id LEFT JOIN products p ON p.id = v.product_id "
                        + "LEFT JOIN reviews rv ON rv.order_item_id = i.id WHERE i.order_id = :o ORDER BY i.id", "o", orderId)) {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("orderItemId", r.get("item_id"));
            Map<String, Object> product = new LinkedHashMap<>();
            product.put("id", r.get("p_id"));
            product.put("name", r.get("name"));
            product.put("slug", r.get("slug"));
            product.put("image", r.get("image"));
            item.put("product", product);
            item.put("variant", variantLabel(r.get("color"), r.get("size")));
            item.put("quantity", r.get("quantity"));
            if (r.get("rv_id") == null) {
                item.put("review", null);
            } else {
                Map<String, Object> review = new LinkedHashMap<>();
                review.put("rating", r.get("rating"));
                review.put("comment", r.get("comment"));
                review.put("details", json(r.get("details"), new TypeReference<Map<String, Object>>() {}, Map.of()));
                review.put("tags", json(r.get("tags"), new TypeReference<List<String>>() {}, List.of()));
                review.put("images", json(r.get("images"), new TypeReference<List<String>>() {}, List.of()));
                review.put("anonymous", r.get("anonymous"));
                item.put("review", review);
            }
            items.add(item);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", order.get("id"));
        out.put("deliveredAt", order.get("delivered_at"));
        out.put("tags", TAGS);
        out.put("items", items);
        return out;
    }

    public Map<String, Object> create(int userId, Map<String, String> body, List<MultipartFile> files) {
        List<MultipartFile> real = files == null ? List.of() : files.stream().filter(f -> !f.isEmpty()).toList();
        List<String> saved = new ArrayList<>();
        try {
            int rating = com.liutiudiu.shop.web.Api.toInt(body.get("rating"), 0);
            if (rating < 1 || rating > 5) throw new ApiException("Vui lòng chọn số sao từ 1 đến 5");

            Map<String, Object> item = db.row(
                    "SELECT i.id, o.user_id, o.status, v.product_id, v.size, v.color FROM order_items i JOIN orders o ON o.id = i.order_id "
                            + "JOIN product_variants v ON v.id = i.variant_id WHERE i.id = :id", "id", com.liutiudiu.shop.web.Api.toInt(body.get("order_item_id"), 0));
            if (item == null || !Integer.valueOf(userId).equals(item.get("user_id"))) throw ApiException.notFound("Không tìm thấy sản phẩm trong đơn của bạn");
            if (!"delivered".equals(item.get("status"))) throw new ApiException("Bạn cần xác nhận đã nhận hàng trước khi đánh giá");
            if (db.count("SELECT COUNT(*) FROM reviews WHERE order_item_id = :i", "i", item.get("id")) > 0) throw new ApiException("Bạn đã đánh giá sản phẩm này rồi");
            if (real.size() > 5) throw new ApiException("Tối đa 5 ảnh");

            Map<String, Object> rawDetails = json(body.get("details"), new TypeReference<Map<String, Object>>() {}, Map.of());
            Map<String, String> details = new LinkedHashMap<>();
            for (String key : DETAIL_KEYS) {
                String value = String.valueOf(rawDetails.getOrDefault(key, "")).trim();
                if (!value.isEmpty() && !value.equals("null")) details.put(key, value.length() > 100 ? value.substring(0, 100) : value);
            }
            List<String> tags = json(body.get("tags"), new TypeReference<List<String>>() {}, List.<String>of()).stream().distinct().filter(TAGS::contains).toList();
            String comment = Objects.toString(body.get("comment"), "").trim();
            if (comment.length() > 1000) comment = comment.substring(0, 1000);

            for (MultipartFile file : real) saved.add(uploads.save(file));
            int id = db.insert("INSERT INTO reviews (user_id, product_id, order_item_id, rating, comment, details, tags, images, variant_label, anonymous) "
                            + "VALUES (:u, :p, :i, :r, :c, :d, :t, :im, :vl, :a)",
                    "u", userId, "p", item.get("product_id"), "i", item.get("id"), "r", rating, "c", comment,
                    "d", mapper.writeValueAsString(details), "t", mapper.writeValueAsString(tags), "im", mapper.writeValueAsString(saved),
                    "vl", variantLabel(item.get("color"), item.get("size")), "a", "true".equals(body.get("anonymous")));
            return db.row("SELECT * FROM reviews WHERE id = :id", "id", id) == null ? Map.of() : created(id, tags, saved);
        } catch (ApiException e) {
            saved.forEach(uploads::delete); // không giữ ảnh của đánh giá bị từ chối
            throw e;
        } catch (Exception e) {
            saved.forEach(uploads::delete);
            throw new ApiException(500, "Không lưu được đánh giá");
        }
    }

    private Map<String, Object> created(int id, List<String> tags, List<String> images) {
        Map<String, Object> out = db.row("SELECT id, rating, comment, anonymous FROM reviews WHERE id = :id", "id", id);
        out.put("tags", tags);
        out.put("images", images);
        return out;
    }

    /** Đơn đã giao gần nhất có sản phẩm này mà khách chưa đánh giá (hiện nút "Đánh giá sản phẩm") */
    public Map<String, Object> pendingForProduct(int userId, int productId) {
        Map<String, Object> row = db.row(
                "SELECT o.id AS order_id FROM order_items i JOIN orders o ON o.id = i.order_id JOIN product_variants v ON v.id = i.variant_id "
                        + "WHERE o.user_id = :u AND o.status = 'delivered' AND v.product_id = :p "
                        + "AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.order_item_id = i.id) ORDER BY i.id DESC LIMIT 1", "u", userId, "p", productId);
        return row == null ? null : Map.of("orderId", row.get("order_id"));
    }
}
