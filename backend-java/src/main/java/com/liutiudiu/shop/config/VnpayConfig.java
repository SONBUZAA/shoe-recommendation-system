package com.liutiudiu.shop.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.HexFormat;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

/**
 * Cấu hình VNPAY. Có mã thật thì dùng VNPAY; chưa có mã và VNPAY_DEMO=true thì dùng cổng giả lập
 * (không trừ tiền) chạy ngay trên backend này.
 */
@Component
public class VnpayConfig {
    public record Settings(boolean demo, String tmnCode, String secretKey, String url, String returnUrl) {}

    private final String tmnCode, hashSecret, url, returnUrl;
    private final boolean demoFlag, production;
    private final int port;
    // Khoá ngẫu nhiên cho chế độ giả lập, đổi mỗi lần khởi động
    private final String demoSecret;

    public VnpayConfig(@Value("${app.vnp.tmn-code:}") String tmnCode, @Value("${app.vnp.hash-secret:}") String hashSecret,
                       @Value("${app.vnp.url:}") String url, @Value("${app.vnp.return-url:}") String returnUrl,
                       @Value("${app.vnp.demo:false}") boolean demoFlag, @Value("${app.production:false}") boolean production,
                       @Value("${server.port:5001}") int port) {
        this.tmnCode = tmnCode;
        this.hashSecret = hashSecret;
        this.url = url;
        this.returnUrl = returnUrl;
        this.demoFlag = demoFlag;
        this.production = production;
        this.port = port;
        byte[] bytes = new byte[32];
        new SecureRandom().nextBytes(bytes);
        this.demoSecret = HexFormat.of().formatHex(bytes);
    }

    /** Cấu hình đang dùng, null nếu chưa cấu hình gì */
    public Settings get() {
        if (!tmnCode.isBlank() && !hashSecret.isBlank() && !url.isBlank() && !returnUrl.isBlank()) {
            return new Settings(false, tmnCode, hashSecret, url, returnUrl);
        }
        if (demoFlag && !production) {
            String base = "http://localhost:" + port + "/api/orders";
            return new Settings(true, "DEMO", demoSecret, base + "/vnpay-demo", base + "/vnpay-return");
        }
        return null;
    }

    /** Giống encodeURIComponent của JavaScript, khoảng trắng thành + theo mẫu VNPAY */
    public static String encode(String value) {
        return URLEncoder.encode(value, StandardCharsets.UTF_8)
                .replace("%21", "!").replace("%27", "'").replace("%28", "(").replace("%29", ")").replace("%7E", "~");
    }

    /** key=value đã sắp xếp theo khoá và mã hoá, dùng để ký */
    public static String signData(Map<String, String> params) {
        return new TreeMap<>(params).entrySet().stream()
                .map(e -> e.getKey() + "=" + encode(e.getValue())).collect(Collectors.joining("&"));
    }

    public static String sign(String data, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            return HexFormat.of().formatHex(mac.doFinal(data.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
