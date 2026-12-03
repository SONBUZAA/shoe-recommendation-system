package com.liutiudiu.shop.db;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.liutiudiu.shop.config.Auth;
import com.liutiudiu.shop.config.Uploads;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;

import java.io.IOException;
import java.util.List;

/**
 * Khi H2 còn trống: tạo vai trò, tài khoản mẫu và 66 sản phẩm (cùng danh mục với bản Node).
 * Mật khẩu mẫu: password123.
 */
@Component
public class Seeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(Seeder.class);
    private static final List<String> SIZES = List.of("38", "39", "40", "41", "42", "43");

    private final Db db;
    private final Auth auth;
    private final Uploads files;
    private final ObjectMapper mapper;

    public Seeder(Db db, Auth auth, Uploads files, ObjectMapper mapper) {
        this.db = db;
        this.auth = auth;
        this.files = files;
        this.mapper = mapper;
    }

    @Override
    public void run(ApplicationArguments args) throws IOException {
        if (db.count("SELECT COUNT(*) FROM roles") == 0) seedUsers();
        seedCatalog();
    }

    private void seedUsers() {
        int admin = db.insert("INSERT INTO roles (code, name) VALUES ('admin', 'Administrator')");
        int user = db.insert("INSERT INTO roles (code, name) VALUES ('user', 'Regular User')");
        String password = auth.hash("password123");
        String sql = "INSERT INTO users (first_name, last_name, email, password, role_id, is_active) VALUES (:f, :l, :e, :p, :r, TRUE)";
        db.insert(sql, "f", "Admin", "l", "Local", "e", "admin@local.test", "p", password, "r", admin);
        db.insert(sql, "f", "User", "l", "Local", "e", "user@local.test", "p", password, "r", user);
        log.info("✔ Đã tạo tài khoản mẫu: admin@local.test / user@local.test (mật khẩu password123)");
    }

    /** Thêm sản phẩm chưa có theo tên, không đụng tới sản phẩm đã sửa trong trang quản trị */
    private void seedCatalog() throws IOException {
        JsonNode products = mapper.readTree(new ClassPathResource("products.json").getInputStream());
        String[] photos = files.dir().toFile().list();
        List<String> names = photos == null ? List.of() : List.of(photos);
        int added = 0;
        for (JsonNode item : products) {
            String brand = item.get("brand").asText();
            String name = item.get("name").asText();
            double price = item.get("price").asDouble();
            String color = item.get("color").asText();
            if (db.count("SELECT COUNT(*) FROM products WHERE name = :n", "n", name) > 0) continue;

            String slug = Uploads.slug(name);
            String photo = names.stream().filter(f -> f.equals("commons-" + slug + ".jpg")).findFirst()
                    .or(() -> names.stream().filter(f -> f.endsWith("-" + slug + ".png") || f.endsWith("-" + slug + ".jpg")).findFirst())
                    .orElse(null);
            if (photo == null) {
                log.warn("Thiếu ảnh cho \"{}\" trong {}, bỏ qua sản phẩm này", slug, files.dir());
                continue;
            }
            int id = db.insert("INSERT INTO products (name, slug, brand, image, description) VALUES (:n, :s, :b, :i, :d)",
                    "n", name, "s", slug, "b", brand, "i", "uploads/" + photo, "d", "Giày " + name + " thuộc hãng " + brand + ".");
            for (String size : SIZES) {
                db.insert("INSERT INTO product_variants (product_id, size, color, price, stock) VALUES (:p, :s, :c, :pr, 20)",
                        "p", id, "s", size, "c", color, "pr", price);
            }
            added++;
        }
        if (added > 0) log.info("✔ Đã thêm {} sản phẩm vào H2", added);
    }
}
