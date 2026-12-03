package com.liutiudiu.shop.web;

import com.liutiudiu.shop.config.Auth;
import com.liutiudiu.shop.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AuthService service;
    private final Auth auth;

    public AuthController(AuthService service, Auth auth) {
        this.service = service;
        this.auth = auth;
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, Object> body) {
        Map<String, Object> result = service.login(String.valueOf(body.getOrDefault("email", "")), String.valueOf(body.getOrDefault("password", "")));
        Map<String, Object> out = new LinkedHashMap<>(Api.ok("message", "Đăng nhập thành công"));
        out.putAll(result);
        return ResponseEntity.ok(out);
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody Map<String, Object> body) {
        return ResponseEntity.status(201).body(Api.ok("message", "Đăng ký thành công", "data", service.register(body)));
    }

    @PostMapping("/forgot-password")
    public Map<String, Object> forgot(@RequestBody Map<String, Object> body) {
        Map<String, Object> out = new LinkedHashMap<>(Api.ok());
        out.putAll(service.requestReset((String) body.get("email")));
        return out;
    }

    @PostMapping("/reset-password")
    public Map<String, Object> reset(@RequestBody Map<String, Object> body) {
        Map<String, Object> out = new LinkedHashMap<>(Api.ok());
        out.putAll(service.resetPassword((String) body.get("email"), (String) body.get("code"), (String) body.get("password")));
        return out;
    }

    @PutMapping(value = "/profile", consumes = "multipart/form-data")
    public Map<String, Object> profile(HttpServletRequest req, @RequestParam Map<String, String> params,
                                       @RequestParam(value = "image", required = false) MultipartFile image) {
        var user = auth.require(req);
        return Api.ok("message", "Cập nhật hồ sơ thành công", "user", service.updateProfile(user.id(), params, image));
    }
}
