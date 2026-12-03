package com.liutiudiu.shop.db;

import org.springframework.jdbc.core.namedparam.MapSqlParameterSource;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Component;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Lớp mỏng quanh JDBC để đọc/ghi H2. Mỗi dòng trả về là Map với tên cột giống JSON của bản Node
 * (created_at -> createdAt, thời gian -> Instant dạng ISO).
 */
@Component
public class Db {
    private final NamedParameterJdbcTemplate jdbc;

    public Db(NamedParameterJdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Tham số: Db.p("id", 1, "name", "x") */
    public static MapSqlParameterSource p(Object... kv) {
        MapSqlParameterSource source = new MapSqlParameterSource();
        for (int i = 0; i < kv.length; i += 2) {
            Object value = kv[i + 1];
            if (value instanceof Instant instant) value = Timestamp.from(instant);
            source.addValue((String) kv[i], value);
        }
        return source;
    }

    public List<Map<String, Object>> rows(String sql, MapSqlParameterSource params) {
        return jdbc.query(sql, params, (rs, n) -> {
            var meta = rs.getMetaData();
            Map<String, Object> row = new LinkedHashMap<>();
            for (int i = 1; i <= meta.getColumnCount(); i++) {
                String label = meta.getColumnLabel(i);
                Object value = rs.getObject(i);
                if (value instanceof Timestamp ts) value = ts.toInstant();
                else if (value instanceof java.sql.Clob clob) value = rs.getString(i);
                row.put(camel(label), value);
            }
            return row;
        });
    }

    public List<Map<String, Object>> rows(String sql, Object... kv) {
        return rows(sql, p(kv));
    }

    public Map<String, Object> row(String sql, Object... kv) {
        List<Map<String, Object>> all = rows(sql, kv);
        return all.isEmpty() ? null : all.get(0);
    }

    public long count(String sql, Object... kv) {
        Number n = jdbc.queryForObject(sql, p(kv), Number.class);
        return n == null ? 0 : n.longValue();
    }

    public int update(String sql, Object... kv) {
        return jdbc.update(sql, p(kv));
    }

    /** INSERT và trả về id vừa tạo */
    public int insert(String sql, Object... kv) {
        GeneratedKeyHolder keys = new GeneratedKeyHolder();
        jdbc.update(sql, p(kv), keys, new String[]{"id"});
        return keys.getKey().intValue();
    }

    private static String camel(String column) {
        return switch (column) {
            case "created_at" -> "createdAt";
            case "updated_at" -> "updatedAt";
            default -> column;
        };
    }

    /** ids -> "1,2,3" an toàn để chèn vào IN (...) khi đã là số */
    public static String inList(List<Integer> ids) {
        return ids.isEmpty() ? "NULL" : String.join(",", ids.stream().map(String::valueOf).toList());
    }

    public static <T> List<T> listOf(T... items) {
        return new ArrayList<>(List.of(items));
    }
}
