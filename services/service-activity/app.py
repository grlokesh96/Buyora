from flask import jsonify, request

from common import (
    create_app, get_db_connection, get_json_payload, require_fields,
    fetch_user_by_email, ensure_service_activity_table, serialize_service_activity_row,
)

app = create_app("service-activity")


@app.route("/api/service-activity", methods=["POST"])
@app.route("/api/service-activity/", methods=["POST"])
def create_service_activity():
    data = get_json_payload()
    err = require_fields(data, ["email", "service_name"])
    if err:
        return err
    email = data["email"].strip().lower()
    service_name = str(data["service_name"]).strip()
    service_path = str(data.get("service_path", "")).strip() or None
    activity_type = str(data.get("activity_type", "open")).strip() or "open"
    note = str(data.get("note", "")).strip() or None
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            ensure_service_activity_table(cursor)
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            cursor.execute(
                "INSERT INTO service_activity (user_id, service_name, service_path, activity_type, note) VALUES (%s, %s, %s, %s, %s)",
                (user["id"], service_name, service_path, activity_type, note),
            )
            conn.commit()
            return jsonify({"message": "Service activity saved", "activity_id": cursor.lastrowid}), 201
    finally:
        conn.close()


@app.route("/api/service-activity", methods=["GET"])
@app.route("/api/service-activity/", methods=["GET"])
def get_service_activity():
    email = request.args.get("email", "").strip().lower()
    if not email:
        return jsonify({"error": "Email is required"}), 400
    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            ensure_service_activity_table(cursor)
            user = fetch_user_by_email(cursor, email)
            if not user:
                return jsonify({"error": "User not found"}), 404
            cursor.execute(
                "SELECT id, service_name, service_path, activity_type, note, created_at FROM service_activity WHERE user_id = %s ORDER BY created_at DESC, id DESC",
                (user["id"],),
            )
            activities = [serialize_service_activity_row(row) for row in cursor.fetchall()]
            return jsonify({"activities": activities}), 200
    finally:
        conn.close()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
