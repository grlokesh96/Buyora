// Bus microservice (Node/Express) — real operators/routes + search + booking.
// REST: /api/bus/cities, /api/bus/search, /api/bus/book
const express = require("express");
const mysql = require("mysql2/promise");
const { CITIES, OPERATORS, BUS_TYPES, distanceKm, BASE_PER_KM } = require("./data.js");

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
    await pool.query(`CREATE TABLE IF NOT EXISTS bus_bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    operator VARCHAR(120) NOT NULL,
    bus_type VARCHAR(60) DEFAULT NULL,
    from_city VARCHAR(80) NOT NULL,
    to_city VARCHAR(80) NOT NULL,
    journey_date VARCHAR(20) NOT NULL,
    seats_json TEXT NOT NULL,
    fare DECIMAL(10,2) NOT NULL,
    payment_method VARCHAR(50) DEFAULT NULL,
    ticket_ref VARCHAR(30) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'confirmed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_bus_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`);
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

// Deterministic services for a route/date (stable across calls).
function servicesFor(from, to, date) {
    const km = distanceKm(from, to);
    const seed = hashInt(`${from}${to}${date}`);
    const out = [];
    const times = ["06:00", "09:30", "14:00", "18:30", "21:00", "22:45"];
    for (let i = 0; i < 6; i++) {
        const op = OPERATORS[(seed + i) % OPERATORS.length];
        const bt = BUS_TYPES[(seed + i * 3) % BUS_TYPES.length];
        const fare = Math.round(km * BASE_PER_KM * bt.mult);
        const durH = Math.max(2, Math.round(km / 45));
        const seatsLeft = 5 + ((seed + i * 7) % 40);
        out.push({
            id: `${from}-${to}-${i}`,
            operator: op.name, operator_type: op.type, bus_type: bt.name,
            departure: times[i], duration: `${durH}h`, fare, seats_left: seatsLeft,
        });
    }
    return out;
}

app.get("/healthz", (_req, res) => res.json({ status: "healthy", service: "bus" }));

app.get("/api/bus/cities", (_req, res) => res.json({ cities: CITIES }));

app.post("/api/bus/search", (req, res) => {
    const from = String(req.body.from || "").trim();
    const to = String(req.body.to || "").trim();
    const date = String(req.body.date || "").trim();
    if (!from || !to || !date) return res.status(400).json({ error: "from, to and date are required" });
    if (from.toLowerCase() === to.toLowerCase()) return res.status(400).json({ error: "Origin and destination cannot be the same" });
    res.json({ from, to, date, services: servicesFor(from, to, date) });
});

app.post("/api/bus/book", async (req, res) => {
    const { email, service_id, from, to, date, bus_type, operator, fare } = req.body;
    const seats = req.body.seats;
    if (!email || !service_id || !from || !to || !date) return res.status(400).json({ error: "Missing required fields" });
    if (!Array.isArray(seats) || seats.length === 0) return res.status(400).json({ error: "Select at least one seat" });
    try {
        await ensureTable();
        const uid = await userId(email);
        if (!uid) return res.status(404).json({ error: "User not found" });
        const total = Number(fare || 0) * seats.length;
        const ref = "BUS" + hashInt(`${service_id}${email}${date}`);
        const method = req.body.payment_method || "UPI";
        await pool.query(
            `INSERT INTO bus_bookings (user_id, operator, bus_type, from_city, to_city, journey_date, seats_json, fare, payment_method, ticket_ref)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
            [uid, operator || "Operator", bus_type || null, from, to, date, JSON.stringify(seats), total, method, ref]
        );
        res.status(201).json({ message: "Bus ticket booked", ticket_ref: ref, fare: total, seats, from, to });
    } catch (e) {
        res.status(500).json({ error: "server_error" });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => console.log(`bus service on ${PORT}`));
