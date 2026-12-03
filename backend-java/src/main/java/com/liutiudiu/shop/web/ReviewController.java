package com.liutiudiu.shop.web;

import com.liutiudiu.shop.config.Auth;
import com.liutiudiu.shop.service.ReviewService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/reviews")
public class ReviewController {
    private final ReviewService service;
    private final Auth auth;

    public ReviewController(ReviewService service, Auth auth) {
        this.service = service;
        this.auth = auth;
    }

    @GetMapping("/product/{productId}")
    public Map<String, Object> product(@PathVariable int productId, @RequestParam(required = false) String star, @RequestParam(required = false) String filter,
                                       @RequestParam(required = false) String page, @RequestParam(required = false) String pageSize) {
        return Api.ok("data", service.productReviews(productId, star, filter, page, pageSize));
    }

    @GetMapping("/product/{productId}/pending")
    public Map<String, Object> pending(HttpServletRequest req, @PathVariable int productId) {
        return Api.ok("data", service.pendingForProduct(auth.require(req).id(), productId));
    }

    @GetMapping("/order/{orderId}")
    public Map<String, Object> order(HttpServletRequest req, @PathVariable int orderId) {
        return Api.ok("data", service.orderForReview(auth.require(req).id(), orderId));
    }

    @PostMapping(consumes = "multipart/form-data")
    public Map<String, Object> create(HttpServletRequest req, @RequestParam Map<String, String> body,
                                      @RequestParam(value = "images", required = false) List<MultipartFile> images) {
        return Api.ok("data", service.create(auth.require(req).id(), body, images));
    }

    /** Gửi JSON thường (không kèm ảnh) */
    @PostMapping(consumes = "application/json")
    public Map<String, Object> createJson(HttpServletRequest req, @RequestBody Map<String, Object> body) {
        Map<String, String> flat = new java.util.LinkedHashMap<>();
        body.forEach((k, v) -> flat.put(k, v == null ? null : (v instanceof String s ? s : jsonOf(v))));
        return Api.ok("data", service.create(auth.require(req).id(), flat, List.of()));
    }

    private static String jsonOf(Object value) {
        try {
            return new com.fasterxml.jackson.databind.ObjectMapper().writeValueAsString(value);
        } catch (Exception e) {
            return String.valueOf(value);
        }
    }
}
