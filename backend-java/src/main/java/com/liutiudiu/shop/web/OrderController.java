package com.liutiudiu.shop.web;

import com.liutiudiu.shop.config.Auth;
import com.liutiudiu.shop.config.VnpayConfig;
import com.liutiudiu.shop.service.OrderMailService;
import com.liutiudiu.shop.service.OrderService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.TreeMap;

@RestController
@RequestMapping("/api/orders")
public class OrderController {
    private final OrderService orders;
    private final OrderMailService mail;
    private final Auth auth;
    private final VnpayConfig vnpay;
    private final String clientUrl;
    private final boolean production;

    public OrderController(OrderService orders, OrderMailService mail, Auth auth, VnpayConfig vnpay,
                           @Value("${app.client-url}") String clientUrl, @Value("${app.production:false}") boolean production) {
        this.orders = orders;
        this.mail = mail;
        this.auth = auth;
        this.vnpay = vnpay;
        this.clientUrl = clientUrl;
        this.production = production;
    }

    private static String ip(HttpServletRequest req) {
        String forwarded = req.getHeader("x-forwarded-for");
        return forwarded != null ? forwarded : req.getRemoteAddr();
    }

    private static void notifyStatus(OrderMailService mail, Map<String, Object> result) {
        @SuppressWarnings("unchecked") Map<String, Object> order = (Map<String, Object>) result.get("order");
        String before = (String) result.get("before"), after = (String) order.get("status");
        if (!after.equals(before) && (after.equals("shipped") || after.equals("delivered"))) mail.send((Integer) order.get("id"), after);
    }

    // ================= CÔNG KHAI (VNPAY gọi về) =================
    @GetMapping("/vnpay-return")
    public void vnpayReturn(HttpServletRequest req, HttpServletResponse res) throws IOException {
        try {
            Map<String, String> query = new TreeMap<>();
            req.getParameterMap().forEach((k, v) -> query.put(k, v.length > 0 ? v[0] : ""));
            OrderService.ReturnResult result = orders.verifyReturn(query);
            if (result.justPaid()) mail.send((Integer) result.orderId(), "placed");
            String id = result.orderId() == null ? "" : String.valueOf(result.orderId());
            res.sendRedirect(clientUrl + "/payment-result?status=" + (result.success() ? "success" : "error") + "&orderId=" + id);
        } catch (Exception e) {
            res.sendRedirect(clientUrl + "/payment-result?status=error");
        }
    }

    /** Trang giả lập cổng thanh toán, chỉ hoạt động ở chế độ demo */
    @GetMapping("/vnpay-demo")
    public ResponseEntity<String> vnpayDemo(HttpServletRequest req) throws IOException {
        VnpayConfig.Settings cfg = vnpay.get();
        if (cfg == null || !cfg.demo()) return ResponseEntity.status(404).contentType(MediaType.TEXT_PLAIN).body("Not found");

        Map<String, String> params = new TreeMap<>();
        req.getParameterMap().forEach((k, v) -> params.put(k, v.length > 0 ? v[0] : ""));
        String hash = params.remove("vnp_SecureHash");
        if (hash == null || !hash.equalsIgnoreCase(VnpayConfig.sign(VnpayConfig.signData(params), cfg.secretKey()))) {
            return ResponseEntity.badRequest().contentType(MediaType.TEXT_PLAIN).body("Chữ ký không hợp lệ");
        }
        String ref = params.getOrDefault("vnp_TxnRef", "");
        String orderId = ref.replaceAll("^(\\d+).*$", "$1");
        String amount = String.format("%,d", Long.parseLong(params.getOrDefault("vnp_Amount", "0")) / 100).replace(',', '.');

        String ok = returnLink(cfg, params, "00"), cancel = returnLink(cfg, params, "24");
        String urls = ("{\"ok\":\"" + ok + "\",\"cancel\":\"" + cancel + "\"}").replace("<", "\\u003c");
        String html = new String(new ClassPathResource("vnpay-demo.html").getInputStream().readAllBytes(), StandardCharsets.UTF_8)
                .replace("{{ORDER}}", orderId).replace("{{AMOUNT}}", amount).replace("{{URLS}}", urls);
        return ResponseEntity.ok().contentType(new MediaType("text", "html", StandardCharsets.UTF_8)).body(html);
    }

