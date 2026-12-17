# Flipkart E-commerce — search microservice (Python / FastAPI)
# REST contract: GET/POST/DELETE /api/search
import os

import pymysql
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

app = FastAPI(title="search-service")
app.add_middleware(
    CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"]
)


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
        CREATE TABLE IF NOT EXISTS search (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            item_key VARCHAR(150) NOT NULL,
            item_name VARCHAR(255) DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_search_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
        """
    )


def user_id(cur, email):
    cur.execute("SELECT id FROM users WHERE email = %s", (email,))
    row = cur.fetchone()
    return row["id"] if row else None


@app.get("/healthz")
def healthz():
    return {"status": "healthy", "service": "search"}


@app.get("/api/search")
def list_items(email: str = ""):
    email = email.strip().lower()
    if not email:
        return JSONResponse({"error": "Email is required"}, status_code=400)
    conn = db()
    try:
        with conn.cursor() as cur:
            ensure_table(cur)
            uid = user_id(cur, email)
            if not uid:
                return JSONResponse({"error": "User not found"}, status_code=404)
            cur.execute(
                "SELECT id, item_key, item_name FROM search WHERE user_id = %s ORDER BY id DESC",
                (uid,),
            )
            return {"items": cur.fetchall()}
    finally:
        conn.close()


@app.post("/api/search")
async def add_item(request: Request):
    data = await request.json()
    email = str(data.get("email", "")).strip().lower()
    item_key = str(data.get("item_key", "")).strip()
    if not email or not item_key:
        return JSONResponse({"error": "Email and item_key are required"}, status_code=400)
    conn = db()
    try:
        with conn.cursor() as cur:
            ensure_table(cur)
            uid = user_id(cur, email)
            if not uid:
                return JSONResponse({"error": "User not found"}, status_code=404)
            cur.execute(
                "INSERT INTO search (user_id, item_key, item_name) VALUES (%s, %s, %s)",
                (uid, item_key, data.get("item_name")),
            )
            return JSONResponse({"message": "Search saved"}, status_code=201)
    finally:
        conn.close()


@app.delete("/api/search")
async def delete_item(request: Request):
    data = await request.json()
    email = str(data.get("email", "")).strip().lower()
    item_key = str(data.get("item_key", "")).strip()
    if not email or not item_key:
        return JSONResponse({"error": "Email and item_key are required"}, status_code=400)
    conn = db()
    try:
        with conn.cursor() as cur:
            ensure_table(cur)
            uid = user_id(cur, email)
            if not uid:
                return JSONResponse({"error": "User not found"}, status_code=404)
            cur.execute("DELETE FROM search WHERE user_id = %s AND item_key = %s", (uid, item_key))
            return {"message": "Search removed"}
    finally:
        conn.close()
