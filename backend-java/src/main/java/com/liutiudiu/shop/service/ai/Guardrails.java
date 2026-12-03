package com.liutiudiu.shop.service.ai;

import java.text.Normalizer;
import java.util.*;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/** Model nhỏ hay bịa, nên những chỗ cần đúng được xử lý bằng code. */
public final class Guardrails {
    private Guardrails() {}

    private record Policy(Pattern test, String answer) {}

    // Chỉ gồm những gì web đang công bố. Đổi chính sách trên giao diện thì sửa cả ở đây.
    private static final List<Policy> POLICIES = List.of(
            new Policy(Pattern.compile("doi tra|doi size|doi hang|tra hang|hoan tien"), "Cửa hàng đổi size trong 7 ngày."),
            new Policy(Pattern.compile("bao hanh"), "Giày được bảo hành 12 tháng."),
            new Policy(Pattern.compile("giao hang|van chuyen|phi ship|\\bship\\b"), "Miễn phí giao hàng cho đơn từ 2 triệu đồng."),
            new Policy(Pattern.compile("thanh toan|tra gop|chuyen khoan|\\bcod\\b|vnpay"), "Bạn có thể trả tiền khi nhận hàng (COD) hoặc thanh toán qua VNPAY."),
            new Policy(Pattern.compile("dia chi|cua hang o dau|gio mo cua|hotline|so dien thoai"), "Mình chưa có thông tin về địa chỉ, giờ mở cửa hay số điện thoại."));

    /** Câu trả lời cố định cho câu hỏi chính sách, null nếu không phải câu hỏi chính sách */
    public static String policyAnswer(String question) {
        String text = Filters.plain(question);
        List<String> found = POLICIES.stream().filter(p -> p.test().matcher(text).find()).map(Policy::answer).toList();
        return found.isEmpty() ? null : String.join(" ", found) + " Chi tiết khác ngoài thông tin này mình chưa có.";
    }

    // Những điều chỉ được viết khi người bán đã ghi trong GHI CHÚ
    private static final List<String> CLAIMS = List.of("chất liệu", "da thật", "da lộn", "vải", "lưới", "mesh", "canvas", "cao su", "đệm", "foam", "công nghệ",
            "sản xuất", "xuất xứ", "chống nước", "chống trượt", "bám", "thoáng khí", "giảm đau", "giảm chấn", "bảo hành", "giá", "khuyến mãi", "chính hãng");
    private static final Pattern FOREIGN_SCRIPT = Pattern.compile("[\\u3040-\\u30FF\\u3400-\\u9FFF\\uAC00-\\uD7AF\\u0400-\\u04FF\\u0E00-\\u0E7F]");

    private static boolean hasPhrase(String text, String phrase) {
        return Pattern.compile("(^|[^\\p{L}])" + Pattern.quote(phrase) + "($|[^\\p{L}])").matcher(text).find();
    }

    /** Bỏ những câu nói điều người bán không cung cấp hoặc lẫn chữ nước ngoài */
    public static String cleanDescription(String text, String notes) {
        String source = Normalizer.normalize(notes == null ? "" : notes.toLowerCase(Locale.ROOT), Normalizer.Form.NFC);
        String cleaned = String.valueOf(text).replaceFirst("(?i)^\\s*mô tả( sản phẩm)?\\s*:\\s*", "");
        return Arrays.stream(cleaned.split("(?<=[.!?])\\s+"))
                .filter(sentence -> {
                    String lower = Normalizer.normalize(sentence.toLowerCase(Locale.ROOT), Normalizer.Form.NFC);
                    return !FOREIGN_SCRIPT.matcher(sentence).find()
                            && CLAIMS.stream().allMatch(claim -> !hasPhrase(lower, claim) || source.contains(claim));
                })
                .collect(Collectors.joining(" ")).trim();
    }

    // Từ quá chung, không đủ để xác định một dòng giày
    private static final Set<String> GENERIC = Set.of("giay", "doi", "air", "low", "high", "mid", "classic", "retro", "one", "cloud", "pro", "max", "gel", "wave", "running", "runner", "boost");

    /** Tìm tên dòng giày khách gõ (ví dụ "samba", "air force") trong tên sản phẩm */
    public static String modelFromQuery(String query, List<String> productNames, List<String> brandNames) {
        List<String> words = Arrays.stream(Filters.plain(query).split("[^a-z0-9]+")).filter(w -> !w.isEmpty()).toList();
        // Cả tên hãng và từng từ trong tên hãng (new, balance)
        Set<String> brands = new HashSet<>();
        for (String b : brandNames) {
            brands.add(Filters.plain(b));
            for (String part : Filters.plain(b).split("[^a-z0-9]+")) brands.add(part);
        }
        List<String> names = productNames.stream().map(n -> " " + Filters.plain(n).replaceAll("[^a-z0-9]+", " ") + " ").toList();
        for (int size = 3; size >= 1; size--) {
            for (int i = 0; i + size <= words.size(); i++) {
                List<String> slice = words.subList(i, i + size);
                String phrase = String.join(" ", slice);
                if (brands.contains(phrase)) continue;
                if (size == 1 && (phrase.length() < 4 || GENERIC.contains(phrase) || phrase.matches("\\d+"))) continue;
                // Cụm nhiều từ phải có ít nhất một từ riêng
                if (size > 1 && slice.stream().allMatch(w -> brands.contains(w) || w.matches("\\d+"))) continue;
                String needle = " " + phrase + " ";
                if (names.stream().anyMatch(n -> n.contains(needle))) return phrase;
            }
        }
        return null;
    }
}
