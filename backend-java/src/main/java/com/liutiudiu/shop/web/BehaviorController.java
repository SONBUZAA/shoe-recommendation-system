package com.liutiudiu.shop.web;

import com.liutiudiu.shop.config.Auth;
import com.liutiudiu.shop.service.BehaviorService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/behavior")
public class BehaviorController {
    private final BehaviorService service;
    private final Auth auth;

    public BehaviorController(BehaviorService service, Auth auth) {
        this.service = service;
        this.auth = auth;
    }

    @PostMapping("/track")
    public ResponseEntity<Map<String, Object>> track(HttpServletRequest req, @RequestBody Map<String, Object> body) {
        Object action = body.get("action");
        if (body.get("variant_id") == null || !List.of("view", "add_to_cart", "purchase").contains(action)) {
            Map<String, Object> err = new LinkedHashMap<>();
            err.put("success", false);
            err.put("error", "Dữ liệu không hợp lệ");
            return ResponseEntity.badRequest().body(err);
        }
        service.track(auth.optionalUserId(req), Api.toInt(body.get("variant_id"), 0), (String) action);
        return ResponseEntity.ok(Api.ok());
    }

    @GetMapping("/for-you")
    public Map<String, Object> forYou(HttpServletRequest req) {
        return Api.ok("data", service.forYou(auth.optionalUserId(req)));
    }

    @GetMapping("/recommendations/{variantId}")
    public Map<String, Object> recommendations(@PathVariable int variantId) {
        return Api.ok("data", service.recommendations(variantId));
    }
}
