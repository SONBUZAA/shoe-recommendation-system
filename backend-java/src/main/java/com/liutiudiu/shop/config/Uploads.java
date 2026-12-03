package com.liutiudiu.shop.config;

import com.liutiudiu.shop.web.ApiException;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;

import java.nio.file.Path;
import java.text.Normalizer;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ThreadLocalRandom;

/** Lưu và xoá ảnh trong thư mục uploads (dùng chung với bản Node) */
@Component
public class Uploads {
    private final Path dir;
    private static final List<String> TYPES = List.of("image/jpeg", "image/png", "image/jpg");

    public Uploads(@Value("${app.uploads-dir}") String dir) {
        this.dir = Path.of(dir).toAbsolutePath().normalize();
    }

    @PostConstruct
    void init() throws IOException {
        java.nio.file.Files.createDirectories(dir);
    }

    public Path dir() {
        return dir;
    }

    /** Giống generateSlug của Node: chữ thường, bỏ dấu, chỉ giữ chữ số và gạch ngang */
    public static String slug(String text) {
        String s = Normalizer.normalize(text == null ? "" : text, Normalizer.Form.NFD)
                .replaceAll("\\p{M}", "")
                .replace('đ', 'd').replace('Đ', 'D')
                .toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9\\s-]", "")
                .trim()
                .replaceAll("[\\s-]+", "-");
        return s;
    }

    /** Lưu ảnh, trả về đường dẫn tương đối "uploads/ten-file". file rỗng thì trả null. */
    public String save(MultipartFile file) {
        if (file == null || file.isEmpty()) return null;
        if (!TYPES.contains(file.getContentType())) throw new ApiException("Only JPEG/PNG/JPG files are allowed");
        String original = file.getOriginalFilename() == null ? "image.jpg" : file.getOriginalFilename();
        int dot = original.lastIndexOf('.');
        String ext = dot >= 0 ? original.substring(dot).toLowerCase(Locale.ROOT) : ".jpg";
        String base = slug(dot >= 0 ? original.substring(0, dot) : original);
        String random = Long.toString(ThreadLocalRandom.current().nextLong(36L * 36 * 36 * 36 * 36, 36L * 36 * 36 * 36 * 36 * 36), 36);
        String name = LocalDate.now().format(DateTimeFormatter.ofPattern("dd-MM-yyyy")) + "-" + random + "-" + base + ext;
        try {
            file.transferTo(dir.resolve(name));
        } catch (IOException e) {
            throw new ApiException(500, "Không lưu được ảnh");
        }
        return "uploads/" + name;
    }

    /** Xoá ảnh đã lưu (đường dẫn "uploads/..."), bỏ qua nếu không tồn tại hoặc ngoài thư mục uploads */
    public void delete(String relative) {
        if (relative == null || !relative.startsWith("uploads/")) return;
        Path target = dir.resolve(relative.substring("uploads/".length())).normalize();
        if (!target.startsWith(dir)) return;
        try {
            java.nio.file.Files.deleteIfExists(target);
        } catch (IOException ignored) {
            // ảnh không xoá được thì bỏ qua, không làm hỏng thao tác chính
        }
    }
}
