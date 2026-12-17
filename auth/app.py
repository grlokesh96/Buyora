import random
from datetime import datetime, timedelta

import pymysql
from flask import jsonify
from flask_mail import Mail, Message
from werkzeug.security import check_password_hash, generate_password_hash

from common import (
    create_app, get_db_connection, get_json_payload, require_fields,
    validate_password_strength, should_require_daily_login_otp,
    build_signup_otp_email, build_login_otp_email,
)

app = create_app("auth")
mail = Mail(app)


@app.route("/api/signup/request", methods=["POST"])
@app.route("/api/signup/request/", methods=["POST"])
def signup_request():
    data = get_json_payload()
    err = require_fields(data, ["username", "email", "password"])
    if err:
        return err

    email = data["email"].strip().lower()
    username = data["username"].strip()
    full_name = data.get("full_name", username).strip() or username
    password = data["password"].strip()
    password_error = validate_password_strength(password)
    if password_error:
        return jsonify({"error": password_error}), 400

    password_hash = generate_password_hash(password)
    otp = str(random.randint(100000, 999999))
    expiry = datetime.now() + timedelta(minutes=10)

    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT id FROM users WHERE email = %s OR username = %s", (email, username))
            if cursor.fetchone():
                return jsonify({"error": "User already exists"}), 409
            cursor.execute(
                """
                INSERT INTO pending_signups (email, username, full_name, password_hash, otp_code, otp_expiry)
                VALUES (%s, %s, %s, %s, %s, %s)
                ON DUPLICATE KEY UPDATE
                    username = VALUES(username), full_name = VALUES(full_name),
                    password_hash = VALUES(password_hash), otp_code = VALUES(otp_code),
                    otp_expiry = VALUES(otp_expiry)
                """,
                (email, username, full_name, password_hash, otp, expiry),
            )
            conn.commit()

        if app.config["MAIL_USERNAME"] and app.config["MAIL_PASSWORD"]:
            text_body, html_body = build_signup_otp_email(username, otp)
            msg = Message("Flipkart E-commerce - Verify Registration",
                          sender=app.config["MAIL_DEFAULT_SENDER"], recipients=[email])
            msg.body = text_body
            msg.html = html_body
            mail.send(msg)
        return jsonify({"message": "OTP sent to email!"}), 200
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


@app.route("/api/signup/verify", methods=["POST"])
@app.route("/api/signup/verify/", methods=["POST"])
def signup_verify():
    data = get_json_payload()
    err = require_fields(data, ["email", "otp"])
    if err:
        return err

    email = data["email"].strip().lower()
    user_otp = data["otp"].strip()

    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM pending_signups WHERE email = %s", (email,))
            pending = cursor.fetchone()
            if not pending:
                return jsonify({"error": "Signup request not found"}), 404
            if pending["otp_code"] != user_otp or datetime.now() >= pending["otp_expiry"]:
                return jsonify({"error": "Invalid or expired OTP"}), 401
            cursor.execute(
                "INSERT INTO users (username, full_name, email, password) VALUES (%s, %s, %s, %s)",
                (pending["username"], pending["full_name"], pending["email"], pending["password_hash"]),
            )
            cursor.execute("DELETE FROM pending_signups WHERE email = %s", (email,))
            conn.commit()
            return jsonify({
                "message": "Account created successfully!",
                "user": {"username": pending["username"], "full_name": pending["full_name"], "email": pending["email"]},
            }), 201
    except pymysql.MySQLError:
        conn.rollback()
        return jsonify({"error": "User already exists"}), 409
    finally:
        conn.close()


@app.route("/api/login/request", methods=["POST"])
@app.route("/api/login/request/", methods=["POST"])
def login_request():
    data = get_json_payload()
    err = require_fields(data, ["email", "password"])
    if err:
        return err

    email = data["email"].strip().lower()
    password = data["password"].strip()

    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
            user = cursor.fetchone()
            if not user or not check_password_hash(user["password"], password):
                return jsonify({"error": "Invalid credentials"}), 401

            if not should_require_daily_login_otp(user):
                cursor.execute("UPDATE users SET otp_code = NULL, otp_expiry = NULL WHERE email = %s", (email,))
                conn.commit()
                return jsonify({
                    "message": "Login successful", "otp_required": False,
                    "user": {"id": user["id"], "username": user["username"], "full_name": user["full_name"],
                             "email": user["email"], "address": user["address"], "phone": user["phone"]},
                }), 200

            otp = str(random.randint(100000, 999999))
            expiry = datetime.now() + timedelta(minutes=5)
            cursor.execute("UPDATE users SET otp_code = %s, otp_expiry = %s WHERE email = %s", (otp, expiry, email))
            conn.commit()

        if app.config["MAIL_USERNAME"] and app.config["MAIL_PASSWORD"]:
            text_body, html_body = build_login_otp_email(otp)
            msg = Message("Flipkart E-commerce - Login OTP",
                          sender=app.config["MAIL_DEFAULT_SENDER"], recipients=[email])
            msg.body = text_body
            msg.html = html_body
            mail.send(msg)
        return jsonify({"message": "OTP sent to email", "otp_required": True}), 200
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


@app.route("/api/login/verify", methods=["POST"])
@app.route("/api/login/verify/", methods=["POST"])
def login_verify():
    data = get_json_payload()
    err = require_fields(data, ["email", "otp"])
    if err:
        return err

    email = data["email"].strip().lower()
    user_otp = data["otp"].strip()

    conn = get_db_connection()
    try:
        with conn.cursor() as cursor:
            cursor.execute("SELECT * FROM users WHERE email = %s AND otp_code = %s", (email, user_otp))
            user = cursor.fetchone()
            # Guard against a NULL otp_expiry (comparing datetime to None raises).
            if not user or not user.get("otp_expiry") or datetime.now() >= user["otp_expiry"]:
                return jsonify({"error": "Invalid or expired OTP"}), 401
            cursor.execute(
                "UPDATE users SET otp_code = NULL, otp_expiry = NULL, last_login_otp_verified_at = %s WHERE id = %s",
                (datetime.now(), user["id"]),
            )
            conn.commit()
            return jsonify({
                "message": "Login successful",
                "user": {"id": user["id"], "username": user["username"], "full_name": user["full_name"],
                         "email": user["email"], "address": user["address"], "phone": user["phone"]},
            }), 200
    except Exception as exc:
        conn.rollback()
        return jsonify({"error": str(exc)}), 500
    finally:
        conn.close()


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000)
