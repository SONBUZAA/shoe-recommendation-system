package com.liutiudiu.shop.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/** Khuyến mãi theo lịch trong promotions.json. Giá tính theo nghìn đồng, giá sau giảm làm tròn đến nghìn. */
@Service
public class Promotions {
    public record Campaign(String id, String name, String headline, Instant start, Instant end,
                           Map<String, Integer> discounts, Map<String, Integer> brands) {}

    private final List<Campaign> campaigns = new ArrayList<>();

    public Promotions(ObjectMapper mapper) throws IOException {
        JsonNode root = mapper.readTree(new ClassPathResource("promotions.json").getInputStream());
        for (JsonNode c : root) {
            campaigns.add(new Campaign(c.get("id").asText(), c.get("name").asText(), c.get("headline").asText(),
                    OffsetDateTime.parse(c.get("start").asText()).toInstant(),
                    OffsetDateTime.parse(c.get("end").asText()).toInstant(),
                    percentMap(c.get("discounts")), percentMap(c.get("brands"))));
        }
    }

    private static Map<String, Integer> percentMap(JsonNode node) {
        Map<String, Integer> map = new LinkedHashMap<>();
        if (node != null) node.fields().forEachRemaining(e -> map.put(e.getKey(), e.getValue().asInt()));
        return map;
    }

    public Campaign active() {
        Instant now = Instant.now();
        return campaigns.stream().filter(c -> !now.isBefore(c.start()) && !now.isAfter(c.end())).findFirst().orElse(null);
    }

    public Campaign next() {
        Instant now = Instant.now();
        return campaigns.stream().filter(c -> c.start().isAfter(now)).min(Comparator.comparing(Campaign::start)).orElse(null);
    }

    public int discountFor(String slug, String brand, Campaign campaign) {
        if (campaign == null) return 0;
        Integer bySlug = campaign.discounts().get(slug);
        if (bySlug != null) return bySlug;
        Integer byBrand = brand == null ? null : campaign.brands().get(brand);
        return byBrand == null ? 0 : byBrand;
    }

    /** { price, originalPrice, discountPercent } */
    public Map<String, Object> priceFor(String slug, String brand, Number base, Campaign campaign) {
        double original = base.doubleValue();
        int percent = discountFor(slug, brand, campaign);
        double price = percent > 0 ? Math.round(original * (100 - percent) / 100) : original;
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("price", price);
        map.put("originalPrice", original);
        map.put("discountPercent", percent);
        return map;
    }

    public Map<String, Object> priceFor(String slug, String brand, Number base) {
        return priceFor(slug, brand, base, active());
    }

    public double unitPrice(String slug, String brand, Number base, Campaign campaign) {
        return ((Number) priceFor(slug, brand, base, campaign).get("price")).doubleValue();
    }

    /** Giá thấp nhất/cao nhất của một sản phẩm, kèm giá gốc để gạch ngang */
    public Map<String, Object> priceRange(String slug, String brand, List<? extends Number> prices) {
        Map<String, Object> map = new LinkedHashMap<>();
        if (prices.isEmpty()) {
            map.put("minPrice", 0);
            map.put("maxPrice", 0);
            map.put("originalMinPrice", 0);
            map.put("discountPercent", 0);
            return map;
        }
        double lo = prices.stream().mapToDouble(Number::doubleValue).min().getAsDouble();
        double hi = prices.stream().mapToDouble(Number::doubleValue).max().getAsDouble();
        Map<String, Object> min = priceFor(slug, brand, lo);
        Map<String, Object> max = priceFor(slug, brand, hi);
        map.put("minPrice", min.get("price"));
        map.put("maxPrice", max.get("price"));
        map.put("originalMinPrice", min.get("originalPrice"));
        map.put("discountPercent", min.get("discountPercent"));
        return map;
    }

    public Map<String, Object> publicInfo(Campaign c) {
        if (c == null) return null;
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", c.id());
        map.put("name", c.name());
        map.put("headline", c.headline());
        map.put("start", c.start().toString());
        map.put("end", c.end().toString());
        return map;
    }
}
