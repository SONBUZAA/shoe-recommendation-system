package com.liutiudiu.shop.service.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.liutiudiu.shop.web.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;

/** Gọi model chạy trên máy qua Ollama (https://ollama.com) */
@Component
public class Ollama {
    /** Ollama chưa chạy hoặc chưa tải model */
    public static class Unavailable extends ApiException {
        public Unavailable(String detail) {
            super(503, "AI chưa sẵn sàng. Hãy kiểm tra Ollama đang chạy và đã tải model.");
            initCause(new RuntimeException(detail));
        }
    }

    public record Options(Object format, double temperature, int maxTokens, int timeoutMs) {
        public static Options of(double temperature, int maxTokens, int timeoutMs) {
            return new Options(null, temperature, maxTokens, timeoutMs);
        }

        public Options withFormat(Object format) {
            return new Options(format, temperature, maxTokens, timeoutMs);
        }
    }

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
    private final ObjectMapper mapper;
    private final String baseUrl;
    private final String model;

    public Ollama(ObjectMapper mapper, @Value("${app.ollama.url}") String baseUrl, @Value("${app.ollama.model}") String model) {
        this.mapper = mapper;
        this.baseUrl = baseUrl;
        this.model = model;
    }

    private HttpRequest request(List<Map<String, String>> messages, boolean stream, Options o) throws IOException {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("messages", messages);
        body.put("stream", stream);
        if (o.format() != null) body.put("format", o.format());
        body.put("keep_alive", "10m");
        body.put("options", Map.of("temperature", o.temperature(), "num_predict", o.maxTokens(), "num_ctx", 4096));
        return HttpRequest.newBuilder(URI.create(baseUrl + "/api/chat"))
                .timeout(Duration.ofMillis(o.timeoutMs()))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body), StandardCharsets.UTF_8))
                .build();
    }

    public String chat(List<Map<String, String>> messages, Options o) {
        try {
            HttpResponse<String> res = http.send(request(messages, false, o), HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (res.statusCode() != 200) throw new Unavailable("Ollama " + res.statusCode() + ": " + res.body());
            return mapper.readTree(res.body()).path("message").path("content").asText("").trim();
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new Unavailable("bị ngắt");
        } catch (IOException e) {
            throw new Unavailable(String.valueOf(e.getMessage()));
        }
    }

    /**
     * Trả về từng đoạn chữ ngay khi model sinh ra. onText ném IOException (khách đã ngắt kết nối) thì dừng đọc.
     * Lỗi trước khi có chữ đầu tiên được ném dạng Unavailable để chuyển sang câu trả lời dự phòng.
     */
    public void chatStream(List<Map<String, String>> messages, Options o, Consumer<String> onText) throws IOException {
        HttpResponse<java.io.InputStream> res;
        try {
            res = http.send(request(messages, true, o), HttpResponse.BodyHandlers.ofInputStream());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new Unavailable("bị ngắt");
        } catch (IOException e) {
            throw new Unavailable(String.valueOf(e.getMessage()));
        }
        if (res.statusCode() != 200) throw new Unavailable("Ollama " + res.statusCode());
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(res.body(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                if (line.isBlank()) continue;
                JsonNode data = mapper.readTree(line);
                if (data.has("error")) throw new Unavailable(data.get("error").asText());
                String text = data.path("message").path("content").asText("");
                if (!text.isEmpty()) onText.accept(text);
            }
        }
    }
}
