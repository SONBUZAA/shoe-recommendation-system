package com.liutiudiu.shop.web;

import com.liutiudiu.shop.config.Auth;
import com.liutiudiu.shop.config.Uploads;
import com.liutiudiu.shop.db.Db;
import com.liutiudiu.shop.service.Promotions;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
public class ProductController {
    private final Db db;
    private final Auth auth;
    private final Uploads uploads;
    private final Promotions promos;

    public ProductController(Db db, Auth auth, Uploads uploads, Promotions promos) {
        this.db = db;
        this.auth = auth;
        this.uploads = uploads;
        this.promos = promos;
    }

    // ================= CÔNG KHAI =================
    /** Danh sách sản phẩm cho trang chủ/cửa hàng: giá thấp nhất, màu, tồn kho */
    @GetMapping("/products/variants")
    public Map<String, Object> home(@RequestParam(defaultValue = "1") String page, @RequestParam(defaultValue = "8") String pageSize,
                                    @RequestParam(required = false) String search, @RequestParam(required = false) String brand) {
        int p = Math.max(Api.toInt(page, 1), 1);
        int size = Math.min(Math.max(Api.toInt(pageSize, 8), 1), 48);

        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> params = new ArrayList<>();
        if (brand != null && !brand.isBlank()) { where.append(" AND brand = :brand"); params.add("brand"); params.add(brand); }
        if (search != null && !search.isBlank()) { where.append(" AND name LIKE :search"); params.add("search"); params.add("%" + search + "%"); }
        params.add("lim"); params.add(size);
        params.add("off"); params.add((p - 1) * size);

        long total = db.count("SELECT COUNT(*) FROM products" + where, params.toArray());
        List<Map<String, Object>> products = db.rows("SELECT * FROM products" + where + " ORDER BY created_at DESC, id ASC LIMIT :lim OFFSET :off", params.toArray());
        Map<Integer, List<Map<String, Object>>> variants = variantsOf(products);

        List<Map<String, Object>> data = new ArrayList<>();
        for (Map<String, Object> product : products) {
            List<Map<String, Object>> vs = variants.getOrDefault((Integer) product.get("id"), List.of());
            Map<String, Object> out = new LinkedHashMap<>();
            for (String key : List.of("id", "name", "brand", "description", "image", "slug", "createdAt")) out.put(key, product.get(key));
            out.putAll(promos.priceRange((String) product.get("slug"), (String) product.get("brand"),
                    vs.stream().map(v -> (Number) v.get("price")).toList()));
            out.put("totalStock", vs.stream().mapToInt(v -> ((Number) v.get("stock")).intValue()).sum());
            out.put("colors", vs.stream().map(v -> v.get("color")).distinct().toList());
            data.add(out);
        }
        return Api.ok("data", data, "total", total);
    }

    private Map<Integer, List<Map<String, Object>>> variantsOf(List<Map<String, Object>> products) {
        if (products.isEmpty()) return Map.of();
        List<Integer> ids = products.stream().map(x -> (Integer) x.get("id")).toList();
        return db.rows("SELECT id, product_id, size, color, price, stock FROM product_variants WHERE product_id IN (" + Db.inList(ids) + ") ORDER BY id")
                .stream().collect(Collectors.groupingBy(v -> (Integer) v.get("product_id"), LinkedHashMap::new, Collectors.toList()));
    }

    @GetMapping("/products/brands")
    public Map<String, Object> brands() {
        Map<String, Map<String, Object>> brands = new LinkedHashMap<>();
        for (Map<String, Object> row : db.rows("SELECT brand, image FROM products ORDER BY id ASC")) {
            String brand = (String) row.get("brand");
            if (brand == null) continue;
            String image = (String) row.get("image");
            Map<String, Object> entry = brands.computeIfAbsent(brand, b -> new LinkedHashMap<>(Map.of("name", b, "count", 0, "image", image == null ? "" : image)));
            entry.put("count", (Integer) entry.get("count") + 1);
            // Ưu tiên ảnh chụp thật làm ảnh đại diện hãng
            String current = (String) entry.get("image");
            if (current.endsWith(".svg") && image != null && !image.endsWith(".svg")) entry.put("image", image);
        }
        return Api.ok("data", new ArrayList<>(brands.values()));
    }

    @GetMapping("/products/detail/{slug}")
    public Map<String, Object> detail(@PathVariable String slug) {
        Map<String, Object> product = db.row("SELECT * FROM products WHERE slug = :s", "s", slug);
        if (product == null) throw ApiException.notFound("Không tìm thấy sản phẩm");
        List<Map<String, Object>> variants = new ArrayList<>();
        for (Map<String, Object> v : db.rows("SELECT id, size, color, price, stock FROM product_variants WHERE product_id = :p ORDER BY id", "p", product.get("id"))) {
            Map<String, Object> out = new LinkedHashMap<>(v);
            out.putAll(promos.priceFor(slug, (String) product.get("brand"), (Number) v.get("price")));
            variants.add(out);
        }
        Map<String, Object> data = new LinkedHashMap<>(product);
        data.put("variants", variants);
        return Api.ok("data", data);
    }