    private String returnLink(VnpayConfig.Settings cfg, Map<String, String> params, String code) {
        Map<String, String> p = new TreeMap<>();
        p.put("vnp_TxnRef", params.get("vnp_TxnRef"));
        p.put("vnp_Amount", params.get("vnp_Amount"));
        p.put("vnp_ResponseCode", code);
        String data = VnpayConfig.signData(p);
        return cfg.returnUrl() + "?" + data + "&vnp_SecureHash=" + VnpayConfig.sign(data, cfg.secretKey());
    }

    // ================= ADMIN =================
    @GetMapping("/dashboard/stats")
    public Map<String, Object> stats(HttpServletRequest req) {
        auth.admin(req);
        return Api.ok("message", "Lấy thống kê dashboard thành công", "data", orders.dashboard());
    }

    @GetMapping({"", "/"})
    public Map<String, Object> all(HttpServletRequest req, @RequestParam(required = false) String page, @RequestParam(required = false) String pageSize,
                                   @RequestParam(required = false) String search, @RequestParam(required = false) String status) {
        auth.admin(req);
        int p = Api.toInt(page, 0), size = Api.toInt(pageSize, 0);
        Map<String, Object> result = orders.adminList(search, status, p, size);
        long total = (Long) result.get("count");
        if (p <= 0 || size <= 0) return Api.ok("message", "Get all orders successfully", "data", result.get("rows"), "total", total);
        return Api.ok("message", "Get all orders successfully", "data", result.get("rows"), "total", total, "page", p, "pageSize", size,
                "totalPages", (long) Math.ceil(total / (double) size));
    }

    @PutMapping("/status/{id}")
    public Map<String, Object> updateStatus(HttpServletRequest req, @PathVariable int id, @RequestBody Map<String, Object> body) {
        auth.admin(req);
        Map<String, Object> result = orders.adminUpdateStatus(id, String.valueOf(body.get("status")));
        notifyStatus(mail, result);
        return Api.ok("message", "Cập nhật thành công", "data", result.get("order"));
    }

    // ================= KHÁCH =================
    @PostMapping("/checkout-cod")
    public ResponseEntity<Map<String, Object>> checkoutCod(HttpServletRequest req, @RequestBody Map<String, Object> body) {
        Map<String, Object> order = orders.createOrder(auth.require(req).id(), body, "COD");
        mail.send((Integer) order.get("id"), "placed");
        return ResponseEntity.status(201).body(Api.ok("data", order));
    }

    @PostMapping("/checkout-vnpay")
    public Map<String, Object> checkoutVnpay(HttpServletRequest req, @RequestBody Map<String, Object> body) {
        Map<String, Object> order = orders.createOrder(auth.require(req).id(), body, "VNPAY");
        return Api.ok("paymentUrl", orders.buildPaymentUrl(order, ip(req)));
    }

    @GetMapping("/my-orders")
    public Map<String, Object> mine(HttpServletRequest req) {
        return Api.ok("data", orders.myOrders(auth.require(req).id()));
    }

    @PostMapping("/{id}/pay")
    public Map<String, Object> pay(HttpServletRequest req, @PathVariable int id) {
        return Api.ok("paymentUrl", orders.retryPayment(auth.require(req).id(), id, ip(req)));
    }

    @PostMapping("/{id}/confirm-received")
    public Map<String, Object> confirm(HttpServletRequest req, @PathVariable int id) {
        Map<String, Object> order = orders.confirmReceived(auth.require(req).id(), id);
        mail.send(id, "delivered");
        return Api.ok("data", order);
    }

    @PostMapping("/{id}/cancel")
    public Map<String, Object> cancel(HttpServletRequest req, @PathVariable int id) {
        return Api.ok("data", orders.cancelByCustomer(auth.require(req).id(), id));
    }

    /** Giả lập vận chuyển cho khách thử trên máy (tắt khi chạy production) */
    @PostMapping("/{id}/simulate-shipping")
    public Map<String, Object> simulate(HttpServletRequest req, @PathVariable int id, @RequestBody(required = false) Map<String, Object> body) {
        var user = auth.require(req);
        if (production) throw ApiException.notFound("Không hỗ trợ");
        Map<String, Object> result = orders.simulateShipping(user.id(), id, body == null ? null : (String) body.get("step"));
        notifyStatus(mail, result);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("data", result.get("order"));
        return out;
    }
}
