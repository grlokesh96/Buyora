// Events microservice (Node/Express) — events by city + seat categories + booking.
// REST: /api/events/cities, /api/events/city/:city, /api/events/book
const express = require("express");
const mysql = require("mysql2/promise");
const { CITIES, VENUES, EVENTS, SEAT_CATEGORIES } = require("./data.js");

const app = express();
app.use(express.json());
app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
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
    await pool.query(`CREATE TABLE IF NOT EXISTS event_bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    city VARCHAR(60) NOT NULL,
    event_name VARCHAR(150) NOT NULL,
    venue VARCHAR(150) NOT NULL,
    event_date VARCHAR(20) NOT NULL,
    seat_category VARCHAR(40) NOT NULL,
    tickets INT NOT NULL DEFAULT 1,
    amount DECIMAL(10,2) NOT NULL,
    payment_method VARCHAR(50) DEFAULT NULL,
    booking_ref VARCHAR(30) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'confirmed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_event_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`);
}

async function userId(email) {
    const [rows] = await pool.query("SELECT id FROM users WHERE email = ?", [String(email).toLowerCase()]);
    return rows.length ? rows[0].id : null;
}

function hashInt(s) {
    let h = 7;
    for (const c of s) h = (h * 33 + c.charCodeAt(0)) % 1000000;
    return h;
}

function eventsFor(city) {
    const venues = VENUES[city] || ["City Arena"];
    const seed = hashInt(city);
    return EVENTS.map((e, i) => {
        const day = 1 + ((seed + i * 5) % 27);
        const venue = venues[(seed + i) % venues.length];
        return {
            id: `${city}-${i}`, name: e.name, type: e.type, venue,
            date: `2026-${String(1 + (i % 12)).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
            categories: SEAT_CATEGORIES,
        };
    });
}

app.get("/healthz", (_req, res) => res.json({ status: "healthy", service: "events" }));

app.get("/api/events/cities", (_req, res) => res.json({ cities: CITIES }));

app.get("/api/events/city/:city", (req, res) => {
    const city = CITIES.find((c) => c.toLowerCase() === String(req.params.city).toLowerCase());
    if (!city) return res.status(404).json({ error: "Unknown city" });
    res.json({ city, events: eventsFor(city) });
});

app.post("/api/events/book", async (req, res) => {
    const { email, city, event_name, venue, event_date, seat_category, price } = req.body;
    const tickets = Number(req.body.tickets || 1);
    const method = req.body.payment_method || "UPI";
    if (!email || !city || !event_name || !seat_category || tickets < 1) {
        return res.status(400).json({ error: "Missing required fields" });
    }
    try {
        await ensureTable();
        const uid = await userId(email);
        if (!uid) return res.status(404).json({ error: "User not found" });
        const amount = Number(price || 0) * tickets;
        const ref = "EVT" + hashInt(`${event_name}${email}${event_date}${seat_category}`);
        await pool.query(
            `INSERT INTO event_bookings (user_id, city, event_name, venue, event_date, seat_category, tickets, amount, payment_method, booking_ref)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
            [uid, city, event_name, venue || "", event_date || "", seat_category, tickets, amount, method, ref]
        );
        res.status(201).json({ message: "Event ticket booked", booking_ref: ref, amount, event_name, tickets });
    } catch (e) {
        res.status(500).json({ error: "server_error" });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => console.log(`events service on ${PORT}`));