    // ================= QUẢN TRỊ SẢN PHẨM =================
    @GetMapping("/products")
    public Map<String, Object> list(@RequestParam(required = false) String page, @RequestParam(required = false) String pageSize, @RequestParam(required = false) String search) {
        int p = Api.toInt(page, 0), size = Api.toInt(pageSize, 0);
        String where = search == null || search.isBlank() ? "" : " WHERE name LIKE :s";
        String like = "%" + search + "%";
        long total = db.count("SELECT COUNT(*) FROM products" + where, "s", like);
        String sql = "SELECT * FROM products" + where + " ORDER BY created_at ASC, id ASC" + (p > 0 && size > 0 ? " LIMIT :lim OFFSET :off" : "");
        var rows = db.rows(sql, Db.p("s", like, "lim", size, "off", (Math.max(p, 1) - 1) * size));
        if (p > 0 && size > 0) return Api.ok("message", "Get all products successfully", "data", rows, "total", total, "page", p, "pageSize", size);
        return Api.ok("message", "Get all products successfully", "data", rows, "total", total);
    }

    @GetMapping("/products/{id}")
    public Map<String, Object> one(@PathVariable int id) {
        Map<String, Object> product = db.row("SELECT * FROM products WHERE id = :id", "id", id);
        if (product == null) throw new ApiException(500, "Product not found");
        return Api.ok("message", "Get product by id successfully", "data", product);
    }

    @PostMapping(value = "/products", consumes = "multipart/form-data")
    public Map<String, Object> create(HttpServletRequest req, @RequestParam Map<String, String> f,
                                      @RequestParam(value = "image", required = false) MultipartFile image) {
        auth.admin(req);
        String name = f.get("name");
        if (name == null || name.isBlank()) throw new ApiException(500, "Create product failed");
        if (db.count("SELECT COUNT(*) FROM products WHERE name = :n", "n", name) > 0) throw new ApiException(500, "Tên sản phẩm đã tồn tại");
        int id = db.insert("INSERT INTO products (name, slug, brand, image, description) VALUES (:n, :s, :b, :i, :d)",
                "n", name, "s", Uploads.slug(name), "b", emptyToNull(f.get("brand")), "i", uploads.save(image), "d", f.get("description"));
        return Api.ok("message", "Create product successfully", "data", db.row("SELECT * FROM products WHERE id = :id", "id", id));
    }

    @PutMapping(value = "/products/{id}", consumes = "multipart/form-data")
    public Map<String, Object> update(HttpServletRequest req, @PathVariable int id, @RequestParam Map<String, String> f,
                                      @RequestParam(value = "image", required = false) MultipartFile image) {
        auth.admin(req);
        Map<String, Object> product = db.row("SELECT * FROM products WHERE id = :id", "id", id);
        if (product == null) throw new ApiException(500, "Product không tồn tại");
        String img = (String) product.get("image");
        String saved = uploads.save(image);
        if (saved != null) {
            uploads.delete(img);
            img = saved;
        }
        String name = f.get("name") == null || f.get("name").isBlank() ? (String) product.get("name") : f.get("name");
        String slug = name.equals(product.get("name")) ? (String) product.get("slug") : Uploads.slug(name);
        db.update("UPDATE products SET name = :n, slug = :s, brand = :b, image = :i, description = :d, updated_at = :now WHERE id = :id",
                "n", name, "s", slug, "b", f.containsKey("brand") ? emptyToNull(f.get("brand")) : product.get("brand"),
                "i", img, "d", f.containsKey("description") ? f.get("description") : product.get("description"), "now", Instant.now(), "id", id);
        return Api.ok("message", "Update product successfully", "data", db.row("SELECT * FROM products WHERE id = :id", "id", id));
    }

    @DeleteMapping("/products/{id}")
    public Map<String, Object> delete(HttpServletRequest req, @PathVariable int id) {
        auth.admin(req);
        Map<String, Object> product = db.row("SELECT image FROM products WHERE id = :id", "id", id);
        if (product == null) throw ApiException.notFound("Not found product to delete");
        uploads.delete((String) product.get("image"));
        db.update("DELETE FROM products WHERE id = :id", "id", id);
        return Api.ok("message", "Delete product successfully");
    }

    // ================= BIẾN THỂ =================
    @GetMapping("/product-variants")
    public Map<String, Object> variants(@RequestParam(required = false) String page, @RequestParam(required = false) String pageSize,
                                        @RequestParam(required = false) String product_id) {
        int p = Api.toInt(page, 0), size = Api.toInt(pageSize, 0);
        String where = product_id == null || product_id.isBlank() ? "" : " WHERE v.product_id = :pid";
        long total = db.count("SELECT COUNT(*) FROM product_variants v" + where, "pid", Api.toInt(product_id, 0));
        String sql = "SELECT v.*, p.id AS pid2, p.name AS pname FROM product_variants v JOIN products p ON p.id = v.product_id" + where
                + " ORDER BY v.id ASC" + (p > 0 && size > 0 ? " LIMIT :lim OFFSET :off" : "");
        var rows = db.rows(sql, Db.p("pid", Api.toInt(product_id, 0), "lim", size, "off", (Math.max(p, 1) - 1) * size)).stream().map(this::withProduct).toList();
        if (p > 0 && size > 0) return Api.ok("message", "Get all product variants successfully", "data", rows, "total", total, "page", p, "pageSize", size);
        return Api.ok("message", "Get all product variants successfully", "data", rows, "total", total);
    }

