# Trains microservice (Python/FastAPI) — real stations/trains + search + booking.
# REST: /api/trains/stations, /api/trains/search, /api/trains/book
import hashlib
import json
import os

import pymysql
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from data import STATIONS, CLASSES, TRAINS, BASE_PER_KM

app = FastAPI(title="trains-service")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

STATION_BY_CODE = {s["code"]: s for s in STATIONS}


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
        CREATE TABLE IF NOT EXISTS train_bookings (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            train_no VARCHAR(20) NOT NULL,
            train_name VARCHAR(150) DEFAULT NULL,
            from_station VARCHAR(120) NOT NULL,
            to_station VARCHAR(120) NOT NULL,
            travel_class VARCHAR(10) NOT NULL,
            journey_date VARCHAR(20) NOT NULL,
            pnr VARCHAR(20) NOT NULL,
            passengers_json TEXT NOT NULL,
            fare DECIMAL(10, 2) NOT NULL,
            payment_method VARCHAR(50) DEFAULT NULL,
            status VARCHAR(50) NOT NULL DEFAULT 'confirmed',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_train_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
        """
    )


def user_id(cur, email):
    cur.execute("SELECT id FROM users WHERE email = %s", (email,))
    row = cur.fetchone()
    return row["id"] if row else None


def class_fare(km, mult):
    return round(km * BASE_PER_KM * mult, 0)


def availability(train_no, cls, date):
    """Deterministic simulated availability per train/class/date."""
    h = int(hashlib.sha256(f"{train_no}{cls}{date}".encode()).hexdigest(), 16)
    n = h % 120
    if n == 0:
        return "WL 5"
    if n < 15:
        return "RAC 12"
    return f"AVL {n}"


@app.get("/healthz")
def healthz():
    return {"status": "healthy", "service": "trains"}


@app.get("/api/trains/stations")
def stations():
    return {"stations": STATIONS}


@app.post("/api/trains/search")
async def search(request: Request):
    data = await request.json()
    frm = str(data.get("from", "")).upper().strip()
    to = str(data.get("to", "")).upper().strip()
    date = str(data.get("date", "")).strip()
    if not frm or not to or not date:
        return JSONResponse({"error": "from, to and date are required"}, status_code=400)
    if frm == to:
        return JSONResponse({"error": "Origin and destination cannot be the same"}, status_code=400)
    results = []
    for t in TRAINS:
        if t["from"] == frm and t["to"] == to:
            classes = [
                {
                    "code": c["code"], "name": c["name"],
                    "fare": class_fare(t["km"], c["mult"]),
                    "availability": availability(t["no"], c["code"], date),
                }
                for c in CLASSES
            ]
            results.append({
                "no": t["no"], "name": t["name"],
                "from": STATION_BY_CODE.get(t["from"], {}).get("name", t["from"]),
                "to": STATION_BY_CODE.get(t["to"], {}).get("name", t["to"]),
                "dep": t["dep"], "arr": t["arr"], "km": t["km"], "classes": classes,
            })
    return {"date": date, "trains": results}


@app.post("/api/trains/book")
async def book(request: Request):
    data = await request.json()
    required = ["email", "train_no", "travel_class", "date", "passengers"]
    missing = [f for f in required if not data.get(f)]
    if missing:
        return JSONResponse({"error": f"Missing: {', '.join(missing)}"}, status_code=400)
    passengers = data.get("passengers") or []
    if not isinstance(passengers, list) or not passengers:
        return JSONResponse({"error": "At least one passenger is required"}, status_code=400)

    train = next((t for t in TRAINS if t["no"] == str(data["train_no"])), None)
    if not train:
        return JSONResponse({"error": "Train not found"}, status_code=404)
    cls = next((c for c in CLASSES if c["code"] == data["travel_class"]), None)
    if not cls:
        return JSONResponse({"error": "Invalid class"}, status_code=400)

    fare = class_fare(train["km"], cls["mult"]) * len(passengers)
    email = str(data["email"]).strip().lower()
    method = str(data.get("payment_method", "UPI"))
    conn = db()
    try:
        with conn.cursor() as cur:
            ensure_table(cur)
            uid = user_id(cur, email)
            if not uid:
                return JSONResponse({"error": "User not found"}, status_code=404)
            pnr = str(int(hashlib.sha256(f"{data['train_no']}{email}{data['date']}".encode()).hexdigest(), 16))[:10]
            cur.execute(
                """INSERT INTO train_bookings
                   (user_id, train_no, train_name, from_station, to_station, travel_class,
                    journey_date, pnr, passengers_json, fare, payment_method)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (uid, train["no"], train["name"],
                 STATION_BY_CODE.get(train["from"], {}).get("name", train["from"]),
                 STATION_BY_CODE.get(train["to"], {}).get("name", train["to"]),
                 cls["code"], data["date"], pnr, json.dumps(passengers), fare, method),
            )
            return JSONResponse({
                "message": "Train ticket booked", "pnr": pnr, "fare": fare,
                "train": train["name"], "class": cls["name"], "passengers": len(passengers),
            }, status_code=201)
    finally:
        conn.close()
