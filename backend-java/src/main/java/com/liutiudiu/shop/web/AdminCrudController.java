package com.liutiudiu.shop.web;

import com.liutiudiu.shop.config.Auth;
import com.liutiudiu.shop.config.Uploads;
import com.liutiudiu.shop.db.Db;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.*;

/** Quản trị: người dùng và vai trò (chỉ admin) */
@RestController
@RequestMapping("/api")
public class AdminCrudController {
    private final Db db;
    private final Auth auth;
    private final Uploads uploads;

    public AdminCrudController(Db db, Auth auth, Uploads uploads) {
        this.db = db;
        this.auth = auth;
        this.uploads = uploads;
    }

    // ================= USERS =================
    private static final String USER_COLUMNS = "u.id, u.first_name, u.last_name, u.email, u.phone, u.image, u.role_id, u.is_active, u.created_at, u.updated_at";

    private Map<String, Object> withRole(Map<String, Object> user) {
        Map<String, Object> out = new LinkedHashMap<>(user);
        Object rid = out.remove("rid"), rname = out.remove("rname");
        out.put("role", rid == null ? null : Map.of("id", rid, "name", rname));
        return out;
    }

    @GetMapping("/users")
    public Map<String, Object> users(HttpServletRequest req, @RequestParam(required = false) String page,
                                     @RequestParam(required = false) String pageSize, @RequestParam(required = false) String search) {
        auth.admin(req);
        int p = Api.toInt(page, 0), size = Api.toInt(pageSize, 0);
        String where = search == null || search.isBlank() ? "" :
                " WHERE u.last_name LIKE :s OR u.first_name LIKE :s OR u.email LIKE :s OR u.phone LIKE :s";
        String like = "%" + search + "%";
        long total = db.count("SELECT COUNT(*) FROM users u" + where, "s", like);
        String sql = "SELECT " + USER_COLUMNS + ", r.id AS rid, r.name AS rname FROM users u LEFT JOIN roles r ON r.id = u.role_id" + where
                + " ORDER BY u.created_at ASC, u.id ASC" + (p > 0 && size > 0 ? " LIMIT :lim OFFSET :off" : "");
        List<Map<String, Object>> rows = db.rows(sql, Db.p("s", like, "lim", size, "off", (Math.max(p, 1) - 1) * size)).stream().map(this::withRole).toList();
        if (p > 0 && size > 0) return Api.ok("message", "Get all users successfully", "data", rows, "total", total, "page", p, "pageSize", size);
        return Api.ok("message", "Get all users successfully", "data", rows, "total", total);
    }

    @GetMapping("/users/{id}")
    public Map<String, Object> user(HttpServletRequest req, @PathVariable int id) {
        auth.admin(req);
        Map<String, Object> row = db.row("SELECT " + USER_COLUMNS + ", r.id AS rid, r.name AS rname FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.id = :id", "id", id);
        return Api.ok("message", "Get user by id successfully", "data", row == null ? null : withRole(row));
    }

    @PostMapping(value = "/users", consumes = "multipart/form-data")
    public Map<String, Object> createUser(HttpServletRequest req, @RequestParam Map<String, String> f,
                                          @RequestParam(value = "image", required = false) MultipartFile image) {
        auth.admin(req);
        if (blank(f.get("email")) || blank(f.get("first_name")) || blank(f.get("last_name")) || blank(f.get("password"))) {
            throw new ApiException(500, "Create user failed");
        }
        if (db.count("SELECT COUNT(*) FROM users WHERE email = :e", "e", f.get("email")) > 0) throw new ApiException(500, "Email đã được sử dụng");
        int id = db.insert("INSERT INTO users (first_name, last_name, email, password, phone, image, role_id, is_active) VALUES (:fn, :ln, :e, :p, :ph, :i, :r, :a)",
                "fn", f.get("first_name"), "ln", f.get("last_name"), "e", f.get("email"), "p", auth.hash(f.get("password")),
                "ph", blankToNull(f.get("phone")), "i", uploads.save(image), "r", intOrNull(f.get("role_id")), "a", !"false".equals(f.get("is_active")));
        return Api.ok("message", "Create user successfully", "data", db.row("SELECT " + USER_COLUMNS.replace("u.", "") + " FROM users WHERE id = :id", "id", id));
    }

