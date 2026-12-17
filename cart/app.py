from flask import jsonify, request

from common import (
    create_app, get_db_connection, get_json_payload, require_fields,
    fetch_user_by_email, fetch_cart,
)

app = create_app("cart")


@app.route("/api/cart", methods=["GET"])
@app.route("/api/cart/", methods=["GET"])
def get_cart():
    email = request.args.get("email", "").strip().lower()
    if not email:
        return jsonify({"error": "Email is required"}), 400
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            return jsonify(fetch_cart(cursor, user["id"])), 200
    finally:
        conn.close()


@app.route("/api/cart/items", methods=["POST"])
@app.route("/api/cart/items/", methods=["POST"])
def add_cart_item():
    data = get_json_payload()
    err = require_fields(data, ["email", "product_id", "product_name", "price"])
    if err:
        return err
    email = data["email"].strip().lower()
    product_id = str(data["product_id"]).strip()
    product_name = str(data["product_name"]).strip()
    product_image = str(data.get("product_image", "")).strip() or None
    product_description = str(data.get("product_description", "")).strip() or None
    # Validate numeric fields instead of letting float()/int() raise a bare 500.
    try:
        price = float(data["price"])
        quantity = max(int(data.get("quantity", 1)), 1)
    except (TypeError, ValueError):
        return jsonify({"error": "price must be a number and quantity an integer"}), 400
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            cursor.execute(
                """
                INSERT INTO cart_items
                    (user_id, product_id, product_name, product_image, product_description, price, quantity)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                ON DUPLICATE KEY UPDATE
                    product_name = VALUES(product_name), product_image = VALUES(product_image),
                    product_description = VALUES(product_description), price = VALUES(price),
                    quantity = quantity + VALUES(quantity)
                """,
                (user["id"], product_id, product_name, product_image, product_description, price, quantity),
            )
            conn.commit()
            return jsonify({"message": "Item added to cart"}), 201
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


@app.route("/api/cart/items", methods=["PUT"])
@app.route("/api/cart/items/", methods=["PUT"])
def update_cart_item():
    data = get_json_payload()
    err = require_fields(data, ["email", "product_id", "quantity"])
    if err:
        return err
    email = data["email"].strip().lower()
    product_id = str(data["product_id"]).strip()
    try:
        quantity = int(data["quantity"])
    except (TypeError, ValueError):
        return jsonify({"error": "quantity must be an integer"}), 400
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            if quantity <= 0:
                cursor.execute("DELETE FROM cart_items WHERE user_id = %s AND product_id = %s", (user["id"], product_id))
            else:
                cursor.execute("UPDATE cart_items SET quantity = %s WHERE user_id = %s AND product_id = %s",
                               (quantity, user["id"], product_id))
            conn.commit()
            return jsonify({"message": "Cart updated"}), 200
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


@app.route("/api/cart/items", methods=["DELETE"])
@app.route("/api/cart/items/", methods=["DELETE"])
def delete_cart_item():
    data = get_json_payload()
    email = str(data.get("email", "")).strip().lower()
    product_id = str(data.get("product_id", "")).strip()
    if not email or not product_id:
        return jsonify({"error": "Email and product_id are required"}), 400
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            cursor.execute("DELETE FROM cart_items WHERE user_id = %s AND product_id = %s", (user["id"], product_id))
            conn.commit()
            return jsonify({"message": "Item removed from cart"}), 200
    finally:
        conn.close()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
