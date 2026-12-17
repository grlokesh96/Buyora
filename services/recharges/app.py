from datetime import datetime

from flask import jsonify, request
from flask_mail import Mail

from common import (
    create_app, get_db_connection, get_json_payload, require_fields,
    fetch_user_by_email, serialize_recharge_row, build_recharge_receipt, send_email_async,
)

app = create_app("recharges")
mail = Mail(app)


@app.route("/api/recharges", methods=["POST"])
@app.route("/api/recharges/", methods=["POST"])
def create_recharge():
    data = get_json_payload()
    err = require_fields(data, ["email", "mobile_number", "operator_name", "amount", "payment_method"])
    if err:
        return err
    email = data["email"].strip().lower()
    mobile_number = str(data["mobile_number"]).strip()
    operator_name = str(data["operator_name"]).strip()
    plan_name = str(data.get("plan_name", "")).strip() or None
    try:
        amount = float(data["amount"])
    except (TypeError, ValueError):
        return jsonify({"error": "amount must be a number"}), 400
    payment_method = str(data["payment_method"]).strip()
    status = str(data.get("status", "success")).strip() or "success"
    transaction_reference = str(data.get("transaction_reference", "")).strip() or None
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            cursor.execute(
                "INSERT INTO recharges (user_id, mobile_number, operator_name, plan_name, amount, payment_method, status, transaction_reference) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                (user["id"], mobile_number, operator_name, plan_name, amount, payment_method, status, transaction_reference),
            )
            recharge_id = cursor.lastrowid
            cursor.execute(
                "INSERT INTO payments (user_id, order_id, payment_type, payment_method, amount, status, transaction_reference, notes) VALUES (%s, NULL, %s, %s, %s, %s, %s, %s)",
                (user["id"], "recharge", payment_method, amount, status, transaction_reference, f"Recharge for {mobile_number} ({operator_name})"),
            )
            conn.commit()

            recharge_payload = {
                "id": recharge_id, "email": email, "mobile_number": mobile_number,
                "operator_name": operator_name, "plan_name": plan_name, "amount": amount,
                "payment_method": payment_method, "status": status,
                "transaction_reference": transaction_reference,
                "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            }
            email_queued = bool(app.config["MAIL_USERNAME"] and app.config["MAIL_PASSWORD"])
            if email_queued:
                text_body, html_body = build_recharge_receipt(recharge_payload)
                send_email_async(app, mail, f"Flipkart Pay Recharge Receipt #{recharge_id}", email, text_body, html_body)

            return jsonify({
                "message": "Recharge saved successfully", "recharge_id": recharge_id,
                "email_queued": email_queued, "recharge": recharge_payload,
            }), 201
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


@app.route("/api/recharges", methods=["GET"])
@app.route("/api/recharges/", methods=["GET"])
def get_recharges():
    email = request.args.get("email", "").strip().lower()
    if not email:
        return jsonify({"error": "Email is required"}), 400
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            cursor.execute(
                "SELECT id, mobile_number, operator_name, plan_name, amount, payment_method, status, transaction_reference, created_at FROM recharges WHERE user_id = %s ORDER BY created_at DESC, id DESC",
                (user["id"],),
            )
            recharges = [serialize_recharge_row(row) for row in cursor.fetchall()]
            return jsonify({"recharges": recharges}), 200
    finally:
        conn.close()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
