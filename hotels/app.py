# Hotels microservice (Python/FastAPI) — real cities/chains + search + booking.
# REST: /api/hotels/cities, /api/hotels/search, /api/hotels/book
import hashlib
import os

import pymysql
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from data import CITIES, CHAINS, ROOM_TYPES

app = FastAPI(title="hotels-service")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def db():
    return pymysql.connect(
        host=os.getenv("DB_HOST", "localhost"),
        user=os.getenv("DB_USER", "root"),
        password=os.getenv("DB_PASSWORD", ""),
        database=os.getenv("DB_NAME", "flipkart_ecommerce"),
        port=int(os.getenv("DB_PORT", "3306")),
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=True,
    )


def ensure_table(cur):
    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS hotel_bookings (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            city VARCHAR(60) NOT NULL,
            hotel VARCHAR(150) NOT NULL,
            room_type VARCHAR(60) NOT NULL,
            checkin VARCHAR(20) NOT NULL,
            nights INT NOT NULL DEFAULT 1,
            amount DECIMAL(10, 2) NOT NULL,
            payment_method VARCHAR(50) DEFAULT NULL,
            booking_ref VARCHAR(30) NOT NULL,
            status VARCHAR(50) NOT NULL DEFAULT 'confirmed',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_hotel_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
        """
    )


def user_id(cur, email):
    cur.execute("SELECT id FROM users WHERE email = %s", (email,))
    row = cur.fetchone()
    return row["id"] if row else None


def hotels_for(city, date):
    """Deterministic hotel list for a city/date (stable across requests)."""
    seed = int(hashlib.sha256(f"{city}{date}".encode()).hexdigest(), 16)
    out = []
    for i, chain in enumerate(CHAINS):
        rating = round(3.6 + ((seed + i * 7) % 14) / 10, 1)
        rooms = [
            {"code": rt["code"], "name": rt["name"], "price": round(chain["base"] * rt["mult"], 0)}
            for rt in ROOM_TYPES
        ]
        out.append({
            "id": f"{city}-{i}",
            "name": f"{chain['name']} {city}",
            "stars": chain["stars"], "rating": rating, "rooms": rooms,
        })
    return out


@app.get("/healthz")
def healthz():
    return {"status": "healthy", "service": "hotels"}


@app.get("/api/hotels/cities")
def cities():
    return {"cities": CITIES}


@app.post("/api/hotels/search")
async def search(request: Request):
    data = await request.json()
    city = str(data.get("city", "")).strip()
    checkin = str(data.get("checkin", "")).strip()
    if not city or not checkin:
        return JSONResponse({"error": "city and checkin are required"}, status_code=400)
    return {"city": city, "checkin": checkin, "hotels": hotels_for(city, checkin)}


@app.post("/api/hotels/book")
async def book(request: Request):
    data = await request.json()
    required = ["email", "city", "hotel", "room_type", "checkin", "nights", "price"]
    missing = [f for f in required if data.get(f) in (None, "")]
    if missing:
        return JSONResponse({"error": f"Missing: {', '.join(missing)}"}, status_code=400)
    nights = max(int(data["nights"]), 1)
    amount = float(data["price"]) * nights
    email = str(data["email"]).strip().lower()
    method = str(data.get("payment_method", "UPI"))
    conn = db()
    try:
        with conn.cursor() as cur:
            ensure_table(cur)
            uid = user_id(cur, email)
            if not uid:
                return JSONResponse({"error": "User not found"}, status_code=404)
            ref = "HTL" + str(int(hashlib.sha256(f"{data['hotel']}{email}{data['checkin']}".encode()).hexdigest(), 16))[:9]
            cur.execute(
                """INSERT INTO hotel_bookings
                   (user_id, city, hotel, room_type, checkin, nights, amount, payment_method, booking_ref)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (uid, data["city"], data["hotel"], data["room_type"], data["checkin"], nights, amount, method, ref),
            )
            return JSONResponse({
                "message": "Hotel booked", "booking_ref": ref, "amount": amount,
                "hotel": data["hotel"], "nights": nights,
            }, status_code=201)
    finally:
        conn.close()
