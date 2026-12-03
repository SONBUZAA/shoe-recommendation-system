package com.liutiudiu.shop.service;

import com.liutiudiu.shop.config.VnpayConfig;
import com.liutiudiu.shop.db.Db;
import com.liutiudiu.shop.web.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;

@Service
public class OrderService {
    public static final List<String> STATUSES = List.of("pending", "paid", "confirmed", "shipped", "delivered", "cancelled");
    private static final DateTimeFormatter VNP_DATE = DateTimeFormatter.ofPattern("yyyyMMddHHmmss").withZone(ZoneId.of("Asia/Ho_Chi_Minh"));

    /** Kết quả xử lý VNPAY trả về */
    public record ReturnResult(boolean success, Object orderId, String code, String reason, boolean justPaid) {}

    private final Db db;
    private final Promotions promos;
    private final VnpayConfig vnpay;

    public OrderService(Db db, Promotions promos, VnpayConfig vnpay) {
        this.db = db;
        this.promos = promos;
        this.vnpay = vnpay;
    }

    // ================= ĐẶT HÀNG =================
    private static void requireShipping(Map<String, Object> s) {
        for (String key : List.of("customer_name", "phone_number", "address")) {
            if (s.get(key) == null || String.valueOf(s.get(key)).isBlank()) throw new ApiException("Vui lòng nhập đầy đủ thông tin giao hàng");
        }
    }

    /** Tạo đơn từ giỏ hàng. Cổng thanh toán VNPAY được kiểm tra TRƯỚC để không mất giỏ mà không trả tiền được. */
    @Transactional
    public Map<String, Object> createOrder(int userId, Map<String, Object> shipping, String method) {
        boolean online = "VNPAY".equals(method);
        if (online && vnpay.get() == null) throw new ApiException("Thanh toán VNPAY chưa được cấu hình. Vui lòng chọn COD.");
        requireShipping(shipping);

        Map<String, Object> cart = db.row("SELECT id FROM carts WHERE user_id = :u FOR UPDATE", "u", userId);
        List<Map<String, Object>> items = cart == null ? List.of() : db.rows(
                "SELECT i.variant_id, i.quantity, v.size, v.price, p.slug, p.brand FROM cart_items i "
                        + "JOIN product_variants v ON v.id = i.variant_id JOIN products p ON p.id = v.product_id WHERE i.cart_id = :c ORDER BY i.id",
                "c", cart.get("id"));
        if (items.isEmpty()) throw new ApiException(online ? "Giỏ hàng trống" : "Giỏ hàng đang trống");

        Promotions.Campaign campaign = promos.active();
        double total = 0;
        List<Double> unit = new ArrayList<>();
        for (Map<String, Object> item : items) {
            Map<String, Object> variant = db.row("SELECT stock FROM product_variants WHERE id = :id FOR UPDATE", "id", item.get("variant_id"));
            int qty = ((Number) item.get("quantity")).intValue();
            if (variant == null || ((Number) variant.get("stock")).intValue() < qty) {
                throw new ApiException(online ? "Sản phẩm " + item.get("size") + " không đủ hàng" : "Sản phẩm size " + item.get("size") + " không đủ hàng");
            }
            double price = promos.unitPrice((String) item.get("slug"), (String) item.get("brand"), (Number) item.get("price"), campaign);
            unit.add(price);
            total += price * qty;
        }

        int orderId = db.insert("INSERT INTO orders (user_id, total_price, customer_name, phone_number, address, note, payment_method, status) "
                        + "VALUES (:u, :t, :n, :ph, :a, :note, :m, 'pending')",
                "u", userId, "t", total, "n", shipping.get("customer_name"), "ph", shipping.get("phone_number"),
                "a", shipping.get("address"), "note", shipping.get("note"), "m", online ? "VNPAY" : "COD");

        for (int i = 0; i < items.size(); i++) {
            Map<String, Object> item = items.get(i);
            int qty = ((Number) item.get("quantity")).intValue();
            db.insert("INSERT INTO order_items (order_id, variant_id, quantity, price) VALUES (:o, :v, :q, :p)",
                    "o", orderId, "v", item.get("variant_id"), "q", qty, "p", unit.get(i));
            db.update("UPDATE product_variants SET stock = stock - :q WHERE id = :v", "q", qty, "v", item.get("variant_id"));
            // Đơn VNPAY chỉ tính là đã mua sau khi thanh toán thành công
            if (!online) db.insert("INSERT INTO user_behavior (user_id, variant_id, action) VALUES (:u, :v, 'purchase')", "u", userId, "v", item.get("variant_id"));
        }
        db.update("DELETE FROM cart_items WHERE cart_id = :c", "c", cart.get("id"));
        return db.row("SELECT * FROM orders WHERE id = :id", "id", orderId);
    }

