package com.liutiudiu.shop.service;

import com.liutiudiu.shop.db.Db;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/** Email về đơn hàng: đặt hàng (placed), đang giao (shipped), giao thành công (delivered) */
@Service
public class OrderMailService {
    private static final Logger log = LoggerFactory.getLogger(OrderMailService.class);
    private static final String SHOP = "LIU TIU DIU";
    private static final DateTimeFormatter TIME = DateTimeFormatter.ofPattern("HH:mm:ss d/M/yyyy").withZone(ZoneId.of("Asia/Ho_Chi_Minh"));

    private final Db db;
    private final MailService mail;
    private final String site;

    public OrderMailService(Db db, MailService mail, @Value("${app.client-url}") String site) {
        this.db = db;
        this.mail = mail;
        this.site = site;
    }

    private static String money(Object thousands) {
        long vnd = new BigDecimal(String.valueOf(thousands)).multiply(BigDecimal.valueOf(1000)).setScale(0, java.math.RoundingMode.HALF_UP).longValue();
        return String.format("%,d", vnd).replace(',', '.') + " ₫";
    }

    private static String esc(Object s) {
        return String.valueOf(s == null ? "" : s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;").replace("'", "&#39;");
    }

    private static String time(Object instant) {
        return instant instanceof Instant i ? TIME.format(i) : "";
    }

    /** Gửi nền để khách không phải chờ; không bao giờ ném lỗi ra ngoài */
    @Async
    public void send(int orderId, String kind) {
        try {
            Map<String, Object> order = db.row("SELECT o.*, u.email FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = :id", "id", orderId);
            if (order == null || order.get("email") == null) return;
            List<Map<String, Object>> items = db.rows(
                    "SELECT i.quantity, i.price, v.size, v.color, p.name FROM order_items i JOIN product_variants v ON v.id = i.variant_id "
                            + "JOIN products p ON p.id = v.product_id WHERE i.order_id = :id ORDER BY i.id", "id", orderId);
            String[] content = build(order, items, kind);
            String to = (String) order.get("email");
            if (mail.enabled()) {
                mail.send(to, content[0], content[1], content[2]);
                log.info("[email đơn hàng] đã gửi thư \"{}\" đơn #{} tới {}", kind, orderId, to);
            } else {
                log.info("[email đơn hàng] chưa cấu hình SMTP, lưu bản xem thử: {}", mail.preview("don-" + orderId + "-" + kind, content[2]));
            }
        } catch (Exception e) {
            log.error("[email đơn hàng] lỗi với đơn #{}: {}", orderId, e.getMessage());
        }
    }

    /** { tiêu đề, nội dung chữ, nội dung HTML } */
    String[] build(Map<String, Object> order, List<Map<String, Object>> items, String kind) {
        boolean vnpay = "VNPAY".equals(order.get("payment_method"));
        boolean paid = vnpay || "delivered".equals(kind);
        long id = ((Number) order.get("id")).longValue();
        String date = time(order.get("createdAt"));

        String subject, heading, intro, introText;
        switch (kind) {
            case "shipped" -> {
                subject = SHOP + ": đơn hàng #" + id + " đang được giao";
                heading = "Đơn hàng đang trên đường tới bạn 🚚";
                intro = "Đơn hàng <b>#" + id + "</b> đã giao cho đơn vị vận chuyển lúc " + esc(time(order.get("shipped_at")))
                        + ". Mã vận đơn: <b>" + esc(order.get("tracking_code")) + "</b>. Dự kiến giao trong 1-3 ngày, vui lòng để ý điện thoại.";
                introText = "Đơn hàng #" + id + " đã giao cho đơn vị vận chuyển lúc " + time(order.get("shipped_at")) + ". Mã vận đơn: "
                        + order.get("tracking_code") + ". Dự kiến giao trong 1-3 ngày.";
            }
            case "delivered" -> {
                subject = SHOP + ": đơn hàng #" + id + " đã giao thành công";
                heading = "Giao hàng thành công 🎉";
                intro = "Đơn hàng <b>#" + id + "</b> đã giao tới bạn lúc " + esc(time(order.get("delivered_at")))
                        + ". Chúc bạn đi giày thật êm! Nếu cần đổi size, bạn có 7 ngày để liên hệ cửa hàng.";
                introText = "Đơn hàng #" + id + " đã giao tới bạn lúc " + time(order.get("delivered_at")) + ". Chúc bạn đi giày thật êm!";
            }
            default -> {
                subject = SHOP + ": xác nhận đơn hàng #" + id;
                heading = "Cảm ơn bạn đã đặt hàng!";
                intro = "Đơn hàng <b>#" + id + "</b> đặt lúc " + esc(date) + " đã được ghi nhận.";
                introText = "Đơn hàng #" + id + " đặt lúc " + date + " đã được ghi nhận.";
            }
        }
        String status = vnpay ? "Đã thanh toán qua VNPAY" : "delivered".equals(kind) ? "Đã thu tiền khi nhận hàng (COD)" : "Thanh toán khi nhận hàng (COD)";
        String customer = String.valueOf(order.get("customer_name"));

        List<String> lines = new ArrayList<>(List.of("Xin chào " + customer + ",", introText, status, ""));
        StringBuilder rows = new StringBuilder();
        for (Map<String, Object> item : items) {
            int qty = ((Number) item.get("quantity")).intValue();
            BigDecimal line = new BigDecimal(String.valueOf(item.get("price"))).multiply(BigDecimal.valueOf(qty));
            String detail = "Size " + item.get("size") + " · " + Colors.name((String) item.get("color"));
            lines.add("- " + item.get("name") + " (" + detail + ") x" + qty + ": " + money(line));
            rows.append("<tr><td style=\"padding:10px 0;border-bottom:1px solid #eee\"><b>").append(esc(item.get("name"))).append("</b><br><span style=\"color:#777;font-size:13px\">")
                    .append(esc(detail)).append(" · SL ").append(qty).append("</span></td><td style=\"padding:10px 0;border-bottom:1px solid #eee;text-align:right;white-space:nowrap\">")
                    .append(money(line)).append("</td></tr>");
        }
        lines.add("");
        lines.add("Tổng cộng: " + money(order.get("total_price")));
        lines.add("Giao tới: " + customer + ", " + order.get("phone_number") + ", " + order.get("address"));
        if (order.get("note") != null && !String.valueOf(order.get("note")).isBlank()) lines.add("Ghi chú: " + order.get("note"));
        lines.add("");
        lines.add("Theo dõi đơn: " + site + "/my-orders");
        String text = lines.stream().collect(Collectors.joining("\n"));

        String badge = paid ? "background:#dcfce7;color:#166534" : "background:#fef3c7;color:#92400e";
        String noteHtml = order.get("note") != null && !String.valueOf(order.get("note")).isBlank()
                ? "<br><span style=\"color:#777\">Ghi chú: " + esc(order.get("note")) + "</span>" : "";
        String html = "<!doctype html><html lang=\"vi\"><meta charset=\"utf-8\"><body style=\"margin:0;background:#f5f3f8;font-family:Segoe UI,Arial,sans-serif;color:#1f1d2b\">"
                + "<div style=\"max-width:560px;margin:0 auto;padding:24px 16px\">"
                + "<div style=\"background:linear-gradient(135deg,#1f6b50,#d35a2e);color:#fff;border-radius:14px 14px 0 0;padding:22px 24px\">"
                + "<div style=\"font-size:22px;font-weight:800;letter-spacing:1px\">" + SHOP + "</div><div style=\"margin-top:6px;font-size:15px\">" + heading + "</div></div>"
                + "<div style=\"background:#fff;border-radius:0 0 14px 14px;padding:24px\">"
                + "<p style=\"margin:0 0 6px\">Xin chào <b>" + esc(customer) + "</b>,</p>"
                + "<p style=\"margin:0 0 18px;color:#555;line-height:1.6\">" + intro + "</p>"
                + "<p style=\"display:inline-block;margin:0 0 18px;padding:6px 12px;border-radius:999px;font-size:13px;font-weight:700;" + badge + "\">" + status + "</p>"
                + "<table style=\"width:100%;border-collapse:collapse;font-size:14px\">" + rows
                + "<tr><td style=\"padding:14px 0 0;font-weight:700\">Tổng cộng</td><td style=\"padding:14px 0 0;text-align:right;font-size:18px;font-weight:800;color:#1f6b50\">"
                + money(order.get("total_price")) + "</td></tr></table>"
                + "<div style=\"margin-top:20px;padding:14px;background:#f3f8f5;border-radius:10px;font-size:14px;line-height:1.6\"><b>Giao tới</b><br>"
                + esc(customer) + " · " + esc(order.get("phone_number")) + "<br>" + esc(order.get("address")) + noteHtml + "</div>"
                + "<p style=\"text-align:center;margin:24px 0 4px\"><a href=\"" + site + "/my-orders\" style=\"display:inline-block;background:#1f6b50;color:#fff;text-decoration:none;padding:12px 22px;border-radius:10px;font-weight:700\">Theo dõi đơn hàng</a></p>"
                + "</div><p style=\"text-align:center;color:#999;font-size:12px;margin-top:14px\">Email tự động từ " + SHOP + ", vui lòng không trả lời thư này.</p></div></body></html>";
        return new String[]{subject, text, html};
    }
}
