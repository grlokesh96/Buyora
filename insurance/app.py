"""Insurance microservice — real insurers + plan types + quote + purchase.

Deterministic premium calculation; persists to insurance_policies. No external APIs.
"""
import hashlib

from flask import jsonify, request

from common import (
    create_app, get_db_connection, get_json_payload, require_fields,
    fetch_user_by_email,
)

app = create_app("insurance")

# Real insurers grouped by plan type they offer.
INSURERS = {
    "term": [
        {"id": "lic-term", "name": "LIC Tech Term", "base": 8000},
        {"id": "hdfc-life-term", "name": "HDFC Life Click 2 Protect", "base": 9500},
        {"id": "icici-pru-term", "name": "ICICI Pru iProtect Smart", "base": 9000},
        {"id": "maxlife-term", "name": "Max Life Smart Secure Plus", "base": 8800},
    ],
    "health": [
        {"id": "star-health", "name": "Star Health Comprehensive", "base": 12000},
        {"id": "hdfc-ergo-health", "name": "HDFC ERGO Optima Secure", "base": 13500},
        {"id": "icici-lombard-health", "name": "ICICI Lombard Complete Health", "base": 12800},
        {"id": "niva-bupa", "name": "Niva Bupa ReAssure", "base": 11500},
    ],
    "motor": [
        {"id": "icici-lombard-motor", "name": "ICICI Lombard Motor", "base": 6500},
        {"id": "bajaj-allianz-motor", "name": "Bajaj Allianz Motor", "base": 6000},
        {"id": "tata-aig-motor", "name": "Tata AIG Auto Secure", "base": 6200},
        {"id": "digit-motor", "name": "Digit Motor Insurance", "base": 5500},
    ],
}

PLAN_TYPES = [
    {"code": "term", "name": "Term Life"},
    {"code": "health", "name": "Health"},
    {"code": "motor", "name": "Motor"},
]


def ensure_table(cursor):
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS insurance_policies (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            plan_type VARCHAR(30) NOT NULL,
            insurer VARCHAR(150) NOT NULL,
            sum_assured DECIMAL(12, 2) NOT NULL,
            premium DECIMAL(10, 2) NOT NULL,
            payment_method VARCHAR(50) DEFAULT NULL,
            policy_number VARCHAR(30) NOT NULL,
            status VARCHAR(50) NOT NULL DEFAULT 'active',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_insurance_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
        """
    )


def premium(base, sum_assured, age):
    """Deterministic annual premium from base rate, cover, and age."""
    cover_factor = 1 + (float(sum_assured) / 5000000.0)
    age_factor = 1 + max(0, (int(age) - 25)) * 0.02
    return round(base * cover_factor * age_factor, 0)


@app.route("/api/insurance/plans", methods=["GET"])
def plans():
    return jsonify({"plan_types": PLAN_TYPES, "insurers": INSURERS}), 200


@app.route("/api/insurance/quote", methods=["POST"])
def quote():
    data = get_json_payload()
    err = require_fields(data, ["plan_type", "insurer_id", "sum_assured", "age"])
    if err:
        return err
    insurers = INSURERS.get(data["plan_type"], [])
    insurer = next((i for i in insurers if i["id"] == data["insurer_id"]), None)
    if not insurer:
        return jsonify({"error": "Invalid insurer"}), 400
    try:
        sum_assured = float(data["sum_assured"])
        age_val = int(data["age"])
    except (TypeError, ValueError):
        return jsonify({"error": "sum_assured must be a number and age an integer"}), 400
    prem = premium(insurer["base"], sum_assured, age_val)
    return jsonify({
        "insurer": insurer["name"], "plan_type": data["plan_type"],
        "sum_assured": sum_assured, "premium": prem,
    }), 200


@app.route("/api/insurance/buy", methods=["POST"])
def buy():
    data = get_json_payload()
    err = require_fields(data, ["email", "plan_type", "insurer_id", "sum_assured", "premium"])
    if err:
        return err
    insurers = INSURERS.get(data["plan_type"], [])
    insurer = next((i for i in insurers if i["id"] == data["insurer_id"]), None)
    if not insurer:
        return jsonify({"error": "Invalid insurer"}), 400
    email = data["email"].strip().lower()
    method = str(data.get("payment_method", "UPI"))
    try:
        sum_assured = float(data["sum_assured"])
        prem_val = float(data["premium"])
    except (TypeError, ValueError):
        return jsonify({"error": "sum_assured and premium must be numbers"}), 400
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            ensure_table(cursor)
            conn.commit()
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            policy_no = "POL" + str(int(hashlib.sha256(f"{data['insurer_id']}{email}".encode()).hexdigest(), 16))[:10]
            cursor.execute(
                """INSERT INTO insurance_policies
                   (user_id, plan_type, insurer, sum_assured, premium, payment_method, policy_number)
                   VALUES (%s,%s,%s,%s,%s,%s,%s)""",
                (user["id"], data["plan_type"], insurer["name"], sum_assured,
                 prem_val, method, policy_no),
            )
            conn.commit()
            return jsonify({
                "message": "Policy purchased", "policy_number": policy_no,
                "insurer": insurer["name"], "premium": prem_val,
            }), 201
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
