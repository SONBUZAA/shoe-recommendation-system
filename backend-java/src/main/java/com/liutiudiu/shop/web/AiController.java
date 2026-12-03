package com.liutiudiu.shop.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.liutiudiu.shop.config.Auth;
import com.liutiudiu.shop.service.ai.AiAdmin;
import com.liutiudiu.shop.service.ai.AiChat;
import com.liutiudiu.shop.service.ai.AiSearch;
import com.liutiudiu.shop.service.ai.Ollama;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;

@RestController
@RequestMapping("/api/ai")
public class AiController {
    private static final Logger log = LoggerFactory.getLogger(AiController.class);
    // Model chạy trên máy này nên chỉ nhận vài yêu cầu cùng lúc
    private static final int MAX_RUNNING = 3;

    private final AiSearch search;
    private final AiChat chat;
    private final AiAdmin admin;
    private final Auth auth;
    private final ObjectMapper mapper;
    private final AtomicInteger running = new AtomicInteger();

    public AiController(AiSearch search, AiChat chat, AiAdmin admin, Auth auth, ObjectMapper mapper) {
        this.search = search;
        this.chat = chat;
        this.admin = admin;
        this.auth = auth;
        this.mapper = mapper;
    }

    private boolean acquire() {
        if (running.incrementAndGet() > MAX_RUNNING) {
            running.decrementAndGet();
            return false;
        }
        return true;
    }

    private static ApiException busy() {
        return new ApiException(429, "AI đang bận, bạn thử lại sau ít giây");
    }

    @GetMapping("/search")
    public ResponseEntity<Map<String, Object>> search(@RequestParam(required = false) String q) {
        String query = q == null ? "" : q.trim();
        if (query.length() > 200) query = query.substring(0, 200);
        if (query.isEmpty()) return ResponseEntity.badRequest().body(Api.fail("Hãy nhập nội dung cần tìm"));
        if (!acquire()) throw busy();
        try {
            return ResponseEntity.ok(Api.ok("data", search.search(query)));
        } finally {
            running.decrementAndGet();
        }
    }

    /** Chỉ nhận vai user/assistant để khách không chèn được lệnh hệ thống */
    @SuppressWarnings("unchecked")
    private static List<Map<String, String>> cleanMessages(Object input) {
        if (!(input instanceof List<?> list)) return null;
        List<Map<String, String>> messages = new ArrayList<>();
        for (Object o : list.subList(Math.max(0, list.size() - 8), list.size())) {
            if (!(o instanceof Map<?, ?> m)) continue;
            Object role = m.get("role"), content = m.get("content");
            if (!("user".equals(role) || "assistant".equals(role)) || !(content instanceof String text) || text.isBlank()) continue;
            messages.add(Map.of("role", (String) role, "content", text.length() > 600 ? text.substring(0, 600) : text));
        }
        return !messages.isEmpty() && "user".equals(messages.get(messages.size() - 1).get("role")) ? messages : null;
    }

    /** Trả về từng dòng JSON: products, rồi các đoạn chữ, cuối cùng là done hoặc error */
    @PostMapping("/chat")
    public ResponseEntity<StreamingResponseBody> chat(@RequestBody Map<String, Object> body) {
        List<Map<String, String>> messages = cleanMessages(body.get("messages"));
        if (messages == null) throw new ApiException("Tin nhắn không hợp lệ");
        if (!acquire()) throw busy();

        AiChat.Prepared prepared;
        try {
            prepared = chat.prepare(messages);
        } catch (RuntimeException e) {
            running.decrementAndGet();
            throw e;
        }
        StreamingResponseBody stream = out -> {
            try {
                send(out, Map.of("type", "products", "products", prepared.products()));
                boolean[] started = {false};
                try {
                    prepared.stream(text -> {
                        started[0] = true;
                        try {
                            send(out, Map.of("type", "text", "text", text));
                        } catch (IOException e) {
                            throw new java.io.UncheckedIOException(e);
                        }
                    });
                } catch (Ollama.Unavailable e) {
                    // Model chưa chạy: trả lời bằng kết quả lọc. Đứt giữa chừng thì báo lỗi.
                    if (started[0]) throw e;
                    log.warn("[AI chat] {}", e.getCause() != null ? e.getCause().getMessage() : e.getMessage());
                    send(out, Map.of("type", "text", "text", prepared.fallback()));
                }
                send(out, Map.of("type", "done"));
            } catch (java.io.UncheckedIOException e) {
                // khách đã đóng khung chat
            } catch (ApiException e) {
                send(out, Map.of("type", "error", "message", e.getMessage()));
            } catch (Exception e) {
                log.error("[AI] {}", e.toString());
                send(out, Map.of("type", "error", "message", "Lỗi hệ thống"));
            } finally {
                running.decrementAndGet();
            }
        };
        return ResponseEntity.ok().header("Cache-Control", "no-cache").contentType(new MediaType("application", "x-ndjson", StandardCharsets.UTF_8)).body(stream);
    }

    private void send(OutputStream out, Object event) throws IOException {
        out.write((mapper.writeValueAsString(event) + "\n").getBytes(StandardCharsets.UTF_8));
        out.flush();
    }

    @PostMapping("/describe")
    public ResponseEntity<Map<String, Object>> describe(HttpServletRequest req, @RequestBody(required = false) Map<String, Object> body) {
        auth.admin(req);
        if (!acquire()) throw busy();
        try {
            String name = body == null ? "" : String.valueOf(body.getOrDefault("name", "")).trim();
            if (name.isEmpty() || name.equals("null")) return ResponseEntity.badRequest().body(Api.fail("Hãy nhập tên sản phẩm trước"));
            String brand = String.valueOf(body.getOrDefault("brand", "")), notes = String.valueOf(body.getOrDefault("notes", ""));
            String description = this.admin.describeProduct(cut(name, 200), cut(brand.equals("null") ? "" : brand, 50), cut(notes.equals("null") ? "" : notes, 800));
            return ResponseEntity.ok(Api.ok("data", Map.of("description", description)));
        } finally {
            running.decrementAndGet();
        }
    }

    @GetMapping("/sales-report")
    public ResponseEntity<Map<String, Object>> salesReport(HttpServletRequest req, @RequestParam(required = false) String days) {
        auth.admin(req);
        if (!acquire()) throw busy();
        try {
            int d = Math.min(Math.max(Api.toInt(days, 30), 1), 365);
            return ResponseEntity.ok(Api.ok("data", admin.salesReport(d)));
        } finally {
            running.decrementAndGet();
        }
    }

    private static String cut(String s, int max) {
        return s.length() > max ? s.substring(0, max) : s;
    }
}
