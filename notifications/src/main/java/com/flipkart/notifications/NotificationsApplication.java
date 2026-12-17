// Flipkart E-commerce — notifications microservice (Java / Spring Boot)
// REST contract: GET/POST/DELETE /api/notifications
package com.flipkart.notifications;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import jakarta.annotation.PostConstruct;
import java.util.*;

@SpringBootApplication
@RestController
@CrossOrigin(origins = "*")
public class NotificationsApplication {

    private final JdbcTemplate jdbc;

    public NotificationsApplication(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public static void main(String[] args) {
        SpringApplication.run(NotificationsApplication.class, args);
    }

    @PostConstruct
    public void ensureTable() {
        jdbc.execute("CREATE TABLE IF NOT EXISTS notifications (" +
                "id INT AUTO_INCREMENT PRIMARY KEY," +
                "user_id INT NOT NULL," +
                "item_key VARCHAR(150) NOT NULL," +
                "item_name VARCHAR(255) DEFAULT NULL," +
                "created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP," +
                "CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)");
    }

    private Integer userId(String email) {
        List<Integer> ids = jdbc.query("SELECT id FROM users WHERE email = ?",
                (rs, n) -> rs.getInt("id"), email);
        return ids.isEmpty() ? null : ids.get(0);
    }

    @GetMapping("/healthz")
    public Map<String, String> health() {
        return Map.of("status", "healthy", "service", "notifications");
    }

    @GetMapping("/api/notifications")
    public Object list(@RequestParam(defaultValue = "") String email) {
        email = email.trim().toLowerCase();
        if (email.isEmpty()) return Map.of("error", "Email is required");
        Integer uid = userId(email);
        if (uid == null) return Map.of("error", "User not found");
        List<Map<String, Object>> rows = jdbc.query(
                "SELECT id, item_key, item_name FROM notifications WHERE user_id = ? ORDER BY id DESC",
                (rs, n) -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("id", rs.getInt("id"));
                    m.put("item_key", rs.getString("item_key"));
                    m.put("item_name", rs.getString("item_name"));
                    return m;
                }, uid);
        return Map.of("items", rows);
    }

    @PostMapping("/api/notifications")
    public Map<String, String> add(@RequestBody Map<String, Object> body) {
        String email = String.valueOf(body.getOrDefault("email", "")).trim().toLowerCase();
        String itemKey = String.valueOf(body.getOrDefault("item_key", "")).trim();
        if (email.isEmpty() || itemKey.isEmpty()) return Map.of("error", "Email and item_key are required");
        Integer uid = userId(email);
        if (uid == null) return Map.of("error", "User not found");
        Object name = body.get("item_name");
        jdbc.update("INSERT INTO notifications (user_id, item_key, item_name) VALUES (?, ?, ?)",
                uid, itemKey, name);
        return Map.of("message", "Notification saved");
    }

    @DeleteMapping("/api/notifications")
    public Map<String, String> remove(@RequestBody Map<String, Object> body) {
        String email = String.valueOf(body.getOrDefault("email", "")).trim().toLowerCase();
        String itemKey = String.valueOf(body.getOrDefault("item_key", "")).trim();
        if (email.isEmpty() || itemKey.isEmpty()) return Map.of("error", "Email and item_key are required");
        Integer uid = userId(email);
        if (uid == null) return Map.of("error", "User not found");
        jdbc.update("DELETE FROM notifications WHERE user_id = ? AND item_key = ?", uid, itemKey);
        return Map.of("message", "Notification removed");
    }
}
