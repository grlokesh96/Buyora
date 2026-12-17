// Flipkart E-commerce — wishlist microservice (Node.js / Express)
// Same REST contract as every backend: GET/POST/DELETE /api/wishlist
const express = require("express");
const mysql = require("mysql2/promise");

const app = express();
app.use(express.json());

// Open CORS (matches the platform-wide policy).
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") return res.sendStatus(204);
    next();
});

const pool = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "flipkart_ecommerce",
    port: Number(process.env.DB_PORT || 3306),
    waitForConnections: true,
    connectionLimit: 5,
});

async function ensureTable() {
    await pool.query(`
    CREATE TABLE IF NOT EXISTS wishlist (
      id INT AUTO_INCREMENT PRIMARY KEY,
      user_id INT NOT NULL,
      item_key VARCHAR(150) NOT NULL,
      item_name VARCHAR(255) DEFAULT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT fk_wishlist_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )`);
}

async function userId(email) {
    const [rows] = await pool.query("SELECT id FROM users WHERE email = ?", [email]);
    return rows.length ? rows[0].id : null;
}

app.get("/healthz", (_req, res) => res.json({ status: "healthy", service: "wishlist" }));

app.get(["/api/wishlist", "/api/wishlist/"], async (req, res) => {
    const email = String(req.query.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ error: "Email is required" });
    try {
        await ensureTable();
        const uid = await userId(email);
        if (!uid) return res.status(404).json({ error: "User not found" });
        const [rows] = await pool.query(
            "SELECT id, item_key, item_name, created_at FROM wishlist WHERE user_id = ? ORDER BY id DESC",
            [uid]
        );
        res.json({ items: rows });
    } catch (e) {
        res.status(500).json({ error: "server_error" });
    }
});

app.post(["/api/wishlist", "/api/wishlist/"], async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const itemKey = String(req.body.item_key || "").trim();
    if (!email || !itemKey) return res.status(400).json({ error: "Email and item_key are required" });
    try {
        await ensureTable();
        const uid = await userId(email);
        if (!uid) return res.status(404).json({ error: "User not found" });
        await pool.query("INSERT INTO wishlist (user_id, item_key, item_name) VALUES (?, ?, ?)", [
            uid, itemKey, req.body.item_name || null,
        ]);
        res.status(201).json({ message: "Saved to wishlist" });
    } catch (e) {
        res.status(500).json({ error: "server_error" });
    }
});

app.delete(["/api/wishlist", "/api/wishlist/"], async (req, res) => {
    const email = String(req.body.email || "").trim().toLowerCase();
    const itemKey = String(req.body.item_key || "").trim();
    if (!email || !itemKey) return res.status(400).json({ error: "Email and item_key are required" });
    try {
        await ensureTable();
        const uid = await userId(email);
        if (!uid) return res.status(404).json({ error: "User not found" });
        await pool.query("DELETE FROM wishlist WHERE user_id = ? AND item_key = ?", [uid, itemKey]);
        res.json({ message: "Removed from wishlist" });
    } catch (e) {
        res.status(500).json({ error: "server_error" });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => console.log(`wishlist service on ${PORT}`));
