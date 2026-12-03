package com.liutiudiu.shop.service.ai;

import java.text.Normalizer;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** Đọc điều kiện lọc từ câu tiếng Việt. Giá tính theo nghìn đồng như trong database. */
public final class Filters {
    private Filters() {}

    public static final Map<String, List<String>> BRAND_WORDS = new LinkedHashMap<>();
    static {
        BRAND_WORDS.put("Nike", List.of("nike", "jordan"));
        BRAND_WORDS.put("Adidas", List.of("adidas", "yeezy", "ba soc", "3 soc"));
        BRAND_WORDS.put("Vans", List.of("vans"));
        BRAND_WORDS.put("Converse", List.of("converse", "chuck"));
        BRAND_WORDS.put("Puma", List.of("puma"));
        BRAND_WORDS.put("New Balance", List.of("new balance", "nb"));
        BRAND_WORDS.put("Asics", List.of("asics"));
        BRAND_WORDS.put("Onitsuka Tiger", List.of("onitsuka"));
        BRAND_WORDS.put("Reebok", List.of("reebok"));
        BRAND_WORDS.put("Saucony", List.of("saucony"));
        BRAND_WORDS.put("Hoka", List.of("hoka"));
        BRAND_WORDS.put("On", List.of("on cloud", "on running"));
        BRAND_WORDS.put("Salomon", List.of("salomon"));
        BRAND_WORDS.put("Brooks", List.of("brooks"));
        BRAND_WORDS.put("Mizuno", List.of("mizuno"));
        BRAND_WORDS.put("Timberland", List.of("timberland"));
        BRAND_WORDS.put("Dr. Martens", List.of("martens", "dr martens"));
        BRAND_WORDS.put("Birkenstock", List.of("birkenstock"));
        BRAND_WORDS.put("Diadora", List.of("diadora"));
        BRAND_WORDS.put("Karhu", List.of("karhu"));
        BRAND_WORDS.put("Balenciaga", List.of("balenciaga"));
        BRAND_WORDS.put("Skechers", List.of("skechers"));
    }
    public static final List<String> BRANDS = new ArrayList<>(BRAND_WORDS.keySet());

    // So khớp có dấu để "đỏ" không bị nhầm với "đồ", "be" với "bé"
    private static final Map<String, List<String>> COLOR_WORDS = new LinkedHashMap<>();
    static {
        COLOR_WORDS.put("đen", List.of("đen", "màu den"));
        COLOR_WORDS.put("trắng", List.of("trắng", "màu trang"));
        COLOR_WORDS.put("kem", List.of("kem", "màu sữa"));
        COLOR_WORDS.put("be", List.of("màu be", "beige"));
        COLOR_WORDS.put("đỏ", List.of("đỏ", "màu do"));
        COLOR_WORDS.put("xanh lá", List.of("xanh lá", "xanh rêu"));
        COLOR_WORDS.put("xanh dương", List.of("xanh dương", "xanh navy", "navy", "xanh biển", "xanh da trời"));
        COLOR_WORDS.put("xanh", List.of("xanh"));
        COLOR_WORDS.put("xám", List.of("xám", "màu ghi"));
        COLOR_WORDS.put("nâu", List.of("nâu"));
        COLOR_WORDS.put("hồng", List.of("hồng"));
        COLOR_WORDS.put("vàng", List.of("vàng"));
    }

    /** Chữ thường, bỏ dấu, đ -> d */
    public static String plain(String text) {
        return Normalizer.normalize(text.toLowerCase(Locale.ROOT), Normalizer.Form.NFD).replaceAll("\\p{M}", "").replace('đ', 'd');
    }

    static boolean hasWord(String text, String word) {
        return Pattern.compile("(^|[^\\p{L}\\p{N}])" + Pattern.quote(word) + "($|[^\\p{L}\\p{N}])").matcher(text).find();
    }

    private static final String MONEY = "(\\d+(?:[.,]\\d+)*)\\s*(trieu|tr|cu|nghin|ngan|k|dong|vnd|d)?(?![a-z])(\\s*ruoi|\\d)?";
    private static final Pattern RANGE = Pattern.compile(MONEY + "\\s*(?:-|den|toi)\\s*" + MONEY);
    private static final Pattern AROUND_TAIL = Pattern.compile(MONEY + "\\s*(?:do lai|tro xuong)");

    /** parseFloat của JavaScript: lấy phần số đứng đầu chuỗi */
    private static double parseFloat(String s) {
        Matcher m = Pattern.compile("^\\d+(?:\\.\\d+)?").matcher(s);
        return m.find() ? Double.parseDouble(m.group()) : Double.NaN;
    }

