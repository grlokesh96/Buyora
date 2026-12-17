# Flights microservice (Python/FastAPI) — real airports/airlines + search + booking.
# REST: /api/flights/airports, /api/flights/search, /api/flights/book
import hashlib
import json
import os

import pymysql
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from data import AIRPORTS, AIRLINES, CLASSES, DISTANCE, BASE_PER_KM

app = FastAPI(title="flights-service")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

AIRPORT_BY_CODE = {a["code"]: a for a in AIRPORTS}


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
        CREATE TABLE IF NOT EXISTS flight_bookings (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            airline VARCHAR(80) NOT NULL,
            flight_no VARCHAR(20) NOT NULL,
            from_ap VARCHAR(10) NOT NULL,
            to_ap VARCHAR(10) NOT NULL,
            travel_class VARCHAR(20) NOT NULL,
            journey_date VARCHAR(20) NOT NULL,
            pnr VARCHAR(20) NOT NULL,
            passengers_json TEXT NOT NULL,
            fare DECIMAL(10, 2) NOT NULL,
            payment_method VARCHAR(50) DEFAULT NULL,
            status VARCHAR(50) NOT NULL DEFAULT 'confirmed',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_flight_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
        """
    )


def user_id(cur, email):
    cur.execute("SELECT id FROM users WHERE email = %s", (email,))
    row = cur.fetchone()
    return row["id"] if row else None


def distance(frm, to):
    return DISTANCE.get(f"{frm}|{to}") or DISTANCE.get(f"{to}|{frm}") or 900


def gen_flights(frm, to, date, cls_mult):
    """Deterministic daily schedule for a route/date."""
    km = distance(frm, to)
    seed = int(hashlib.sha256(f"{frm}{to}{date}".encode()).hexdigest(), 16)
    deps = ["05:45", "08:20", "11:10", "14:35", "17:50", "20:30", "22:15"]
    flights = []
    for i in range(6):
        al = AIRLINES[(seed + i) % len(AIRLINES)]
        base = round(km * BASE_PER_KM * cls_mult + (seed + i * 137) % 1800, 0)
        dur_min = max(50, int(km / 11) + (i % 3) * 10)
        flights.append({
            "flight_no": f"{al['code']}-{100 + ((seed + i) % 899)}",
            "airline": al["name"],
            "dep": deps[i], "duration": f"{dur_min // 60}h {dur_min % 60}m",
            "fare": base,
        })
    return flights


@app.get("/healthz")
def healthz():
    return {"status": "healthy", "service": "flights"}


@app.get("/api/flights/airports")
def airports():
    return {"airports": AIRPORTS}


@app.post("/api/flights/search")
async def search(request: Request):
    data = await request.json()
    frm = str(data.get("from", "")).upper().strip()
    to = str(data.get("to", "")).upper().strip()
    date = str(data.get("date", "")).strip()
    cls_code = str(data.get("travel_class", "ECONOMY")).upper()
    if not frm or not to or not date:
        return JSONResponse({"error": "from, to and date are required"}, status_code=400)
    if frm == to:
        return JSONResponse({"error": "Origin and destination cannot be the same"}, status_code=400)
    cls = next((c for c in CLASSES if c["code"] == cls_code), CLASSES[0])
    return {
        "from": AIRPORT_BY_CODE.get(frm, {}).get("city", frm),
        "to": AIRPORT_BY_CODE.get(to, {}).get("city", to),
        "date": date, "travel_class": cls["name"],
        "flights": gen_flights(frm, to, date, cls["mult"]),
    }


@app.post("/api/flights/book")
async def book(request: Request):
    data = await request.json()
    required = ["email", "flight_no", "airline", "from", "to", "travel_class", "date", "passengers", "fare"]
    missing = [f for f in required if data.get(f) in (None, "", [])]
    if missing:
        return JSONResponse({"error": f"Missing: {', '.join(missing)}"}, status_code=400)
    passengers = data.get("passengers") or []
    if not isinstance(passengers, list) or not passengers:
        return JSONResponse({"error": "At least one passenger is required"}, status_code=400)

    email = str(data["email"]).strip().lower()
    fare_total = float(data["fare"]) * len(passengers)
    method = str(data.get("payment_method", "UPI"))
    conn = db()
    try:
        with conn.cursor() as cur:
            ensure_table(cur)
            uid = user_id(cur, email)
            if not uid:
                return JSONResponse({"error": "User not found"}, status_code=404)
            pnr = str(int(hashlib.sha256(f"{data['flight_no']}{email}{data['date']}".encode()).hexdigest(), 16))[:8].upper()
            cur.execute(
                """INSERT INTO flight_bookings
                   (user_id, airline, flight_no, from_ap, to_ap, travel_class, journey_date,
                    pnr, passengers_json, fare, payment_method)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (uid, data["airline"], data["flight_no"], str(data["from"]).upper(),
                 str(data["to"]).upper(), data["travel_class"], data["date"],
                 pnr, json.dumps(passengers), fare_total, method),
            )
            return JSONResponse({
                "message": "Flight booked", "pnr": pnr, "fare": fare_total,
                "airline": data["airline"], "flight_no": data["flight_no"],
                "passengers": len(passengers),
            }, status_code=201)
    finally:
        conn.close()
