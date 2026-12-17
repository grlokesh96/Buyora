import base64
import hashlib
import hmac
import json
import os
import urllib.request
from urllib.parse import quote

from flask import jsonify, request

from common import (
    create_app, get_db_connection, get_json_payload, require_fields,
    fetch_user_by_email, serialize_payment_row, payment_config,
)

app = create_app("payments")

# Merchant UPI VPA + optional gateway keys come from env vars injected by the
# `payment-credentials` K8s Secret (synced from AWS Secrets Manager by the
# manifest/External Secrets Operator). App code never calls AWS.
#
# REAL VERIFIED PAYMENTS via Razorpay (gateway="razorpay"):
#   - gateway_key    = Razorpay Key ID (rzp_test_... / rzp_live_...)
#   - gateway_secret = Razorpay Key Secret
# Flow: /razorpay/order (backend creates order) -> frontend Razorpay checkout
# collects real money -> /razorpay/verify checks the HMAC-SHA256 signature so an
# order can ONLY be confirmed on a genuinely captured payment. Money settles to
# the merchant's own bank account configured in Razorpay.


def _razorpay_enabled():
    cfg = payment_config()
    return (cfg.get("gateway") or "").strip().lower() == "razorpay" \
        and bool((cfg.get("gateway_key") or "").strip()) \
        and bool((cfg.get("gateway_secret") or "").strip())


@app.route("/api/payments/config", methods=["GET"])
def payments_config_public():
    """Public, non-secret info the frontend needs to render the right pay UI:
    whether a real gateway is active and (if so) the publishable Key ID + UPI VPA.
    The Key SECRET is never exposed."""
    cfg = payment_config()
    rzp = _razorpay_enabled()
    return jsonify({
        "gateway": "razorpay" if rzp else "",
        "razorpay_key_id": cfg.get("gateway_key", "") if rzp else "",
        "upi_vpa": cfg.get("upi_vpa", ""),
        "upi_name": cfg.get("upi_name", "Flipkart E-commerce"),
    }), 200


@app.route("/api/payments/razorpay/order", methods=["POST"])
def razorpay_create_order():
    """Create a Razorpay order server-side (amount in paise). Returns the order
    id the frontend checkout needs. Requires live/test gateway keys."""
    if not _razorpay_enabled():
        return jsonify({"error": "Online payment gateway is not configured"}), 503
    data = get_json_payload()
    try:
        amount = float(data.get("amount"))
    except (TypeError, ValueError):
        return jsonify({"error": "amount must be a number"}), 400
    if amount <= 0:
        return jsonify({"error": "amount must be greater than zero"}), 400

    cfg = payment_config()
    key_id = cfg["gateway_key"].strip()
    key_secret = cfg["gateway_secret"].strip()
    body = json.dumps({
        "amount": int(round(amount * 100)),  # paise
        "currency": "INR",
        "receipt": str(data.get("receipt") or f"rcpt_{os.urandom(4).hex()}"),
        "payment_capture": 1,
    }).encode()

    req = urllib.request.Request(
        "https://api.razorpay.com/v1/orders", data=body, method="POST"
    )
    token = base64.b64encode(f"{key_id}:{key_secret}".encode()).decode()
    req.add_header("Authorization", f"Basic {token}")
    req.add_header("Content-Type", "application/json")
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            order = json.loads(resp.read().decode())
    except Exception as exc:  # pragma: no cover
        return jsonify({"error": f"Could not create payment order: {exc}"}), 502

    return jsonify({
        "order_id": order.get("id"),
        "amount": order.get("amount"),
        "currency": order.get("currency"),
        "razorpay_key_id": key_id,
    }), 201


@app.route("/api/payments/razorpay/verify", methods=["POST"])
def razorpay_verify():
    """Verify a completed Razorpay payment via HMAC-SHA256 of
    "<order_id>|<payment_id>" using the Key Secret. Only a signature match
    proves the payment was genuinely captured."""
    if not _razorpay_enabled():
        return jsonify({"error": "Online payment gateway is not configured"}), 503
    data = get_json_payload()
    err = require_fields(data, ["razorpay_order_id", "razorpay_payment_id", "razorpay_signature"])
    if err:
        return err
    cfg = payment_config()
    secret = cfg["gateway_secret"].strip().encode()
    msg = f"{data['razorpay_order_id']}|{data['razorpay_payment_id']}".encode()
    expected = hmac.new(secret, msg, hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, str(data["razorpay_signature"])):
        return jsonify({"verified": False, "error": "Payment signature verification failed"}), 400
    return jsonify({"verified": True, "payment_id": data["razorpay_payment_id"]}), 200


@app.route("/api/payments/upi-intent", methods=["GET"])
def upi_intent():
    """Return a real upi://pay intent link + QR payload built from the secret VPA.

    Scanning/opening this in any UPI app sends the exact amount to the merchant
    UPI configured in Secrets Manager. Change the secret -> new UPI, no redeploy.
    """
    amount = request.args.get("amount", "").strip()
    note = request.args.get("note", "Flipkart order").strip()
    try:
        amt = round(float(amount), 2)
    except (TypeError, ValueError):
        return jsonify({"error": "A valid amount is required"}), 400
    if amt <= 0:
        return jsonify({"error": "Amount must be greater than zero"}), 400

    cfg = payment_config()
    vpa = (cfg.get("upi_vpa") or "").strip()
    payee = (cfg.get("upi_name") or "Flipkart E-commerce").strip()
    if not vpa:
        return jsonify({"error": "Merchant UPI is not configured yet"}), 503

    # Standard UPI deep link (NPCI spec). tn = transaction note, cu = currency.
    link = (
        f"upi://pay?pa={quote(vpa)}&pn={quote(payee)}"
        f"&am={amt:.2f}&cu=INR&tn={quote(note)}"
    )
    return jsonify({
        "upi_link": link,
        "vpa": vpa,
        "payee": payee,
        "amount": amt,
        "gateway_configured": bool((cfg.get("gateway") or "").strip()),
    }), 200


@app.route("/api/payments", methods=["POST"])
@app.route("/api/payments/", methods=["POST"])
def create_payment():
    data = get_json_payload()
    err = require_fields(data, ["email", "payment_method", "amount"])
    if err:
        return err
    email = data["email"].strip().lower()
    payment_type = str(data.get("payment_type", "payment")).strip() or "payment"
    payment_method = data["payment_method"].strip()
    try:
        amount = float(data["amount"])
    except (TypeError, ValueError):
        return jsonify({"error": "amount must be a number"}), 400
    status = str(data.get("status", "paid")).strip() or "paid"
    transaction_reference = str(data.get("transaction_reference", "")).strip() or None
    notes = str(data.get("notes", "")).strip() or None
    order_id = data.get("order_id")
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            cursor.execute(
                "INSERT INTO payments (user_id, order_id, payment_type, payment_method, amount, status, transaction_reference, notes) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                (user["id"], order_id, payment_type, payment_method, amount, status, transaction_reference, notes),
            )
            conn.commit()
            return jsonify({"message": "Payment saved successfully", "payment_id": cursor.lastrowid}), 201
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


@app.route("/api/payments", methods=["GET"])
@app.route("/api/payments/", methods=["GET"])
def get_payments():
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
                "SELECT id, order_id, payment_type, payment_method, amount, status, transaction_reference, notes, created_at FROM payments WHERE user_id = %s ORDER BY created_at DESC, id DESC",
                (user["id"],),
            )
            payments = [serialize_payment_row(row) for row in cursor.fetchall()]
            return jsonify({"payments": payments}), 200
    finally:
        conn.close()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