    @PutMapping(value = "/users/{id}", consumes = "multipart/form-data")
    public Map<String, Object> updateUser(HttpServletRequest req, @PathVariable int id, @RequestParam Map<String, String> f,
                                          @RequestParam(value = "image", required = false) MultipartFile image) {
        auth.admin(req);
        Map<String, Object> user = db.row("SELECT * FROM users WHERE id = :id", "id", id);
        if (user == null) throw new ApiException(500, "User không tồn tại");
        String password = (String) user.get("password");
        if (!blank(f.get("password")) && !f.get("password").equals(password)) password = auth.hash(f.get("password"));
        String img = (String) user.get("image");
        String saved = uploads.save(image);
        if (saved != null) {
            uploads.delete(img);
            img = saved;
        }
        db.update("UPDATE users SET first_name = :fn, last_name = :ln, email = :e, password = :p, phone = :ph, image = :i, role_id = :r, is_active = :a, updated_at = :now WHERE id = :id",
                "fn", or(f.get("first_name"), user.get("first_name")), "ln", or(f.get("last_name"), user.get("last_name")),
                "e", or(f.get("email"), user.get("email")), "p", password, "ph", f.containsKey("phone") ? blankToNull(f.get("phone")) : user.get("phone"),
                "i", img, "r", f.containsKey("role_id") ? intOrNull(f.get("role_id")) : user.get("role_id"),
                "a", f.containsKey("is_active") ? !"false".equals(f.get("is_active")) : user.get("is_active"), "now", Instant.now(), "id", id);
        return Api.ok("message", "Update user successfully", "data", db.row("SELECT " + USER_COLUMNS.replace("u.", "") + " FROM users WHERE id = :id", "id", id));
    }

    @DeleteMapping("/users/{id}")
    public Map<String, Object> deleteUser(HttpServletRequest req, @PathVariable int id) {
        auth.admin(req);
        Map<String, Object> user = db.row("SELECT image FROM users WHERE id = :id", "id", id);
        if (user == null) throw ApiException.notFound("Not found user to delete");
        uploads.delete((String) user.get("image"));
        db.update("DELETE FROM users WHERE id = :id", "id", id);
        return Api.ok("message", "Delete user successfully");
    }

    // ================= ROLES =================
    @GetMapping("/roles")
    public Map<String, Object> roles(HttpServletRequest req) {
        auth.admin(req);
        return Api.ok("message", "Roles fetched successfully", "data", db.rows("SELECT * FROM roles ORDER BY id"));
    }

    @GetMapping("/roles/{id}")
    public Map<String, Object> role(HttpServletRequest req, @PathVariable int id) {
        auth.admin(req);
        Map<String, Object> role = db.row("SELECT * FROM roles WHERE id = :id", "id", id);
        if (role == null) throw new ApiException(500, "Role not found");
        return Api.ok("message", "Role fetched successfully", "data", role);
    }

    @PostMapping("/roles")
    public org.springframework.http.ResponseEntity<Map<String, Object>> createRole(HttpServletRequest req, @RequestBody Map<String, Object> body) {
        auth.admin(req);
        int id = db.insert("INSERT INTO roles (code, name) VALUES (:c, :n)", "c", body.get("code"), "n", body.get("name"));
        return org.springframework.http.ResponseEntity.status(201).body(Api.ok("message", "Role created successfully", "data", db.row("SELECT * FROM roles WHERE id = :id", "id", id)));
    }

    @PutMapping("/roles/{id}")
    public Map<String, Object> updateRole(HttpServletRequest req, @PathVariable int id, @RequestBody Map<String, Object> body) {
        auth.admin(req);
        Map<String, Object> role = db.row("SELECT * FROM roles WHERE id = :id", "id", id);
        if (role == null) throw new ApiException(500, "Role not found");
        db.update("UPDATE roles SET code = :c, name = :n, updated_at = :now WHERE id = :id",
                "c", body.getOrDefault("code", role.get("code")), "n", body.getOrDefault("name", role.get("name")), "now", Instant.now(), "id", id);
        return Api.ok("message", "Role updated successfully", "data", db.row("SELECT * FROM roles WHERE id = :id", "id", id));
    }

    @DeleteMapping("/roles/{id}")
    public Map<String, Object> deleteRole(HttpServletRequest req, @PathVariable int id) {
        auth.admin(req);
        if (db.update("DELETE FROM roles WHERE id = :id", "id", id) == 0) throw new ApiException(500, "Role not found");
        return Api.ok("message", "Role deleted successfully");
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    private static String blankToNull(String s) {
        return blank(s) ? null : s;
    }

    private static Integer intOrNull(String s) {
        return blank(s) || "null".equals(s) || "undefined".equals(s) ? null : Api.toInt(s, 0);
    }

    private static Object or(String value, Object fallback) {
        return blank(value) ? fallback : value;
    }
}
