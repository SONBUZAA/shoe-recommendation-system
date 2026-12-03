package com.liutiudiu.shop.web;

import java.util.LinkedHashMap;
import java.util.Map;

/** Tạo phản hồi JSON { success: true, ... } */
public final class Api {
    private Api() {}

    public static Map<String, Object> ok(Object... kv) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("success", true);
        for (int i = 0; i < kv.length; i += 2) map.put((String) kv[i], kv[i + 1]);
        return map;
    }

    public static Map<String, Object> fail(String message) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("success", false);
        map.put("message", message);
        return map;
    }

    /** Số nguyên bắt buộc: không phải số nguyên thì báo "Số lượng không hợp lệ" */
    public static int toIntStrict(Object value) {
        try {
            double d = Double.parseDouble(String.valueOf(value).trim());
            if (d != Math.rint(d)) throw new NumberFormatException();
            return (int) d;
        } catch (NumberFormatException e) {
            throw new ApiException("Số lượng không hợp lệ");
        }
    }

    public static int toInt(Object value, int fallback) {
        try {
            return value == null ? fallback : (int) Double.parseDouble(String.valueOf(value).trim());
        } catch (NumberFormatException e) {
            return fallback;
        }
    }
}
