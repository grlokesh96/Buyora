"""Bills microservice — DTH recharge + electricity bill payment.

Ships real provider/board reference data and performs deterministic bill
simulation (amounts, references). Persists to bill_payments. No external APIs.
"""
import hashlib

from flask import jsonify, request

from common import (
    create_app, get_db_connection, get_json_payload, require_fields,
    fetch_user_by_email,
)

app = create_app("bills")

# ---- Real reference data -------------------------------------------------
DTH_PROVIDERS = {
    "tata-play": {
        "name": "Tata Play",
        "packs": [
            {"name": "Hindi Value HD", "amount": 299, "validity": "1 month"},
            {"name": "Dhamaka Sports HD", "amount": 549, "validity": "1 month"},
            {"name": "South Value HD", "amount": 349, "validity": "1 month"},
            {"name": "Premium All HD", "amount": 799, "validity": "1 month"},
        ],
    },
    "airtel-dtv": {
        "name": "Airtel Digital TV",
        "packs": [
            {"name": "Value Lite", "amount": 279, "validity": "1 month"},
            {"name": "Entertainment HD", "amount": 499, "validity": "1 month"},
            {"name": "Mega HD", "amount": 699, "validity": "1 month"},
        ],
    },
    "dish-tv": {
        "name": "Dish TV",
        "packs": [
            {"name": "Super Family", "amount": 259, "validity": "1 month"},
            {"name": "Titanium Combo", "amount": 459, "validity": "1 month"},
            {"name": "All India HD", "amount": 639, "validity": "1 month"},
        ],
    },
    "d2h": {
        "name": "d2h",
        "packs": [
            {"name": "Gold Combo", "amount": 289, "validity": "1 month"},
            {"name": "Platinum HD", "amount": 529, "validity": "1 month"},
            {"name": "Maha Bachat HD", "amount": 749, "validity": "1 month"},
        ],
    },
    "sun-direct": {
        "name": "Sun Direct",
        "packs": [
            {"name": "South Tamil HD", "amount": 249, "validity": "1 month"},
            {"name": "South Combo HD", "amount": 429, "validity": "1 month"},
        ],
    },
}

# Real electricity boards grouped by state.
ELECTRICITY_BOARDS = [
    {"code": "TSSPDCL", "name": "TS Southern Power Distribution (TSSPDCL)", "state": "Telangana"},
    {"code": "TGNPDCL", "name": "TS Northern Power Distribution (TGNPDCL)", "state": "Telangana"},
    {"code": "APSPDCL", "name": "AP Southern Power Distribution (APSPDCL)", "state": "Andhra Pradesh"},
    {"code": "APEPDCL", "name": "AP Eastern Power Distribution (APEPDCL)", "state": "Andhra Pradesh"},
    {"code": "MSEDCL", "name": "Maharashtra State Electricity (MSEDCL)", "state": "Maharashtra"},
    {"code": "BESCOM", "name": "Bangalore Electricity Supply (BESCOM)", "state": "Karnataka"},
    {"code": "TNEB", "name": "Tamil Nadu Electricity Board (TNEB)", "state": "Tamil Nadu"},
    {"code": "BSES-RAJDHANI", "name": "BSES Rajdhani Power", "state": "Delhi"},
    {"code": "BSES-YAMUNA", "name": "BSES Yamuna Power", "state": "Delhi"},
    {"code": "CESC", "name": "CESC Limited", "state": "West Bengal"},
    {"code": "PSPCL", "name": "Punjab State Power (PSPCL)", "state": "Punjab"},
    {"code": "UPPCL", "name": "UP Power Corporation (UPPCL)", "state": "Uttar Pradesh"},
]


def ensure_table(cursor):
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS bill_payments (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            bill_type VARCHAR(30) NOT NULL,
            provider VARCHAR(120) NOT NULL,
            account_ref VARCHAR(120) NOT NULL,
            amount DECIMAL(10, 2) NOT NULL,
            payment_method VARCHAR(50) DEFAULT NULL,
            status VARCHAR(50) NOT NULL DEFAULT 'paid',
            transaction_reference VARCHAR(150) DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_bill_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
        """
    )


def deterministic_amount(seed, low, high):
    """Stable pseudo-amount for a given account number (pure function)."""
    h = int(hashlib.sha256(seed.encode()).hexdigest(), 16)
    return round(low + (h % (high - low + 1)), 2)


def persist_bill(bill_type, provider, account_ref, amount, method, email):
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            ensure_table(cursor)
            conn.commit()
            user = fetch_user_by_email(cursor, email)
            if not user:
                return None, (jsonify({"error": "User not found"}), 404)
            ref = f"BILL-{provider[:4].upper()}-{deterministic_amount(account_ref + str(amount), 100000, 999999):.0f}"
            status = "pending" if method == "COD" else "paid"
            cursor.execute(
                """INSERT INTO bill_payments
                   (user_id, bill_type, provider, account_ref, amount, payment_method, status, transaction_reference)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
                (user["id"], bill_type, provider, account_ref, amount, method, status, ref),
            )
            conn.commit()
            return ref, None
    finally:
        conn.close()


# ---- DTH -----------------------------------------------------------------
@app.route("/api/bills/dth/providers", methods=["GET"])
def dth_providers():
    return jsonify({
        "providers": [{"id": k, "name": v["name"], "packs": v["packs"]}
                      for k, v in DTH_PROVIDERS.items()]
    }), 200


@app.route("/api/bills/dth", methods=["POST"])
def dth_pay():
    data = get_json_payload()
    err = require_fields(data, ["email", "provider", "subscriber_no", "amount"])
    if err:
        return err
    provider = DTH_PROVIDERS.get(data["provider"], {}).get("name", data["provider"])
    try:
        amount = float(data["amount"])
    except (TypeError, ValueError):
        return jsonify({"error": "amount must be a number"}), 400
    ref, error = persist_bill(
        "dth", provider, str(data["subscriber_no"]).strip(),
        amount, str(data.get("payment_method", "UPI")),
        data["email"].strip().lower(),
    )
    if error:
        return error
    return jsonify({"message": "DTH recharge successful", "transaction_reference": ref}), 201


# ---- Electricity ---------------------------------------------------------
@app.route("/api/bills/electricity/boards", methods=["GET"])
def electricity_boards():
    return jsonify({"boards": ELECTRICITY_BOARDS}), 200


@app.route("/api/bills/electricity/fetch", methods=["POST"])
def electricity_fetch():
    data = get_json_payload()
    err = require_fields(data, ["board", "consumer_no"])
    if err:
        return err
    consumer = str(data["consumer_no"]).strip()
    amount = deterministic_amount(data["board"] + consumer, 300, 4500)
    due_day = 5 + (int(hashlib.sha256(consumer.encode()).hexdigest(), 16) % 20)
    return jsonify({
        "board": data["board"],
        "consumer_no": consumer,
        "amount": amount,
        "due_date": f"day {due_day} of this month",
    }), 200


@app.route("/api/bills/electricity/pay", methods=["POST"])
def electricity_pay():
    data = get_json_payload()
    err = require_fields(data, ["email", "board", "consumer_no", "amount"])
    if err:
        return err
    try:
        amount = float(data["amount"])
    except (TypeError, ValueError):
        return jsonify({"error": "amount must be a number"}), 400
    ref, error = persist_bill(
        "electricity", str(data["board"]), str(data["consumer_no"]).strip(),
        amount, str(data.get("payment_method", "UPI")),
        data["email"].strip().lower(),
    )
    if error:
        return error
    return jsonify({"message": "Electricity bill paid", "transaction_reference": ref}), 201


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