    private Map<String, Object> withProduct(Map<String, Object> row) {
        Map<String, Object> out = new LinkedHashMap<>(row);
        Object id = out.remove("pid2"), name = out.remove("pname");
        out.put("product", Map.of("id", id, "name", name));
        return out;
    }

    @GetMapping("/product-variants/{id}")
    public Map<String, Object> variant(@PathVariable int id) {
        Map<String, Object> row = db.row("SELECT v.*, p.id AS pid2, p.name AS pname FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = :id", "id", id);
        if (row == null) throw new ApiException(500, "Product variant not found");
        return Api.ok("message", "Get product variant successfully", "data", withProduct(row));
    }

    @PostMapping("/product-variants")
    public Map<String, Object> createVariant(HttpServletRequest req, @RequestBody Map<String, Object> b) {
        auth.admin(req);
        if (b.get("product_id") == null || b.get("size") == null || b.get("color") == null || b.get("price") == null) {
            throw new ApiException(500, "Create product variant failed");
        }
        int id = db.insert("INSERT INTO product_variants (product_id, size, color, price, stock) VALUES (:p, :s, :c, :pr, :st)",
                "p", Api.toInt(b.get("product_id"), 0), "s", String.valueOf(b.get("size")), "c", String.valueOf(b.get("color")),
                "pr", Double.parseDouble(String.valueOf(b.get("price"))), "st", Api.toInt(b.get("stock"), 0));
        return Api.ok("message", "Create product variant successfully", "data", db.row("SELECT * FROM product_variants WHERE id = :id", "id", id));
    }

    @PutMapping("/product-variants/{id}")
    public Map<String, Object> updateVariant(HttpServletRequest req, @PathVariable int id, @RequestBody Map<String, Object> b) {
        auth.admin(req);
        Map<String, Object> v = db.row("SELECT * FROM product_variants WHERE id = :id", "id", id);
        if (v == null) throw new ApiException(500, "Product variant not found");
        db.update("UPDATE product_variants SET product_id = :p, size = :s, color = :c, price = :pr, stock = :st, updated_at = :now WHERE id = :id",
                "p", b.containsKey("product_id") ? Api.toInt(b.get("product_id"), 0) : v.get("product_id"),
                "s", b.containsKey("size") ? String.valueOf(b.get("size")) : v.get("size"),
                "c", b.containsKey("color") ? String.valueOf(b.get("color")) : v.get("color"),
                "pr", b.containsKey("price") ? Double.parseDouble(String.valueOf(b.get("price"))) : v.get("price"),
                "st", b.containsKey("stock") ? Api.toInt(b.get("stock"), 0) : v.get("stock"), "now", Instant.now(), "id", id);
        return Api.ok("message", "Update product variant successfully", "data", db.row("SELECT * FROM product_variants WHERE id = :id", "id", id));
    }

    @DeleteMapping("/product-variants/{id}")
    public Map<String, Object> deleteVariant(HttpServletRequest req, @PathVariable int id) {
        auth.admin(req);
        if (db.update("DELETE FROM product_variants WHERE id = :id", "id", id) == 0) throw ApiException.notFound("Product variant not found");
        return Api.ok("message", "Delete product variant successfully");
    }

    // ================= KHUYẾN MÃI =================
    @GetMapping("/promotions")
    public Map<String, Object> promotions() {
        Promotions.Campaign active = promos.active();
        List<Map<String, Object>> products = new ArrayList<>();
        if (active != null) {
            List<Map<String, Object>> rows = db.rows("SELECT id, name, brand, slug, image FROM products ORDER BY id");
            Map<Integer, List<Map<String, Object>>> variants = variantsOf(rows);
            for (Map<String, Object> product : rows) {
                List<Map<String, Object>> vs = variants.getOrDefault((Integer) product.get("id"), List.of());
                if (vs.stream().noneMatch(v -> ((Number) v.get("stock")).intValue() > 0)) continue;
                Map<String, Object> out = new LinkedHashMap<>(product);
                out.putAll(promos.priceRange((String) product.get("slug"), (String) product.get("brand"), vs.stream().map(v -> (Number) v.get("price")).toList()));
                if (((Number) out.get("discountPercent")).intValue() > 0) products.add(out);
            }
            products.sort((a, b) -> ((Number) b.get("discountPercent")).intValue() - ((Number) a.get("discountPercent")).intValue());
        }
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("active", promos.publicInfo(active));
        data.put("next", promos.publicInfo(promos.next()));
        data.put("products", products);
        return Api.ok("data", data);
    }

    private static String emptyToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }
}
