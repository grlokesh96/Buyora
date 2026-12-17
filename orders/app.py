import os
from datetime import datetime

import requests
from flask import jsonify, request
from flask_mail import Mail

from common import (
    create_app, get_db_connection, get_json_payload, require_fields,
    fetch_user_by_email, fetch_cart, ensure_order_tables, normalize_order_item,
    serialize_order_item, build_order_receipt, send_email_async,
    build_receipt_pdf, send_email_with_pdf, build_delivery_email,
)

app = create_app("orders")
mail = Mail(app)

# payments-service base URL (in-cluster). orders calls it over HTTP so the
# payment is recorded by the payments service -> this produces a real
# distributed trace spanning orders -> payments in Jaeger (OpenTelemetry
# propagates the trace context on the instrumented `requests` call). Overridable
# via env; defaults to the in-cluster Service DNS name.
PAYMENTS_URL = os.getenv("PAYMENTS_URL", "http://payments-service:80")


@app.route("/api/orders", methods=["POST"])
@app.route("/api/orders/", methods=["POST"])
def create_order():
    data = get_json_payload()
    err = require_fields(data, ["email", "shipping_name", "shipping_address"])
    if err:
        return err

    email = data["email"].strip().lower()
    shipping_name = data["shipping_name"].strip()
    shipping_address = data["shipping_address"].strip()
    shipping_phone = str(data.get("shipping_phone", "")).strip() or None
    status = str(data.get("status", "placed")).strip() or "placed"
    payment_method = str(data.get("payment_method", "")).strip() or None
    payment_status = str(data.get("payment_status", "paid")).strip() or "paid"
    transaction_reference = str(data.get("transaction_reference", "")).strip() or None
    payment_notes = str(data.get("payment_notes", "")).strip() or None

    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            ensure_order_tables(cursor)
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404

            cart = fetch_cart(cursor, user["id"])
            request_items = [normalize_order_item(i) for i in (data.get("items") or []) if isinstance(i, dict)]
            order_items = cart["items"] or request_items
            order_total = round(sum(float(i.get("subtotal") or (float(i.get("price") or 0) * int(i.get("quantity") or 1))) for i in order_items), 2)
            if not order_items:
                return jsonify({"error": "Cart is empty"}), 400

            cursor.execute(
                "INSERT INTO orders (user_id, shipping_name, shipping_email, shipping_address, shipping_phone, total_amount, payment_method, status) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                (user["id"], shipping_name, email, shipping_address, shipping_phone, order_total, payment_method, status),
            )
            order_id = cursor.lastrowid
            for item in order_items:
                cursor.execute(
                    "INSERT INTO order_items (order_id, product_id, product_name, product_image, price, quantity) VALUES (%s, %s, %s, %s, %s, %s)",
                    (order_id, item["product_id"], item["product_name"], item["product_image"], item["price"], item["quantity"]),
                )
            cursor.execute("DELETE FROM cart_items WHERE user_id = %s", (user["id"],))
            cursor.execute(
                "UPDATE users SET full_name = %s, address = %s, phone = COALESCE(%s, phone) WHERE id = %s",
                (shipping_name, shipping_address, shipping_phone, user["id"]),
            )
            order_payload = {
                "id": order_id, "shipping_name": shipping_name, "shipping_email": email,
                "shipping_address": shipping_address, "shipping_phone": shipping_phone,
                "total_amount": order_total, "status": status, "payment_method": payment_method,
                "payment_status": payment_status, "transaction_reference": transaction_reference,
                "payment_notes": payment_notes, "created_at": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                "items": [serialize_order_item(i) for i in order_items],
            }
            conn.commit()

            # Record the payment by CALLING the payments service over HTTP (not a
            # local DB insert). This creates a real distributed trace
            # orders -> payments in Jaeger. If the call fails for any reason, fall
            # back to a direct DB insert so an order is never lost.
            if payment_method:
                payment_recorded = False
                try:
                    r = requests.post(
                        f"{PAYMENTS_URL}/api/payments",
                        json={
                            "email": email, "order_id": order_id,
                            "payment_type": "order", "payment_method": payment_method,
                            "amount": order_total, "status": payment_status,
                            "transaction_reference": transaction_reference,
                            "notes": payment_notes,
                        },
                        timeout=5,
                    )
                    payment_recorded = r.status_code in (200, 201)
                except Exception:
                    payment_recorded = False
                if not payment_recorded:
                    # Fallback: payments service unreachable -> record locally so
                    # the payment is never lost.
                    with conn.cursor() as pc:
                        pc.execute(
                            "INSERT INTO payments (user_id, order_id, payment_type, payment_method, amount, status, transaction_reference, notes) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                            (user["id"], order_id, "order", payment_method, order_total, payment_status, transaction_reference, payment_notes),
                        )
                    conn.commit()

            email_queued = bool(app.config["MAIL_USERNAME"] and app.config["MAIL_PASSWORD"])
            if email_queued:
                text_body, html_body = build_order_receipt(order_payload)
                # Detailed PDF receipt attached to the confirmation email.
                pdf = build_receipt_pdf({
                    "title": f"Order Receipt #{order_id}",
                    "ref": transaction_reference or f"ORD-{order_id}",
                    "date": order_payload["created_at"],
                    "name": shipping_name, "email": email,
                    "method": payment_method or "N/A", "status": payment_status,
                    "items": [{
                        "name": i["product_name"], "qty": i["quantity"],
                        "price": i["price"], "subtotal": i["subtotal"],
                    } for i in order_payload["items"]],
                    "total": order_total,
                })
                send_email_with_pdf(app, mail, f"Flipkart E-commerce - Order #{order_id}",
                                    email, text_body, html_body, pdf_bytes=pdf,
                                    pdf_name=f"receipt_order_{order_id}.pdf")
                # Separate delivery/shipment confirmation email.
                d_text, d_html = build_delivery_email(order_payload)
                send_email_async(app, mail, f"Your Flipkart order #{order_id} is on the way",
                                 email, d_text, d_html)

            return jsonify({
                "message": "Order placed successfully", "order_id": order_id,
                "total_amount": order_total, "email_queued": email_queued, "order": order_payload,
            }), 201
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


@app.route("/api/orders", methods=["GET"])
@app.route("/api/orders/", methods=["GET"])
def get_orders():
    email = request.args.get("email", "").strip().lower()
    if not email:
        return jsonify({"error": "Email is required"}), 400
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            ensure_order_tables(cursor)
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            cursor.execute(
                "SELECT id, shipping_name, shipping_email, shipping_address, shipping_phone, total_amount, status, created_at FROM orders WHERE user_id = %s ORDER BY created_at DESC, id DESC",
                (user["id"],),
            )
            orders = cursor.fetchall()
            for order in orders:
                cursor.execute(
                    "SELECT product_id, product_name, product_image, price, quantity FROM order_items WHERE order_id = %s ORDER BY id ASC",
                    (order["id"],),
                )
                items = cursor.fetchall()
                order["items"] = [{
                    "product_id": i["product_id"], "product_name": i["product_name"], "product_image": i["product_image"],
                    "price": float(i["price"]), "quantity": i["quantity"], "subtotal": float(i["price"]) * i["quantity"],
                } for i in items]
                order["total_amount"] = float(order["total_amount"])
                order["created_at"] = order["created_at"].isoformat() if order["created_at"] else None
            return jsonify({"orders": orders}), 200
    finally:
        conn.close()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
