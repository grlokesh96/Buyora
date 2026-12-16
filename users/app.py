from flask import jsonify

from common import create_app, get_db_connection, get_json_payload, fetch_user_by_email

app = create_app("users")


@app.route("/api/users/<path:email>", methods=["GET"])
def get_user_profile(email):
    normalized_email = email.strip().lower()
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            user = fetch_user_by_email(cursor, normalized_email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            return jsonify({"user": {
                "id": user["id"], "username": user["username"], "full_name": user["full_name"],
                "email": user["email"], "address": user["address"], "phone": user["phone"],
            }}), 200
    finally:
        conn.close()


@app.route("/api/users/<path:email>", methods=["PUT"])
def update_user_profile(email):
    data = get_json_payload()
    normalized_email = email.strip().lower()
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            user = fetch_user_by_email(cursor, normalized_email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            full_name = data.get("full_name", user["full_name"] or user["username"])
            address = data.get("address", user["address"])
            phone = data.get("phone", user["phone"])
            cursor.execute(
                "UPDATE users SET full_name = %s, address = %s, phone = %s WHERE id = %s",
                (full_name, address, phone, user["id"]),
            )
            conn.commit()
            return jsonify({"message": "Profile updated successfully"}), 200
    finally:
        conn.close()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