    // ================= VNPAY =================
    /** Link thanh toán. Mã giao dịch = "<mã đơn>_<giờ phút giây>" để thanh toán lại cùng một đơn không bị coi là trùng. */
    public String buildPaymentUrl(Map<String, Object> order, String ipAddress) {
        VnpayConfig.Settings cfg = vnpay.get();
        if (cfg == null) throw new ApiException("Thanh toán VNPAY chưa được cấu hình");
        String now = VNP_DATE.format(Instant.now());
        String ip = ipAddress == null ? "127.0.0.1" : ipAddress.split(",")[0].trim().replace("::ffff:", "");
        if (ip.equals("::1") || ip.equals("0:0:0:0:0:0:0:1")) ip = "127.0.0.1";

        Map<String, String> p = new TreeMap<>();
        p.put("vnp_Version", "2.1.0");
        p.put("vnp_Command", "pay");
        p.put("vnp_TmnCode", cfg.tmnCode());
        p.put("vnp_Locale", "vn");
        p.put("vnp_CurrCode", "VND");
        p.put("vnp_TxnRef", order.get("id") + "_" + now.substring(8));
        p.put("vnp_OrderInfo", "Thanh toan cho ma GD:" + order.get("id"));
        p.put("vnp_OrderType", "other");
        p.put("vnp_Amount", String.valueOf(new BigDecimal(String.valueOf(order.get("total_price"))).multiply(BigDecimal.valueOf(100_000)).setScale(0, java.math.RoundingMode.HALF_UP)));
        p.put("vnp_ReturnUrl", cfg.returnUrl());
        p.put("vnp_IpAddr", ip);
        p.put("vnp_CreateDate", now);
        String data = VnpayConfig.signData(p);
        return cfg.url() + "?" + data + "&vnp_SecureHash=" + VnpayConfig.sign(data, cfg.secretKey());
    }

    public String retryPayment(int userId, int orderId, String ip) {
        Map<String, Object> order = db.row("SELECT * FROM orders WHERE id = :id AND user_id = :u", "id", orderId, "u", userId);
        if (order == null) throw ApiException.notFound("Không tìm thấy đơn hàng");
        if (!"VNPAY".equals(order.get("payment_method")) || !"pending".equals(order.get("status"))) throw new ApiException("Đơn này không cần thanh toán");
        return buildPaymentUrl(order, ip);
    }

