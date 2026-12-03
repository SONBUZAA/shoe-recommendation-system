package com.liutiudiu.shop.config;

import com.liutiudiu.shop.db.Db;
import com.liutiudiu.shop.web.ApiException;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Map;

/** JWT + BCrypt. Dùng chung JWT_SECRET với bản Node nên token của hai bên đều dùng được. */
@Component
public class Auth {
    public record Current(int id, String email, String role) {}

    private final Db db;
    private final String secret;
    private SecretKey key;
    private final BCryptPasswordEncoder bcrypt = new BCryptPasswordEncoder(10);

    public Auth(Db db, @Value("${app.jwt-secret:}") String secret) {
        this.db = db;
        this.secret = secret;
    }

    @PostConstruct
    void init() {
        if (secret == null || secret.isBlank()) {
            throw new IllegalStateException("Thiếu JWT_SECRET: điền trong backend/.env (xem .env.example)");
        }
        this.key = Keys.hmacShaKeyFor(secret.getBytes(StandardCharsets.UTF_8));
    }

    public String hash(String password) {
        return bcrypt.encode(password);
    }

    public boolean matches(String plain, String hashed) {
        return plain != null && hashed != null && bcrypt.matches(plain, hashed);
    }

    public String token(int userId) {
        Date now = new Date();
        return Jwts.builder()
                .claim("id", userId)
                .issuedAt(now)
                .expiration(new Date(now.getTime() + 24L * 3600 * 1000))
                .signWith(key, Jwts.SIG.HS256)
                .compact();
    }

    /** Id trong token nếu có và hợp lệ, không thì null (dùng cho API công khai) */
    public Integer optionalUserId(HttpServletRequest req) {
        String header = req.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) return null;
        try {
            Claims claims = Jwts.parser().verifyWith(key).build().parseSignedClaims(header.substring(7)).getPayload();
            return ((Number) claims.get("id")).intValue();
        } catch (Exception e) {
            return null;
        }
    }

    /** Bắt buộc đăng nhập */
    public Current require(HttpServletRequest req) {
        String header = req.getHeader("Authorization");
        if (header == null || !header.startsWith("Bearer ")) throw new ApiException(401, "Authorization token missing");
        Integer id = optionalUserId(req);
        if (id == null) throw new ApiException(401, "Invalid or expired token");
        Map<String, Object> user = db.row(
                "SELECT u.id, u.email, u.is_active, r.code AS role FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.id = :id",
                "id", id);
        if (user == null || !Boolean.TRUE.equals(user.get("is_active"))) throw new ApiException(401, "User not found");
        return new Current(id, (String) user.get("email"), (String) user.get("role"));
    }

    /** Bắt buộc là admin */
    public Current admin(HttpServletRequest req) {
        Current current = require(req);
        if (!"admin".equals(current.role())) throw new ApiException(403, "Bạn không có quyền thực hiện thao tác này");
        return current;
    }
}