    /** "2 triệu", "1tr5", "1,5 triệu", "800k", "2.000.000" -> nghìn đồng; null nếu không phải giá */
    static Integer toThousands(String number, String unit, String tail) {
        if (number == null) return null;
        if (unit != null && List.of("trieu", "tr", "cu").contains(unit)) {
            double value = parseFloat(number.replaceFirst(",", "."));
            if (tail != null && !tail.isEmpty()) value += tail.contains("ruoi") ? 0.5 : Double.parseDouble(tail) / 10;
            return (int) Math.round(value * 1000);
        }
        double digits = Double.parseDouble(number.replaceAll("[.,]", ""));
        if (unit != null && List.of("nghin", "ngan", "k").contains(unit)) return (int) digits;
        return digits >= 100000 ? (int) Math.round(digits / 1000) : null; // số trần chỉ là giá khi đủ lớn
    }

    private static String trim(String s) {
        return s == null ? null : s.trim();
    }

    private static Integer find(String text, String prefix) {
        Matcher m = Pattern.compile("(?:" + prefix + ")\\s*" + MONEY).matcher(text);
        return m.find() ? toThousands(m.group(1), m.group(2), trim(m.group(3))) : null;
    }

    private static Map<String, Object> parsePrice(String text) {
        Map<String, Object> out = new LinkedHashMap<>();
        Matcher range = RANGE.matcher(text);
        if (range.find()) {
            Integer min = toThousands(range.group(1), range.group(2) != null ? range.group(2) : range.group(5), trim(range.group(3)));
            Integer max = toThousands(range.group(4), range.group(5), trim(range.group(6)));
            if (min != null && min != 0 && max != null && max != 0) {
                out.put("minPrice", min);
                out.put("maxPrice", max);
                return out;
            }
        }
        Integer max = find(text, "duoi|khong qua|toi da|re hon|it hon|<");
        if (max == null || max == 0) {
            Matcher m = AROUND_TAIL.matcher(text);
            max = m.find() ? toThousands(m.group(1), m.group(2), trim(m.group(3))) : null;
        }
        if (max != null && max != 0) {
            out.put("maxPrice", max);
            return out;
        }
        Integer min = find(text, "tren|hon|toi thieu|>");
        if (min != null && min != 0) {
            out.put("minPrice", min);
            return out;
        }
        Integer around = find(text, "tam|khoang|co gia|gia");
        if (around != null && around != 0) {
            out.put("minPrice", (int) Math.round(around * 0.8));
            out.put("maxPrice", (int) Math.round(around * 1.2));
        }
        return out;
    }

    // Công thức giống SizeAdvisor ở frontend
    private static int sizeFromFootLength(double cm) {
        return (int) Math.round((cm + 1.5) * 1.5);
    }

    private static final Pattern SIZE = Pattern.compile("(?:size|co|sai)\\s*(3[5-9]|4[0-8])(?![\\d.,]|\\s*(?:trieu|tr|k)(?![a-z]))");
    private static final Pattern FOOT = Pattern.compile("(?<![\\d.,])(2\\d(?:[.,]\\d)?|3[0-2])\\s*(?:cm|phan)(?![a-z])");
    private static final Pattern SALE = Pattern.compile("giam gia|khuyen mai|sale|black friday|uu dai");

    /** Điều kiện lọc trong một câu. Chỉ có khoá nào thực sự tìm thấy. */
    public static Map<String, Object> parse(String query) {
        String lower = Normalizer.normalize(String.valueOf(query).toLowerCase(Locale.ROOT), Normalizer.Form.NFC);
        String text = plain(lower);
        Map<String, Object> filters = parsePrice(text);

        List<String> brands = BRAND_WORDS.entrySet().stream()
                .filter(e -> e.getValue().stream().anyMatch(w -> hasWord(text, w))).map(Map.Entry::getKey).toList();
        if (!brands.isEmpty()) filters.put("brands", brands);

        List<String> colors = new ArrayList<>(COLOR_WORDS.entrySet().stream()
                .filter(e -> e.getValue().stream().anyMatch(w -> hasWord(lower, w))).map(Map.Entry::getKey).toList());
        if (colors.stream().anyMatch(c -> c.startsWith("xanh "))) colors.remove("xanh");
        if (!colors.isEmpty()) filters.put("colors", colors);

        Matcher size = SIZE.matcher(text), foot = FOOT.matcher(text);
        if (size.find()) filters.put("size", size.group(1));
        else if (foot.find()) filters.put("size", String.valueOf(sizeFromFootLength(Double.parseDouble(foot.group(1).replace(',', '.')))));

        if (SALE.matcher(text).find()) filters.put("onSale", true);
        return filters;
    }
}