    @Transactional
    public ReturnResult verifyReturn(Map<String, String> query) {
        Map<String, String> params = new TreeMap<>(query);
        String hash = params.remove("vnp_SecureHash");
        params.remove("vnp_SecureHashType");
        VnpayConfig.Settings cfg = vnpay.get();
        if (cfg == null) return new ReturnResult(false, null, null, "VNPAY chưa được cấu hình", false);
        if (hash == null || !hash.equalsIgnoreCase(VnpayConfig.sign(VnpayConfig.signData(params), cfg.secretKey()))) {
            return new ReturnResult(false, null, null, "Invalid Signature", false);
        }

        String ref = params.getOrDefault("vnp_TxnRef", "");
        Integer orderId = null;
        try {
            orderId = Integer.parseInt(ref.replaceAll("^(\\d+).*$", "$1"));
        } catch (NumberFormatException ignored) {
            // mã giao dịch không hợp lệ: xử lý như đơn không tồn tại
        }
        Map<String, Object> order = orderId == null ? null : db.row("SELECT * FROM orders WHERE id = :id FOR UPDATE", "id", orderId);
        if (order == null || !"VNPAY".equals(order.get("payment_method"))) return new ReturnResult(false, orderId, null, null, false);

        String status = (String) order.get("status");
        if ("00".equals(params.get("vnp_ResponseCode"))) {
            boolean justPaid = false;
            if ("pending".equals(status)) {
                setStatus(order, "confirmed");
                for (Map<String, Object> item : db.rows("SELECT variant_id FROM order_items WHERE order_id = :o", "o", orderId)) {
                    db.insert("INSERT INTO user_behavior (user_id, variant_id, action) VALUES (:u, :v, 'purchase')", "u", order.get("user_id"), "v", item.get("variant_id"));
                }
                status = "confirmed";
                justPaid = true;
            }
            return new ReturnResult(!"cancelled".equals(status), orderId, null, null, justPaid);
        }
        // Thanh toán thất bại hoặc bị huỷ: huỷ đơn và hoàn lại kho
        if ("pending".equals(status)) {
            restoreStock(orderId);
            setStatus(order, "cancelled");
        }
        return new ReturnResult(false, orderId, params.get("vnp_ResponseCode"), null, false);
    }

    // ================= TRẠNG THÁI =================
    private void restoreStock(int orderId) {
        for (Map<String, Object> item : db.rows("SELECT variant_id, quantity FROM order_items WHERE order_id = :o", "o", orderId)) {
            db.update("UPDATE product_variants SET stock = stock + :q WHERE id = :v", "q", item.get("quantity"), "v", item.get("variant_id"));
        }
    }

    /** Đổi trạng thái; sang đang giao/đã giao thì tự điền mã vận đơn và thời điểm */
    private void setStatus(Map<String, Object> order, String status) {
        int id = (Integer) order.get("id");
        Instant now = Instant.now();
        Object shippedAt = order.get("shipped_at"), deliveredAt = order.get("delivered_at"), tracking = order.get("tracking_code");
        if (status.equals(order.get("status"))) return;
        if (status.equals("shipped") || status.equals("delivered")) {
            if (shippedAt == null) shippedAt = now;
            if (tracking == null) tracking = String.format("LTD%05d%d", id, ThreadLocalRandom.current().nextInt(100, 1000));
        }
        if (status.equals("delivered") && deliveredAt == null) deliveredAt = now;
        db.update("UPDATE orders SET status = :s, tracking_code = :t, shipped_at = :sa, delivered_at = :da, updated_at = :now WHERE id = :id",
                "s", status, "t", tracking, "sa", shippedAt, "da", deliveredAt, "now", now, "id", id);
        order.put("status", status);
    }

    /** Admin duyệt đơn. Trả về { order, before } để gửi email khi cần. */
    @Transactional
    public Map<String, Object> adminUpdateStatus(int id, String status) {
        if (!STATUSES.contains(status)) throw new ApiException("Trạng thái không hợp lệ");
        Map<String, Object> order = db.row("SELECT * FROM orders WHERE id = :id FOR UPDATE", "id", id);
        if (order == null) throw ApiException.notFound("Không tìm thấy đơn hàng");
        String before = (String) order.get("status");
        if ("cancelled".equals(before) && !"cancelled".equals(status)) throw new ApiException("Đơn đã huỷ, không thể mở lại");
        if ("cancelled".equals(status) && !"cancelled".equals(before)) restoreStock(id);
        setStatus(order, status);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("order", db.row("SELECT * FROM orders WHERE id = :id", "id", id));
        out.put("before", before);
        return out;
    }

