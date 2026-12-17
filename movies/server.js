// Movies microservice (Node/Express) — theatres, shows, seat maps, booking.
// REST: /api/movies/cities, /city/:city, /movie/:id, /show/:showId/seats, /book
const express = require("express");
const mysql = require("mysql2/promise");
const { CITIES, MOVIES, SEAT_CLASSES, SHOW_TIMES } = require("./data.js");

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

async function ensureTables() {
    await pool.query(`CREATE TABLE IF NOT EXISTS movie_bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    city VARCHAR(60) NOT NULL,
    theatre VARCHAR(150) NOT NULL,
    movie VARCHAR(150) NOT NULL,
    show_datetime VARCHAR(40) NOT NULL,
    screen_format VARCHAR(20) DEFAULT NULL,
    seats_json TEXT NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    payment_method VARCHAR(50) DEFAULT NULL,
    booking_ref VARCHAR(30) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'confirmed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_movie_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`);
    await pool.query(`CREATE TABLE IF NOT EXISTS movie_booked_seats (
    id INT AUTO_INCREMENT PRIMARY KEY,
    show_id VARCHAR(80) NOT NULL,
    seat_no VARCHAR(10) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY unique_show_seat (show_id, seat_no))`);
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

// A "show" id encodes city|theatre|movie|date|time|format deterministically.
function showId(parts) {
    return Buffer.from(parts.join("|")).toString("base64").replace(/=/g, "");
}

// Movies playing in a city (deterministic subset per theatre).
function moviesForCity(cityKey) {
    const seed = hashInt(cityKey);
    // All movies are "currently running"; return the full list for the city.
    return MOVIES.map((m) => ({ ...m }));
}

function showsFor(cityKey, movieId, date) {
    const city = CITIES[cityKey];
    const movie = MOVIES.find((m) => m.id === movieId);
    if (!city || !movie) return null;
    const shows = [];
    city.theatres.forEach((theatre, ti) => {
        const seed = hashInt(`${cityKey}${theatre}${movieId}${date}`);
        // 2-3 showtimes per theatre for this movie.
        const count = 2 + (seed % 2);
        for (let i = 0; i < count; i++) {
            const time = SHOW_TIMES[(seed + i) % SHOW_TIMES.length];
            const format = movie.formats[(seed + i) % movie.formats.length];
            shows.push({
                show_id: showId([cityKey, theatre, movieId, date, time, format]),
                theatre, time, format, date,
            });
        }
    });
    return { movie, shows };
}

// Seat map: rows per class × 12 seats; some pre-booked deterministically.
function buildSeatMap(showId, booked) {
    const seed = hashInt(showId);
    const map = [];
    SEAT_CLASSES.forEach((cls) => {
        cls.rows.forEach((row) => {
            const seats = [];
            for (let n = 1; n <= 12; n++) {
                const seat = `${row}${n}`;
                // Deterministic pre-booked pattern + any real bookings from DB.
                const pre = (hashInt(showId + seat) % 7) === 0;
                seats.push({ seat, booked: pre || booked.has(seat) });
            }
            map.push({ class: cls.name, code: cls.code, price: cls.price, row, seats });
        });
    });
    return map;
}

function priceForSeat(seat) {
    const row = seat.replace(/[0-9]/g, "");
    const cls = SEAT_CLASSES.find((c) => c.rows.includes(row));
    return cls ? cls.price : 250;
}

app.get("/healthz", (_req, res) => res.json({ status: "healthy", service: "movies" }));

app.get("/api/movies/cities", (_req, res) => {
    const cities = Object.entries(CITIES).map(([key, c]) => ({
        key, name: c.name, theatres: c.theatres.length,
    }));
    res.json({ cities });
});

app.get("/api/movies/city/:city", (req, res) => {
    const key = String(req.params.city).toLowerCase();
    const city = CITIES[key];
    if (!city) return res.status(404).json({ error: "Unknown city" });
    res.json({ city: city.name, theatres: city.theatres, movies: moviesForCity(key) });
});

app.get("/api/movies/movie/:id", (req, res) => {
    const key = String(req.query.city || "").toLowerCase();
    const date = String(req.query.date || new Date().toISOString().slice(0, 10));
    if (!CITIES[key]) return res.status(400).json({ error: "city query param required" });
    const result = showsFor(key, req.params.id, date);
    if (!result) return res.status(404).json({ error: "Movie or city not found" });
    res.json(result);
});

app.get("/api/movies/show/:showId/seats", async (req, res) => {
    try {
        await ensureTables();
        const [rows] = await pool.query("SELECT seat_no FROM movie_booked_seats WHERE show_id = ?", [req.params.showId]);
        const booked = new Set(rows.map((r) => r.seat_no));
        res.json({ show_id: req.params.showId, seat_map: buildSeatMap(req.params.showId, booked) });
    } catch (e) {
        res.status(500).json({ error: "server_error" });
    }
});

app.post("/api/movies/book", async (req, res) => {
    const { email, show_id, city, theatre, movie, show_datetime, screen_format } = req.body;
    const seats = req.body.seats;
    const method = req.body.payment_method || "UPI";
    if (!email || !show_id || !Array.isArray(seats) || seats.length === 0) {
        return res.status(400).json({ error: "email, show_id and at least one seat are required" });
    }
    let conn;
    try {
        await ensureTables();
        const uid = await userId(email);
        if (!uid) return res.status(404).json({ error: "User not found" });

        conn = await pool.getConnection();
        await conn.beginTransaction();
        // Insert each seat; unique (show_id, seat_no) prevents double-booking.
        try {
            for (const seat of seats) {
                await conn.query("INSERT INTO movie_booked_seats (show_id, seat_no) VALUES (?, ?)", [show_id, seat]);
            }
        } catch (dup) {
            await conn.rollback();
            conn.release();
            return res.status(409).json({ error: "One or more selected seats are already booked" });
        }
        const amount = seats.reduce((s, seat) => s + priceForSeat(seat), 0);
        const ref = "MOV" + hashInt(`${show_id}${email}${seats.join("")}`);
        await conn.query(
            `INSERT INTO movie_bookings (user_id, city, theatre, movie, show_datetime, screen_format, seats_json, amount, payment_method, booking_ref)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
            [uid, city || "", theatre || "", movie || "", show_datetime || "", screen_format || null, JSON.stringify(seats), amount, method, ref]
        );
        await conn.commit();
        conn.release();
        res.status(201).json({ message: "Movie ticket booked", booking_ref: ref, amount, seats, movie, theatre, show_datetime });
    } catch (e) {
        if (conn) { try { await conn.rollback(); conn.release(); } catch (_) { } }
        res.status(500).json({ error: "server_error" });
    }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, "0.0.0.0", () => console.log(`movies service on ${PORT}`));
