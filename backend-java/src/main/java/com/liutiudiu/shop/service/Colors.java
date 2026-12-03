package com.liutiudiu.shop.service;

import java.util.Map;

/** Mã màu trong danh mục -> tên màu tiếng Việt */
public final class Colors {
    private Colors() {}

    private static final Map<String, String> NAMES = Map.ofEntries(
            Map.entry("#202020", "đen"), Map.entry("#111111", "đen"), Map.entry("#1b1b1d", "đen"), Map.entry("#1c1c1c", "đen"),
            Map.entry("#ffffff", "trắng"), Map.entry("#f4f1ea", "trắng"), Map.entry("#f1efe9", "trắng"), Map.entry("#e8e6e0", "trắng"),
            Map.entry("#f3ead8", "kem"), Map.entry("#e9e2d0", "kem"), Map.entry("#b9ae97", "be"),
            Map.entry("#b3241f", "đỏ"), Map.entry("#8c1c2b", "đỏ"), Map.entry("#d6453d", "đỏ"),
            Map.entry("#23472f", "xanh lá"), Map.entry("#2f6b45", "xanh lá"),
            Map.entry("#1f3a68", "xanh dương"), Map.entry("#27304a", "xanh dương"), Map.entry("#14213d", "xanh dương"),
            Map.entry("#8a8d90", "xám"), Map.entry("#7a4a2b", "nâu"), Map.entry("#e0457b", "hồng"), Map.entry("#e0b020", "vàng"));

    public static String name(String value) {
        if (value == null) return "";
        return NAMES.getOrDefault(value.toLowerCase(), value);
    }
}