    /** Khách xác nhận đã nhận hàng: đang giao -> đã giao */
    @Transactional
    public Map<String, Object> confirmReceived(int userId, int orderId) {
        Map<String, Object> order = db.row("SELECT * FROM orders WHERE id = :id AND user_id = :u FOR UPDATE", "id", orderId, "u", userId);
        if (order == null) throw ApiException.notFound("Không tìm thấy đơn hàng");
        if (!"shipped".equals(order.get("status"))) throw new ApiException("Đơn chưa được giao nên chưa thể xác nhận");
        setStatus(order, "delivered");
        return db.row("SELECT * FROM orders WHERE id = :id", "id", orderId);
    }

    /** Khách huỷ đơn đang chờ, hoàn lại kho */
    @Transactional
    public Map<String, Object> cancelByCustomer(int userId, int orderId) {
        Map<String, Object> order = db.row("SELECT * FROM orders WHERE id = :id AND user_id = :u FOR UPDATE", "id", orderId, "u", userId);
        if (order == null) throw ApiException.notFound("Không tìm thấy đơn hàng");
        if (!"pending".equals(order.get("status"))) {
            throw new ApiException("Chỉ huỷ được đơn đang chờ. Đơn đã thanh toán hoặc đang giao vui lòng liên hệ cửa hàng.");
        }
        restoreStock(orderId);
        setStatus(order, "cancelled");
        return db.row("SELECT * FROM orders WHERE id = :id", "id", orderId);
    }

    /** Giả lập vận chuyển cho khách thử trên máy. Trả về { order, before }. */
    @Transactional
    public Map<String, Object> simulateShipping(int userId, int orderId, String step) {
        List<String> allowedFrom = switch (String.valueOf(step)) {
            case "shipped" -> List.of("pending", "paid", "confirmed");
            case "delivered" -> List.of("shipped");
            default -> throw new ApiException("Bước không hợp lệ");
        };
        Map<String, Object> order = db.row("SELECT * FROM orders WHERE id = :id AND user_id = :u FOR UPDATE", "id", orderId, "u", userId);
        if (order == null) throw ApiException.notFound("Không tìm thấy đơn hàng");
        String before = (String) order.get("status");
        if (!allowedFrom.contains(before)) {
            throw new ApiException("shipped".equals(step) ? "Đơn này không thể chuyển sang đang giao" : "Đơn phải đang giao mới giao thành công được");
        }
        if ("VNPAY".equals(order.get("payment_method")) && "pending".equals(before)) throw new ApiException("Đơn VNPAY chưa thanh toán");
        setStatus(order, step);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("order", db.row("SELECT * FROM orders WHERE id = :id", "id", orderId));
        out.put("before", before);
        return out;
    }

    // ================= TRUY VẤN =================
    private List<Map<String, Object>> itemsWithVariant(List<Integer> orderIds, boolean forCustomer) {
        if (orderIds.isEmpty()) return List.of();
        String extra = forCustomer
                ? ", p.id AS p_id, p.name AS p_name, p.slug AS p_slug, p.image AS p_image, r.id AS r_id, r.rating AS r_rating"
                : ", p.name AS p_name";
        String joins = forCustomer ? " LEFT JOIN reviews r ON r.order_item_id = i.id" : "";
        return db.rows("SELECT i.*, v.id AS v_id, v.product_id AS v_product_id, v.size AS v_size, v.color AS v_color, v.price AS v_price, v.stock AS v_stock" + extra
                + " FROM order_items i LEFT JOIN product_variants v ON v.id = i.variant_id LEFT JOIN products p ON p.id = v.product_id" + joins
                + " WHERE i.order_id IN (" + Db.inList(orderIds) + ") ORDER BY i.id");
    }

    private Map<String, Object> shapeItem(Map<String, Object> row, boolean forCustomer) {
        Map<String, Object> item = new LinkedHashMap<>();
        for (String key : List.of("id", "order_id", "variant_id", "quantity", "price", "createdAt", "updatedAt")) item.put(key, row.get(key));
        Map<String, Object> variant = null;
        if (row.get("v_id") != null) {
            variant = new LinkedHashMap<>();
            if (forCustomer) {
                variant.put("id", row.get("v_id"));
                variant.put("product_id", row.get("v_product_id"));
                variant.put("price", row.get("v_price"));
                variant.put("stock", row.get("v_stock"));
            }
            variant.put("size", row.get("v_size"));
            variant.put("color", row.get("v_color"));
            Map<String, Object> product = new LinkedHashMap<>();
            if (forCustomer) {
                product.put("id", row.get("p_id"));
                product.put("slug", row.get("p_slug"));
                product.put("image", row.get("p_image"));
            }
            product.put("name", row.get("p_name"));
            variant.put("product", product);
        }
        item.put("variant", variant);
        if (forCustomer) item.put("review", row.get("r_id") == null ? null : Map.of("id", row.get("r_id"), "rating", row.get("r_rating")));
        return item;
    }

