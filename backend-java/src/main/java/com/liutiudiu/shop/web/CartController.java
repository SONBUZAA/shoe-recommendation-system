package com.liutiudiu.shop.web;

import com.liutiudiu.shop.config.Auth;
import com.liutiudiu.shop.service.CartService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/cart")
public class CartController {
    private final CartService cart;
    private final Auth auth;

    public CartController(CartService cart, Auth auth) {
        this.cart = cart;
        this.auth = auth;
    }

    @GetMapping({"", "/"})
    public Map<String, Object> get(HttpServletRequest req) {
        return Api.ok("message", "Get cart successfully", "data", cart.cart(auth.require(req).id()));
    }

    @PostMapping("/add")
    public Map<String, Object> add(HttpServletRequest req, @RequestBody Map<String, Object> body) {
        var user = auth.require(req);
        if (body.get("variant_id") == null) throw new ApiException("variant_id is required");
        return Api.ok("message", "Add to cart successfully", "data", cart.add(user.id(), Api.toInt(body.get("variant_id"), 0), body.get("quantity")));
    }

    @PutMapping("/item/{id}")
    public Map<String, Object> update(HttpServletRequest req, @PathVariable int id, @RequestBody Map<String, Object> body) {
        return Api.ok("message", "Update cart item successfully", "data", cart.updateQuantity(auth.require(req).id(), id, body.get("quantity")));
    }

    @DeleteMapping("/item/{id}")
    public Map<String, Object> remove(HttpServletRequest req, @PathVariable int id) {
        cart.remove(auth.require(req).id(), id);
        return Api.ok("message", "Remove cart item successfully");
    }

    @DeleteMapping("/clear")
    public Map<String, Object> clear(HttpServletRequest req) {
        cart.clear(auth.require(req).id());
        return Api.ok("message", "Clear cart successfully");
    }
}
