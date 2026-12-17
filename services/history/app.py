from flask import jsonify, request

from common import (
    create_app, get_db_connection, ensure_order_tables, ensure_service_activity_table,
    fetch_user_by_email, serialize_payment_row, serialize_recharge_row,
    serialize_service_activity_row,
)

app = create_app("history")


@app.route("/api/history", methods=["GET"])
def get_user_history():
    email = request.args.get("email", "").strip().lower()
    if not email:
        return jsonify({"error": "Email is required"}), 400
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            ensure_order_tables(cursor)
            ensure_service_activity_table(cursor)
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404

            # Orders + items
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

            # Payments
            cursor.execute(
                "SELECT id, order_id, payment_type, payment_method, amount, status, transaction_reference, notes, created_at FROM payments WHERE user_id = %s ORDER BY created_at DESC, id DESC",
                (user["id"],),
            )
            payments = [serialize_payment_row(r) for r in cursor.fetchall()]

            # Recharges
            cursor.execute(
                "SELECT id, mobile_number, operator_name, plan_name, amount, payment_method, status, transaction_reference, created_at FROM recharges WHERE user_id = %s ORDER BY created_at DESC, id DESC",
                (user["id"],),
            )
            recharges = [serialize_recharge_row(r) for r in cursor.fetchall()]

            # Service activity
            cursor.execute(
                "SELECT id, service_name, service_path, activity_type, note, created_at FROM service_activity WHERE user_id = %s ORDER BY created_at DESC, id DESC",
                (user["id"],),
            )
            activity = [serialize_service_activity_row(r) for r in cursor.fetchall()]

            # Bills + all bookings (from the payments/booking microservices).
            bills = fetch_optional(
                cursor, user["id"],
                "SELECT id, bill_type, provider, account_ref, amount, payment_method, status, transaction_reference, created_at FROM bill_payments WHERE user_id = %s ORDER BY id DESC",
            )
            metro = fetch_optional(
                cursor, user["id"],
                "SELECT id, city, from_station, to_station, fare, payment_method, token, status, created_at FROM metro_bookings WHERE user_id = %s ORDER BY id DESC",
            )
            trains = fetch_optional(
                cursor, user["id"],
                "SELECT id, train_no, train_name, from_station, to_station, travel_class, journey_date, pnr, fare, payment_method, status, created_at FROM train_bookings WHERE user_id = %s ORDER BY id DESC",
            )
            buses = fetch_optional(
                cursor, user["id"],
                "SELECT id, operator, bus_type, from_city, to_city, journey_date, fare, payment_method, ticket_ref, status, created_at FROM bus_bookings WHERE user_id = %s ORDER BY id DESC",
            )
            flights = fetch_optional(
                cursor, user["id"],
                "SELECT id, airline, flight_no, from_ap, to_ap, travel_class, journey_date, pnr, fare, payment_method, status, created_at FROM flight_bookings WHERE user_id = %s ORDER BY id DESC",
            )
            movies = fetch_optional(
                cursor, user["id"],
                "SELECT id, city, theatre, movie, show_datetime, screen_format, seats_json, amount, payment_method, booking_ref, status, created_at FROM movie_bookings WHERE user_id = %s ORDER BY id DESC",
            )
            hotels = fetch_optional(
                cursor, user["id"],
                "SELECT id, city, hotel, room_type, checkin, nights, amount, payment_method, booking_ref, status, created_at FROM hotel_bookings WHERE user_id = %s ORDER BY id DESC",
            )
            events = fetch_optional(
                cursor, user["id"],
                "SELECT id, city, event_name, venue, event_date, seat_category, tickets, amount, payment_method, booking_ref, status, created_at FROM event_bookings WHERE user_id = %s ORDER BY id DESC",
            )
            insurance = fetch_optional(
                cursor, user["id"],
                "SELECT id, plan_type, insurer, sum_assured, premium, payment_method, policy_number, status, created_at FROM insurance_policies WHERE user_id = %s ORDER BY id DESC",
            )
            support = fetch_optional(
                cursor, user["id"],
                "SELECT id, subject, category, message, ticket_ref, status, created_at FROM support_tickets WHERE user_id = %s ORDER BY id DESC",
            )

            return jsonify({
                "orders": orders, "payments": payments,
                "recharges": recharges, "service_activity": activity,
                "bills": bills, "metro_bookings": metro, "train_bookings": trains,
                "bus_bookings": buses, "flight_bookings": flights, "movie_bookings": movies,
                "hotel_bookings": hotels, "event_bookings": events,
                "insurance_policies": insurance, "support_tickets": support,
            }), 200
    finally:
        conn.close()


def _iso(v):
    return v.isoformat() if hasattr(v, "isoformat") else v


def fetch_optional(cursor, user_id, query):
    """Query a booking table that may not exist yet; return [] on any failure.

    Serializes Decimal/datetime to JSON-safe values.
    """
    try:
        cursor.execute(query, (user_id,))
        rows = cursor.fetchall()
    except Exception:
        return []
    out = []
    for row in rows:
        item = {}
        for k, v in row.items():
            if hasattr(v, "isoformat"):
                item[k] = v.isoformat()
            elif isinstance(v, (int, str)) or v is None:
                item[k] = v
            else:
                item[k] = float(v)
        out.append(item)
    return out


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