    private void attachItems(List<Map<String, Object>> orders, boolean forCustomer) {
        Map<Object, List<Map<String, Object>>> byOrder = itemsWithVariant(orders.stream().map(o -> (Integer) o.get("id")).toList(), forCustomer)
                .stream().collect(Collectors.groupingBy(r -> r.get("order_id"), LinkedHashMap::new, Collectors.mapping(r -> shapeItem(r, forCustomer), Collectors.toList())));
        for (Map<String, Object> order : orders) order.put("items", byOrder.getOrDefault(order.get("id"), List.of()));
    }

    public List<Map<String, Object>> myOrders(int userId) {
        List<Map<String, Object>> orders = db.rows("SELECT * FROM orders WHERE user_id = :u ORDER BY created_at DESC, id DESC", "u", userId);
        attachItems(orders, true);
        return orders;
    }

    /** Danh sách cho admin: { rows, count } */
    public Map<String, Object> adminList(String search, String status, int page, int pageSize) {
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();
        if (status != null && !status.isBlank() && !"all".equals(status)) { where.append(" AND o.status = :status"); params.add("status"); params.add(status); }
        if (search != null && !search.isBlank()) {
            where.append(" AND (o.customer_name LIKE :s OR o.phone_number LIKE :s OR o.address LIKE :s)");
            params.add("s"); params.add("%" + search + "%");
        }
        boolean paged = page > 0 && pageSize > 0;
        long count = db.count("SELECT COUNT(*) FROM orders o" + where, params.toArray());
        if (paged) { params.add("lim"); params.add(pageSize); params.add("off"); params.add((page - 1) * pageSize); }
        List<Map<String, Object>> rows = db.rows("SELECT o.*, u.first_name AS u_first, u.last_name AS u_last, u.email AS u_email FROM orders o "
                + "LEFT JOIN users u ON u.id = o.user_id" + where + " ORDER BY o.created_at DESC, o.id DESC" + (paged ? " LIMIT :lim OFFSET :off" : ""), params.toArray());
        for (Map<String, Object> row : rows) {
            Map<String, Object> user = new LinkedHashMap<>();
            user.put("first_name", row.remove("u_first"));
            user.put("last_name", row.remove("u_last"));
            user.put("email", row.remove("u_email"));
            row.put("user", user);
        }
        attachItems(rows, false);
        return Map.of("rows", rows, "count", count);
    }

    public Map<String, Object> dashboard() {
        Map<String, Object> out = new LinkedHashMap<>();
        Object revenue = db.row("SELECT COALESCE(SUM(total_price), 0) AS s FROM orders WHERE status = 'delivered'").get("s");
        out.put("revenue", new BigDecimal(String.valueOf(revenue)).doubleValue());
        out.put("orders", db.count("SELECT COUNT(*) FROM orders"));
        out.put("customers", db.count("SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.code = 'user'"));
        List<Map<String, Object>> recent = db.rows("SELECT o.*, u.first_name AS u_first, u.last_name AS u_last FROM orders o LEFT JOIN users u ON u.id = o.user_id ORDER BY o.created_at DESC, o.id DESC LIMIT 5");
        for (Map<String, Object> row : recent) {
            Map<String, Object> user = new LinkedHashMap<>();
            user.put("first_name", row.remove("u_first"));
            user.put("last_name", row.remove("u_last"));
            row.put("user", user);
        }
        out.put("recentOrders", recent);
        return out;
    }
}
