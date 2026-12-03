package com.liutiudiu.shop.service;

import com.liutiudiu.shop.web.Api;

import com.liutiudiu.shop.db.Db;
import com.liutiudiu.shop.web.ApiException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class CartService {
    private final Db db;
    private final Promotions promos;

    public CartService(Db db, Promotions promos) {
        this.db = db;
        this.promos = promos;
    }

    private Map<String, Object> ownItem(int userId, int itemId) {
        Map<String, Object> item = db.row(
                "SELECT i.*, v.stock FROM cart_items i JOIN carts c ON c.id = i.cart_id JOIN product_variants v ON v.id = i.variant_id WHERE i.id = :id AND c.user_id = :u",
                "id", itemId, "u", userId);
        if (item == null) throw new ApiException("Cart item not found");
        return item;
    }

    @Transactional
    public Map<String, Object> add(int userId, int variantId, Object quantityRaw) {
        int quantity = quantityRaw == null ? 1 : Api.toIntStrict(quantityRaw);
        if (quantity < 1) throw new ApiException("Số lượng không hợp lệ");

        Map<String, Object> cart = db.row("SELECT id FROM carts WHERE user_id = :u", "u", userId);
        int cartId = cart != null ? (Integer) cart.get("id") : db.insert("INSERT INTO carts (user_id) VALUES (:u)", "u", userId);

        Map<String, Object> variant = db.row("SELECT id, stock FROM product_variants WHERE id = :id FOR UPDATE", "id", variantId);
        if (variant == null) throw new ApiException("Product variant not found");
        int stock = ((Number) variant.get("stock")).intValue();
        if (stock < quantity) throw new ApiException("Not enough stock available");

        Map<String, Object> existing = db.row("SELECT * FROM cart_items WHERE cart_id = :c AND variant_id = :v", "c", cartId, "v", variantId);
        int itemId;
        if (existing != null) {
            int total = ((Number) existing.get("quantity")).intValue() + quantity;
            if (stock < total) throw new ApiException("Total quantity exceeds available stock");
            db.update("UPDATE cart_items SET quantity = :q, updated_at = :now WHERE id = :id", "q", total, "now", Instant.now(), "id", existing.get("id"));
            itemId = (Integer) existing.get("id");
        } else {
            itemId = db.insert("INSERT INTO cart_items (cart_id, variant_id, quantity) VALUES (:c, :v, :q)", "c", cartId, "v", variantId, "q", quantity);
        }
        return db.row("SELECT * FROM cart_items WHERE id = :id", "id", itemId);
    }

    public Map<String, Object> cart(int userId) {
        Map<String, Object> cart = db.row("SELECT c.id, u.first_name, u.last_name FROM carts c JOIN users u ON u.id = c.user_id WHERE c.user_id = :u", "u", userId);
        if (cart == null) return null;
        Promotions.Campaign campaign = promos.active();
        List<Map<String, Object>> items = new ArrayList<>();
        for (Map<String, Object> row : db.rows(
                "SELECT i.id, i.quantity, v.size, v.color, v.price, p.name, p.image, p.slug, p.brand FROM cart_items i "
                        + "JOIN product_variants v ON v.id = i.variant_id JOIN products p ON p.id = v.product_id WHERE i.cart_id = :c ORDER BY i.id",
                "c", cart.get("id"))) {
            Map<String, Object> variant = new LinkedHashMap<>();
            variant.put("size", row.get("size"));
            variant.put("color", row.get("color"));
            variant.put("price", row.get("price"));
            variant.putAll(promos.priceFor((String) row.get("slug"), (String) row.get("brand"), (Number) row.get("price"), campaign));
            Map<String, Object> product = new LinkedHashMap<>();
            for (String key : List.of("name", "image", "slug", "brand")) product.put(key, row.get(key));
            variant.put("product", product);
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", row.get("id"));
            item.put("quantity", row.get("quantity"));
            item.put("variant", variant);
            items.add(item);
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", cart.get("id"));
        out.put("user", Map.of("first_name", cart.get("first_name"), "last_name", cart.get("last_name")));
        out.put("items", items);
        return out;
    }

    @Transactional
    public Object updateQuantity(int userId, int itemId, Object quantityRaw) {
        int quantity = Api.toIntStrict(quantityRaw);
        Map<String, Object> item = ownItem(userId, itemId);
        if (quantity <= 0) {
            db.update("DELETE FROM cart_items WHERE id = :id", "id", itemId);
            return Map.of("message", "Item removed from cart");
        }
        if (((Number) item.get("stock")).intValue() < quantity) throw new ApiException("Requested quantity exceeds stock");
        db.update("UPDATE cart_items SET quantity = :q, updated_at = :now WHERE id = :id", "q", quantity, "now", Instant.now(), "id", itemId);
        return db.row("SELECT * FROM cart_items WHERE id = :id", "id", itemId);
    }

    public void remove(int userId, int itemId) {
        ownItem(userId, itemId);
        db.update("DELETE FROM cart_items WHERE id = :id", "id", itemId);
    }

    public void clear(int userId) {
        db.update("DELETE FROM cart_items WHERE cart_id IN (SELECT id FROM carts WHERE user_id = :u)", "u", userId);
    }
}
