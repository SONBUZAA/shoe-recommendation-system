package com.liutiudiu.shop.service;

import com.liutiudiu.shop.config.Auth;
import com.liutiudiu.shop.config.Uploads;
import com.liutiudiu.shop.db.Db;
import com.liutiudiu.shop.web.ApiException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.security.MessageDigest;
import java.security.SecureRandom;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class AuthService {
    private static final long CODE_TTL_MS = 15 * 60 * 1000;
    private static final long RESEND_MS = 60 * 1000;
    private static final int MAX_TRIES = 5;

    private record ResetCode(String hash, long expires, long sentAt, int tries) {
        ResetCode wrong() { return new ResetCode(hash, expires, sentAt, tries + 1); }
    }

    private final Db db;
    private final Auth auth;
    private final Uploads uploads;
    private final MailService mail;
    private final boolean production;
    private final Map<String, ResetCode> codes = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();

    public AuthService(Db db, Auth auth, Uploads uploads, MailService mail, @Value("${app.production:false}") boolean production) {
        this.db = db;
        this.auth = auth;
        this.uploads = uploads;
        this.mail = mail;
        this.production = production;
    }

    private Map<String, Object> publicUser(int id) {
        Map<String, Object> u = db.row("SELECT u.*, r.id AS rid, r.name AS rname, r.code AS rcode FROM users u LEFT JOIN roles r ON r.id = u.role_id WHERE u.id = :id", "id", id);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", u.get("id"));
        out.put("firstname", u.get("first_name"));
        out.put("lastname", u.get("last_name"));
        out.put("email", u.get("email"));
        out.put("phone", u.get("phone"));
        out.put("role", u.get("rid") == null ? null : Map.of("id", u.get("rid"), "name", u.get("rname"), "code", u.get("rcode")));
        out.put("image", u.get("image"));
        return out;
    }

    // ================= LOGIN =================
    public Map<String, Object> login(String email, String password) {
        Map<String, Object> user = db.row("SELECT id, password, is_active FROM users WHERE email = :e", "e", email);
        if (user == null) throw new ApiException(401, "Email hoặc mật khẩu không đúng");
        if (!Boolean.TRUE.equals(user.get("is_active"))) throw new ApiException(401, "Tài khoản đã bị khóa");
        if (!auth.matches(password, (String) user.get("password"))) throw new ApiException(401, "Email hoặc mật khẩu không đúng");
        int id = (Integer) user.get("id");
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("token", auth.token(id));
        out.put("user", publicUser(id));
        return out;
    }

    // ================= REGISTER =================
    public Map<String, Object> register(Map<String, Object> body) {
        String first = str(body.get("first_name")), last = str(body.get("last_name")), email = str(body.get("email")), password = str(body.get("password"));
        if (first.isBlank() || last.isBlank() || email.isBlank() || password.isBlank()) throw new ApiException("Vui lòng nhập đầy đủ thông tin");
        if (password.length() < 6) throw new ApiException("Mật khẩu phải từ 6 ký tự");
        if (db.count("SELECT COUNT(*) FROM users WHERE email = :e", "e", email) > 0) throw new ApiException("Email đã được sử dụng");
        // Tài khoản tự đăng ký luôn là khách hàng
        Map<String, Object> role = db.row("SELECT id FROM roles WHERE code = 'user'");
        if (role == null) throw new ApiException("Chưa khởi tạo vai trò người dùng");
        int id = db.insert("INSERT INTO users (first_name, last_name, email, password, role_id, is_active) VALUES (:f, :l, :e, :p, :r, TRUE)",
                "f", first, "l", last, "e", email, "p", auth.hash(password), "r", role.get("id"));
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", id);
        out.put("firstname", first);
        out.put("lastname", last);
        out.put("email", email);
        return out;
    }

    // ================= PROFILE =================
    public Map<String, Object> updateProfile(int id, Map<String, String> data, MultipartFile file) {
        Map<String, Object> user = db.row("SELECT * FROM users WHERE id = :id", "id", id);
        if (user == null) throw new ApiException("Người dùng không tồn tại");

        String newHash = null;
        String newPassword = data.get("newPassword");
        if (newPassword != null && !newPassword.isEmpty()) {
            String old = data.get("oldPassword");
            if (old == null || old.isEmpty()) throw new ApiException("Vui lòng nhập mật khẩu cũ");
            if (!auth.matches(old, (String) user.get("password"))) throw new ApiException("Mật khẩu cũ không chính xác");
            newHash = auth.hash(newPassword);
        }
        String image = (String) user.get("image");
        String saved = uploads.save(file);
        if (saved != null) {
            uploads.delete(image);
            image = saved;
        }
        String firstname = data.get("firstname"), lastname = data.get("lastname");
        db.update("UPDATE users SET first_name = :f, last_name = :l, phone = :ph, image = :i, password = :pw, updated_at = :now WHERE id = :id",
                "f", firstname != null && !firstname.isEmpty() ? firstname : user.get("first_name"),
                "l", lastname != null && !lastname.isEmpty() ? lastname : user.get("last_name"),
                "ph", data.get("phone") != null ? data.get("phone") : user.get("phone"),
                "i", image, "pw", newHash != null ? newHash : user.get("password"), "now", Instant.now(), "id", id);
        return publicUser(id);
    }

    // ================= QUÊN MẬT KHẨU =================
    private static String sha(String s) {
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(s.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    public Map<String, Object> requestReset(String rawEmail) {
        String email = rawEmail == null ? "" : rawEmail.trim().toLowerCase();
        if (email.isEmpty()) throw new ApiException("Vui lòng nhập email");
        if (!mail.enabled() && production) throw new ApiException("Cửa hàng chưa cấu hình gửi email, vui lòng liên hệ quản trị viên");

        ResetCode old = codes.get(email);
        if (old != null && System.currentTimeMillis() - old.sentAt() < RESEND_MS) {
            throw new ApiException("Bạn vừa yêu cầu mã, vui lòng đợi 1 phút rồi thử lại");
        }
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("message", "Nếu email đã đăng ký, mã xác nhận sẽ được gửi tới hộp thư trong ít phút.");

        Map<String, Object> user = db.row("SELECT id, is_active FROM users WHERE LOWER(email) = :e", "e", email);
        // Không cho biết email có tồn tại hay không
        if (user == null || !Boolean.TRUE.equals(user.get("is_active"))) return result;

        String code = String.format("%06d", random.nextInt(1_000_000));
        long now = System.currentTimeMillis();
        codes.put(email, new ResetCode(sha(code), now + CODE_TTL_MS, now, 0));

        if (mail.enabled()) {
            mail.send(email, "Mã đặt lại mật khẩu LIU TIU DIU",
                    "Mã đặt lại mật khẩu của bạn là " + code + ". Mã có hiệu lực trong 15 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.",
                    "<p>Mã đặt lại mật khẩu của bạn là:</p><p style=\"font-size:28px;font-weight:700;letter-spacing:6px\">" + code
                            + "</p><p>Mã có hiệu lực trong 15 phút. Nếu bạn không yêu cầu, hãy bỏ qua email này.</p>");
        } else {
            result.put("devCode", code);
            result.put("message", "Chế độ thử trên máy (chưa cấu hình email): mã xác nhận hiện ngay bên dưới.");
        }
        return result;
    }

    public Map<String, Object> resetPassword(String rawEmail, String code, String newPassword) {
        String email = rawEmail == null ? "" : rawEmail.trim().toLowerCase();
        if (email.isEmpty() || code == null || code.isBlank() || newPassword == null || newPassword.isEmpty()) {
            throw new ApiException("Vui lòng nhập đủ email, mã và mật khẩu mới");
        }
        if (newPassword.length() < 6) throw new ApiException("Mật khẩu phải từ 6 ký tự");

        ResetCode entry = codes.get(email);
        if (entry == null || entry.expires() < System.currentTimeMillis()) {
            codes.remove(email);
            throw new ApiException("Mã đã hết hạn hoặc không tồn tại, vui lòng gửi lại mã");
        }
        if (!entry.hash().equals(sha(code.trim()))) {
            ResetCode next = entry.wrong();
            if (next.tries() >= MAX_TRIES) {
                codes.remove(email);
                throw new ApiException("Sai mã quá nhiều lần, vui lòng gửi lại mã mới");
            }
            codes.put(email, next);
            throw new ApiException("Mã không đúng, còn " + (MAX_TRIES - next.tries()) + " lần thử");
        }
        int changed = db.update("UPDATE users SET password = :p, updated_at = :now WHERE LOWER(email) = :e", "p", auth.hash(newPassword), "now", Instant.now(), "e", email);
        if (changed == 0) throw new ApiException("Tài khoản không tồn tại");
        codes.remove(email);
        return Map.of("message", "Đặt lại mật khẩu thành công, mời bạn đăng nhập");
    }

    private static String str(Object value) {
        return value == null ? "" : String.valueOf(value).trim();
    }
}
