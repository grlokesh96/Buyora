"""Shared backend code for all Flipkart E-commerce microservices.

Every service copies this file into its image and imports what it needs:
region resolution, Secrets Manager loading, DB connection, mail, validators,
serializers, and table-ensure helpers. Keeping this shared avoids duplicating
logic across the 8 services while letting each run independently.
"""

import json
import os
import random
import re
import threading
from html import escape
from datetime import datetime, timedelta

import pymysql
from flask import Flask, jsonify, request
from flask_mail import Mail, Message
from werkzeug.security import check_password_hash, generate_password_hash

try:
    from dotenv import load_dotenv
    load_dotenv()
except Exception:
    pass


def resolve_region():
    region = os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION")
    if region:
        return region
    try:
        import urllib.request

        token_req = urllib.request.Request(
            "http://169.254.169.254/latest/api/token",
            method="PUT",
            headers={"X-aws-ec2-metadata-token-ttl-seconds": "60"},
        )
        token = urllib.request.urlopen(token_req, timeout=1).read().decode()
        region_req = urllib.request.Request(
            "http://169.254.169.254/latest/meta-data/placement/region",
            headers={"X-aws-ec2-metadata-token": token},
        )
        return urllib.request.urlopen(region_req, timeout=1).read().decode().strip()
    except Exception:
        return None


AWS_REGION = resolve_region()

# ---------------------------------------------------------------------------
# Secrets are read ONLY from environment variables. The Kubernetes manifests
# pull them from AWS Secrets Manager (via the External Secrets Operator, which
# syncs SM -> native K8s Secrets) and inject them with `envFrom`. Application
# code never calls the AWS SDK — this is the standard "manifest reads SM" model.
#
# Injected by the `db-credentials` secret:   DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME
# Injected by the `mail-credentials` secret:  MAIL_SERVER, MAIL_PORT, MAIL_USERNAME,
#                                             MAIL_PASSWORD, MAIL_SENDER, MAIL_USE_TLS
# Injected by the `payment-credentials` secret: UPI_VPA, UPI_NAME, GATEWAY, GATEWAY_KEY,
#                                               GATEWAY_SECRET
# ---------------------------------------------------------------------------

db_config = {
    "host": os.getenv("DB_HOST", ""),
    "user": os.getenv("DB_USER", ""),
    "password": os.getenv("DB_PASSWORD", ""),
    "database": os.getenv("DB_NAME", "flipkart_ecommerce"),
    "port": int(os.getenv("DB_PORT", "3306")),
}

_mail_username = os.getenv("MAIL_USERNAME", "")
_mail_sender = os.getenv("MAIL_SENDER", "") or _mail_username
_default_mail_server = f"email-smtp.{AWS_REGION}.amazonaws.com" if AWS_REGION else "email-smtp.us-east-1.amazonaws.com"


def payment_config():
    """Merchant payment config from env (injected by the payment-credentials secret)."""
    return {
        "upi_vpa": os.getenv("UPI_VPA", ""),
        "upi_name": os.getenv("UPI_NAME", "Flipkart E-commerce"),
        "gateway": os.getenv("GATEWAY", ""),
        "gateway_key": os.getenv("GATEWAY_KEY", ""),
        "gateway_secret": os.getenv("GATEWAY_SECRET", ""),
    }


def _init_tracing(app, service_name):
    """Wire OpenTelemetry tracing into this Flask app so spans show up in Jaeger.

    Zero-config for callers: it reads OTEL_EXPORTER_OTLP_ENDPOINT (set in the
    backend ConfigMap to the in-cluster OTel collector) and auto-instruments
    Flask, outbound requests, and PyMySQL. If the OTel libraries or the endpoint
    are not present, it silently no-ops so services never fail to start because
    of tracing. The service name shown in Jaeger is the microservice name.
    """
    endpoint = os.getenv("OTEL_EXPORTER_OTLP_ENDPOINT")
    if not endpoint:
        return  # tracing not configured -> skip
    try:
        from opentelemetry import trace
        from opentelemetry.sdk.resources import Resource
        from opentelemetry.sdk.trace import TracerProvider
        from opentelemetry.sdk.trace.export import BatchSpanProcessor
        from opentelemetry.exporter.otlp.proto.grpc.trace_exporter import OTLPSpanExporter
        from opentelemetry.instrumentation.flask import FlaskInstrumentor

        provider = TracerProvider(resource=Resource.create({"service.name": service_name}))
        provider.add_span_processor(BatchSpanProcessor(OTLPSpanExporter(endpoint=endpoint, insecure=True)))
        trace.set_tracer_provider(provider)
        FlaskInstrumentor().instrument_app(app)
        # Best-effort: instrument outbound HTTP + DB if those libs are installed.
        try:
            from opentelemetry.instrumentation.requests import RequestsInstrumentor
            RequestsInstrumentor().instrument()
        except Exception:
            pass
        try:
            from opentelemetry.instrumentation.pymysql import PyMySQLInstrumentor
            PyMySQLInstrumentor().instrument()
        except Exception:
            pass
    except Exception:
        # Any import/wiring failure must not break the service.
        pass


def create_app(service_name):
    """Build a Flask app with shared CORS + mail config for a given service."""
    app = Flask(service_name)
    _init_tracing(app, service_name)

    @app.before_request
    def handle_cors_preflight():
        if request.method == "OPTIONS":
            return "", 204

    @app.after_request
    def add_cors_headers(response):
        response.headers["Access-Control-Allow-Origin"] = "*"
        response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS"
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"
        return response

    app.config.update(
        MAIL_SERVER=os.getenv("MAIL_SERVER", _default_mail_server),
        MAIL_PORT=int(os.getenv("MAIL_PORT", "587")),
        MAIL_USE_TLS=str(os.getenv("MAIL_USE_TLS", "true")).lower() == "true",
        MAIL_USERNAME=_mail_username,
        MAIL_PASSWORD=os.getenv("MAIL_PASSWORD", ""),
        MAIL_DEFAULT_SENDER=_mail_sender,
    )

    @app.route("/healthz", methods=["GET"])
    def healthz():
        return jsonify({"status": "healthy", "service": service_name}), 200

    return app


def get_db_connection():
    return pymysql.connect(
        host=db_config["host"],
        user=db_config["user"],
        password=db_config["password"],
        database=db_config["database"],
        port=db_config["port"],
        cursorclass=pymysql.cursors.DictCursor,
        autocommit=False,
    )


def get_json_payload():
    return request.get_json(silent=True) or {}


def require_fields(data, fields):
    missing = [field for field in fields if not str(data.get(field, "")).strip()]
    if missing:
        return jsonify({"error": f"Missing required fields: {', '.join(missing)}"}), 400
    return None


def validate_password_strength(password):
    if len(password) < 8:
        return "Password must be at least 8 characters."
    if not re.search(r"[A-Z]", password):
        return "Password must include at least one uppercase letter."
    if not re.search(r"[a-z]", password):
        return "Password must include at least one lowercase letter."
    if not re.search(r"\d", password):
        return "Password must include at least one number."
    if not re.search(r"[^A-Za-z0-9]", password):
        return "Password must include at least one special character."
    return None


def serialize_cart_row(row):
    return {
        "id": row["id"],
        "product_id": row["product_id"],
        "product_name": row["product_name"],
        "product_image": row["product_image"],
        "product_description": row["product_description"],
        "price": float(row["price"]),
        "quantity": row["quantity"],
        "subtotal": float(row["price"]) * row["quantity"],
        "updated_at": row["updated_at"].isoformat() if row["updated_at"] else None,
    }


def fetch_user_by_email(cursor, email):
    cursor.execute(
        """
        SELECT id, username, full_name, email, address, phone, otp_code, otp_expiry,
               last_login_otp_verified_at
        FROM users
        WHERE email = %s
        """,
        (email,),
    )
    return cursor.fetchone()


def should_require_daily_login_otp(user):
    last_verified = user.get("last_login_otp_verified_at")
    if not last_verified:
        return True
    return last_verified.date() != datetime.now().date()


def fetch_cart(cursor, user_id):
    cursor.execute(
        """
        SELECT id, product_id, product_name, product_image, product_description,
               price, quantity, updated_at
        FROM cart_items
        WHERE user_id = %s
        ORDER BY updated_at DESC, id DESC
        """,
        (user_id,),
    )
    rows = cursor.fetchall()
    items = [serialize_cart_row(row) for row in rows]
    total = round(sum(item["subtotal"] for item in items), 2)
    return {"items": items, "total": total}


def serialize_payment_row(row):
    return {
        "id": row["id"],
        "order_id": row["order_id"],
        "payment_type": row["payment_type"],
        "payment_method": row["payment_method"],
        "amount": float(row["amount"]),
        "status": row["status"],
        "transaction_reference": row["transaction_reference"],
        "notes": row["notes"],
        "created_at": row["created_at"].isoformat() if row["created_at"] else None,
    }


def serialize_recharge_row(row):
    return {
        "id": row["id"],
        "mobile_number": row["mobile_number"],
        "operator_name": row["operator_name"],
        "plan_name": row["plan_name"],
        "amount": float(row["amount"]),
        "payment_method": row["payment_method"],
        "status": row["status"],
        "transaction_reference": row["transaction_reference"],
        "created_at": row["created_at"].isoformat() if row["created_at"] else None,
    }


def serialize_service_activity_row(row):
    return {
        "id": row["id"],
        "service_name": row["service_name"],
        "service_path": row["service_path"],
        "activity_type": row["activity_type"],
        "note": row["note"],
        "created_at": row["created_at"].isoformat() if row["created_at"] else None,
    }


def serialize_order_item(item):
    return {
        "product_id": item["product_id"],
        "product_name": item["product_name"],
        "product_image": item["product_image"],
        "price": float(item["price"]),
        "quantity": item["quantity"],
        "subtotal": float(item["price"]) * item["quantity"],
    }


def normalize_order_item(item):
    price = float(item.get("price") or 0)
    quantity = max(int(item.get("quantity") or 1), 1)
    return {
        "product_id": str(item.get("product_id") or item.get("id") or "").strip() or "product",
        "product_name": str(item.get("product_name") or item.get("name") or "Product").strip(),
        "product_image": str(item.get("product_image") or item.get("image") or "").strip() or None,
        "price": price,
        "quantity": quantity,
        "subtotal": float(item.get("subtotal") or price * quantity),
    }


def ensure_service_activity_table(cursor):
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS service_activity (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            service_name VARCHAR(100) NOT NULL,
            service_path VARCHAR(255) DEFAULT NULL,
            activity_type VARCHAR(50) NOT NULL DEFAULT 'open',
            note VARCHAR(255) DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            CONSTRAINT fk_service_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
        """
    )


def ensure_order_tables(cursor):
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS orders (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            shipping_name VARCHAR(150) NOT NULL,
            shipping_email VARCHAR(150) NOT NULL,
            shipping_address TEXT NOT NULL,
            shipping_phone VARCHAR(20) DEFAULT NULL,
            total_amount DECIMAL(10, 2) NOT NULL,
            payment_method VARCHAR(80) DEFAULT NULL,
            status VARCHAR(50) NOT NULL DEFAULT 'placed',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
        """
    )
    cursor.execute(
        """
        CREATE TABLE IF NOT EXISTS order_items (
            id INT AUTO_INCREMENT PRIMARY KEY,
            order_id INT NOT NULL,
            product_id VARCHAR(100) NOT NULL,
            product_name VARCHAR(255) NOT NULL,
            product_image TEXT DEFAULT NULL,
            price DECIMAL(10, 2) NOT NULL,
            quantity INT NOT NULL DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
        )
        """
    )
    # Backfill payment_method on clusters whose `orders` table was created before
    # this column existed. MySQL has no "ADD COLUMN IF NOT EXISTS", so guard it.
    cursor.execute(
        """
        SELECT COUNT(*) AS c FROM information_schema.columns
        WHERE table_schema = DATABASE() AND table_name = 'orders'
          AND column_name = 'payment_method'
        """
    )
    row = cursor.fetchone()
    has_col = (row.get("c") if isinstance(row, dict) else row[0]) if row else 0
    if not has_col:
        cursor.execute("ALTER TABLE orders ADD COLUMN payment_method VARCHAR(80) DEFAULT NULL AFTER total_amount")


# ---------------------------------------------------------------------------
# Branded HTML email template (blue header + yellow stripe + white card + footer)
# Matches the Flipkart E-commerce design: #2874F0 blue, #FFE11B yellow accent.
# All email builders wrap their inner content with _email_shell().
# ---------------------------------------------------------------------------
_BRAND_BLUE = "#2874F0"
_BRAND_YELLOW = "#FFE11B"
_NAVY = "#0b1f44"
_GREY = "#5b6472"


def _email_shell(inner_html):
    """Wrap inner content in the shared branded header/card/footer chrome."""
    return f"""
<div style="background:#eceef3;padding:24px 0;font-family:Arial,Helvetica,sans-serif;">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0"
         style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 6px 24px rgba(16,24,64,0.10);">
    <tr>
      <td style="background:{_BRAND_BLUE};padding:22px 28px;">
        <span style="display:inline-block;background:{_BRAND_YELLOW};color:{_BRAND_BLUE};font-weight:900;
                     font-size:20px;border-radius:8px;padding:4px 10px;margin-right:10px;">f</span>
        <span style="color:#ffffff;font-size:22px;font-weight:800;font-style:italic;vertical-align:middle;">Flipkart</span>
        <span style="color:#dce7ff;font-size:13px;vertical-align:middle;margin-left:6px;">E-commerce</span>
      </td>
    </tr>
    <tr><td style="height:5px;background:{_BRAND_YELLOW};"></td></tr>
    <tr><td style="padding:32px 28px 8px;text-align:center;">{inner_html}</td></tr>
    <tr>
      <td style="padding:18px 28px;background:#f6f7f9;color:{_GREY};font-size:12px;
                 border-top:1px solid #eceef3;text-align:center;">
        &copy; Flipkart E-commerce &nbsp;&middot;&nbsp; Help &nbsp;&middot;&nbsp; Privacy &nbsp;&middot;&nbsp; Unsubscribe
      </td>
    </tr>
  </table>
</div>
"""


def _otp_boxes(code):
    """Render the OTP as separated rounded digit boxes."""
    boxes = "".join(
        f"<td style='padding:0 5px;'><div style='width:46px;height:58px;line-height:58px;"
        f"border:1.5px solid #cfe0ff;border-radius:10px;color:{_BRAND_BLUE};"
        f"font-size:28px;font-weight:800;text-align:center;'>{escape(str(ch))}</div></td>"
        for ch in str(code)
    )
    return f"<table role='presentation' cellpadding='0' cellspacing='0' style='margin:0 auto 24px;'><tr>{boxes}</tr></table>"


def _button(label, bg=_BRAND_BLUE):
    return (
        f"<a href='#' style='display:inline-block;background:{bg};color:#fff;text-decoration:none;"
        f"font-weight:800;font-size:16px;padding:14px 40px;border-radius:10px;'>{escape(label)} &rarr;</a>"
    )


def build_signup_otp_email(username, otp):
    """Registration verification OTP email (text, html)."""
    text = f"Hello {username}, your Flipkart E-commerce registration OTP is {otp}. It expires in 10 minutes."
    inner = f"""
      <div style="font-size:40px;margin-bottom:10px;">&#128274;</div>
      <h1 style="color:{_NAVY};font-size:28px;margin:0 0 10px;">Verify your account</h1>
      <p style="color:{_GREY};font-size:15px;margin:0 0 22px;line-height:1.5;">
        Use the code below to complete your sign in.<br>It expires in 10 minutes.</p>
      {_otp_boxes(otp)}
      {_button("Verify Now")}
      <p style="color:{_GREY};font-size:12px;margin:26px 0 0;border-top:1px solid #eceef3;padding-top:16px;">
        If you didn&rsquo;t request this, you can ignore this email.</p>
    """
    return text, _email_shell(inner)


def build_login_otp_email(otp):
    """Login verification OTP email (text, html)."""
    text = f"Your Flipkart E-commerce login OTP is {otp}. It expires in 5 minutes."
    inner = f"""
      <div style="font-size:40px;margin-bottom:10px;">&#128274;</div>
      <h1 style="color:{_NAVY};font-size:28px;margin:0 0 10px;">Login Verification</h1>
      <p style="color:{_GREY};font-size:15px;margin:0 0 22px;line-height:1.5;">
        Here is your one-time login code.<br>It expires in 5 minutes.</p>
      {_otp_boxes(otp)}
      {_button("Log In")}
      <p style="color:{_GREY};font-size:12px;margin:26px 0 0;border-top:1px solid #eceef3;padding-top:16px;">
        If you didn&rsquo;t request this, you can ignore this email.</p>
    """
    return text, _email_shell(inner)


def build_order_receipt(order_payload):
    items = order_payload.get("items") or []
    total_quantity = sum(int(item.get("quantity") or 0) for item in items)
    payment_method = order_payload.get("payment_method") or "Not provided"
    payment_status = order_payload.get("payment_status") or "Not provided"
    transaction_reference = order_payload.get("transaction_reference") or "Not provided"
    payment_notes = order_payload.get("payment_notes") or "Not provided"
    shipping_phone = order_payload.get("shipping_phone") or "Not provided"
    shipping_address = order_payload.get("shipping_address") or "Not provided"

    item_lines = "\n".join(
        [
            (
                f"{index}. Product ID: {item.get('product_id') or 'Not provided'}\n"
                f"   Name: {item.get('product_name') or 'Product'}\n"
                f"   Quantity: {int(item.get('quantity') or 0)}\n"
                f"   Unit Price: Rs. {float(item.get('price') or 0):.2f}\n"
                f"   Subtotal: Rs. {float(item.get('subtotal') or 0):.2f}"
            )
            for index, item in enumerate(items, start=1)
        ]
    ) or "No item details found."

    text_body = (
        f"Hello {order_payload['shipping_name']},\n\n"
        f"Your Flipkart E-commerce order #{order_payload['id']} has been placed successfully.\n\n"
        f"Order ID: {order_payload['id']}\n"
        f"Order Date: {order_payload['created_at']}\n"
        f"Order Status: {order_payload['status']}\n"
        f"Payment Method: {payment_method}\n"
        f"Payment Status: {payment_status}\n\n"
        "Products Purchased\n------------------\n"
        f"{item_lines}\n\n"
        f"Total Quantity: {total_quantity}\n"
        f"Total Paid: Rs. {float(order_payload['total_amount']):.2f}\n\n"
        "Thank you for shopping with Flipkart E-commerce."
    )

    html_lines = "".join(
        [
            (
                "<tr>"
                f"<td style='padding:10px 8px;border-bottom:1px solid #eceef3;color:#0b1f44;'>{escape(str(item.get('product_name') or 'Product'))}</td>"
                f"<td style='padding:10px 8px;border-bottom:1px solid #eceef3;text-align:center;color:#5b6472;'>{int(item.get('quantity') or 0)}</td>"
                f"<td style='padding:10px 8px;border-bottom:1px solid #eceef3;text-align:right;color:#5b6472;'>Rs {float(item.get('price') or 0):.2f}</td>"
                f"<td style='padding:10px 8px;border-bottom:1px solid #eceef3;text-align:right;color:#5b6472;'>Rs {float(item.get('subtotal') or 0):.2f}</td>"
                "</tr>"
            )
            for item in items
        ]
    ) or "<tr><td colspan='4' style='padding:10px 8px;'>No item details found.</td></tr>"

    inner = f"""
      <div style="width:72px;height:72px;line-height:72px;margin:0 auto 14px;border-radius:50%;
                  background:#e6f6ec;color:#1aa260;font-size:38px;">&#10004;</div>
      <h1 style="color:{_NAVY};font-size:27px;margin:0 0 8px;">Order Confirmed &nbsp;#{order_payload['id']}</h1>
      <p style="color:{_GREY};font-size:15px;margin:0 0 22px;line-height:1.5;">
        Thank you for your purchase, your order has been placed successfully.</p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
             style="border:1px solid #eceef3;border-radius:10px;margin-bottom:24px;text-align:left;">
        <thead><tr style="background:#f6f9ff;">
          <th style="padding:10px 8px;color:#0b1f44;font-size:13px;">Product</th>
          <th style="padding:10px 8px;color:#0b1f44;font-size:13px;text-align:center;">Qty</th>
          <th style="padding:10px 8px;color:#0b1f44;font-size:13px;text-align:right;">Price</th>
          <th style="padding:10px 8px;color:#0b1f44;font-size:13px;text-align:right;">Subtotal</th>
        </tr></thead>
        <tbody>{html_lines}</tbody>
        <tfoot><tr>
          <td colspan="3" style="padding:12px 8px;text-align:right;font-weight:800;color:{_NAVY};">Total Paid:</td>
          <td style="padding:12px 8px;text-align:right;font-weight:800;color:{_BRAND_BLUE};font-size:17px;">Rs {float(order_payload['total_amount']):.2f}</td>
        </tr></tfoot>
      </table>
      {_button("Track Your Order")}
      <p style="color:{_GREY};font-size:12px;margin:26px 0 0;border-top:1px solid #eceef3;padding-top:16px;">
        We&rsquo;ll keep you updated with the latest status of your order.</p>
    """
    return text_body, _email_shell(inner)


def build_recharge_receipt(recharge_payload):
    text_body = (
        f"Hello {recharge_payload['email']},\n\n"
        f"Your Flipkart Pay recharge #{recharge_payload['id']} has been saved successfully.\n\n"
        f"Mobile Number: {recharge_payload['mobile_number']}\n"
        f"Operator: {recharge_payload['operator_name']}\n"
        f"Plan: {recharge_payload['plan_name'] or 'Custom plan'}\n"
        f"Amount Paid: Rs. {float(recharge_payload['amount']):.2f}\n"
        f"Payment Method: {recharge_payload['payment_method']}\n"
        f"Status: {recharge_payload['status']}\n"
        f"Date: {recharge_payload['created_at']}\n\n"
        "Thank you for using Flipkart Pay."
    )
    html_body = f"""
    <div style="font-family:Arial,sans-serif;max-width:680px;margin:0 auto;padding:24px;color:#202124;">
      <h2 style="margin-top:0;color:#1a73e8;">Flipkart Pay Recharge Receipt</h2>
      <p>Your recharge <strong>#{recharge_payload['id']}</strong> has been saved successfully.</p>
      <p>Mobile: {escape(str(recharge_payload['mobile_number']))}<br>
      Operator: {escape(str(recharge_payload['operator_name']))}<br>
      Amount: Rs. {float(recharge_payload['amount']):.2f}</p>
      <p>Thank you for using Flipkart Pay.</p>
    </div>
    """
    return text_body, html_body


def send_email_async(app, mail, subject, recipient, text_body, html_body):
    def worker():
        try:
            with app.app_context():
                if not app.config["MAIL_USERNAME"] or not app.config["MAIL_PASSWORD"]:
                    return
                msg = Message(subject, sender=app.config["MAIL_DEFAULT_SENDER"], recipients=[recipient])
                msg.body = text_body
                msg.html = html_body
                mail.send(msg)
        except Exception as exc:  # pragma: no cover
            app.logger.exception("Email send failed: %s", exc)

    threading.Thread(target=worker, daemon=True).start()


# ---------------------------------------------------------------------------
# PDF receipts + delivery emails (Task 20 / Requirement 16)
# ---------------------------------------------------------------------------
def build_receipt_pdf(receipt):
    """Render a detailed receipt PDF and return raw bytes.

    receipt = {
        title, ref, date, name, email, method, status,
        items: [{name, qty, price, subtotal}], total
    }
    Uses reportlab; no external service.
    """
    from io import BytesIO
    from reportlab.lib.pagesizes import A4
    from reportlab.lib.units import mm
    from reportlab.pdfgen import canvas

    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    width, height = A4
    y = height - 25 * mm

    c.setFillColorRGB(0.16, 0.45, 0.94)  # Flipkart blue
    c.setFont("Helvetica-Bold", 20)
    c.drawString(20 * mm, y, "Flipkart E-commerce")
    c.setFillColorRGB(0, 0, 0)
    c.setFont("Helvetica", 12)
    y -= 9 * mm
    c.drawString(20 * mm, y, receipt.get("title", "Payment Receipt"))

    y -= 12 * mm
    c.setFont("Helvetica", 10)
    for label, key in (("Reference", "ref"), ("Date", "date"), ("Name", "name"),
                       ("Email", "email"), ("Payment Method", "method"),
                       ("Status", "status")):
        val = str(receipt.get(key, "") or "-")
        c.drawString(20 * mm, y, f"{label}: {val}")
        y -= 6 * mm

    y -= 4 * mm
    c.setFont("Helvetica-Bold", 10)
    c.drawString(20 * mm, y, "Item")
    c.drawString(110 * mm, y, "Qty")
    c.drawString(130 * mm, y, "Price")
    c.drawString(160 * mm, y, "Subtotal")
    y -= 3 * mm
    c.line(20 * mm, y, 190 * mm, y)
    y -= 7 * mm

    c.setFont("Helvetica", 10)
    for it in receipt.get("items", []):
        if y < 30 * mm:
            c.showPage()
            y = height - 25 * mm
            c.setFont("Helvetica", 10)
        c.drawString(20 * mm, y, str(it.get("name", "Item"))[:48])
        c.drawString(110 * mm, y, str(it.get("qty", 1)))
        c.drawString(130 * mm, y, f"Rs. {float(it.get('price', 0)):.2f}")
        c.drawString(160 * mm, y, f"Rs. {float(it.get('subtotal', 0)):.2f}")
        y -= 6 * mm

    y -= 4 * mm
    c.line(20 * mm, y, 190 * mm, y)
    y -= 8 * mm
    c.setFont("Helvetica-Bold", 12)
    c.drawString(130 * mm, y, "Total:")
    c.drawString(160 * mm, y, f"Rs. {float(receipt.get('total', 0)):.2f}")

    y -= 16 * mm
    c.setFont("Helvetica-Oblique", 9)
    c.setFillColorRGB(0.4, 0.4, 0.4)
    c.drawString(20 * mm, y, "Thank you for shopping with Flipkart E-commerce.")

    c.showPage()
    c.save()
    return buf.getvalue()


def send_email_with_pdf(app, mail, subject, recipient, text_body, html_body,
                        pdf_bytes=None, pdf_name="receipt.pdf"):
    """Send an email (optionally with a PDF attachment) via SES, in the background."""
    def worker():
        try:
            with app.app_context():
                if not app.config.get("MAIL_USERNAME") or not app.config.get("MAIL_PASSWORD"):
                    return
                msg = Message(subject, sender=app.config["MAIL_DEFAULT_SENDER"], recipients=[recipient])
                msg.body = text_body
                msg.html = html_body
                if pdf_bytes:
                    msg.attach(pdf_name, "application/pdf", pdf_bytes)
                mail.send(msg)
        except Exception as exc:  # pragma: no cover
            app.logger.exception("Email w/ PDF send failed: %s", exc)

    threading.Thread(target=worker, daemon=True).start()


def build_delivery_email(order):
    """Return (text, html) for an e-commerce delivery/shipment confirmation."""
    from datetime import datetime, timedelta

    eta = (datetime.now() + timedelta(days=4)).strftime("%d %b %Y")
    tracking = f"FKL{abs(hash(str(order.get('id')))) % 10_000_000:07d}"
    items = order.get("items") or []
    item_lines = "\n".join(
        f"  - {i.get('product_name', 'Product')} x{i.get('quantity', 1)}" for i in items
    ) or "  - (items on file)"
    text = (
        f"Hello {order.get('shipping_name', 'Customer')},\n\n"
        f"Good news! Your order #{order.get('id')} is confirmed and being prepared for shipment.\n\n"
        f"Tracking ID: {tracking}\n"
        f"Estimated delivery: {eta}\n"
        f"Shipping to: {order.get('shipping_address', 'address on file')}\n\n"
        f"Items:\n{item_lines}\n\n"
        "You can track your order in the Orders section.\n\n"
        "Thank you for shopping with Flipkart E-commerce."
    )
    rows = "".join(
        f"<tr><td style='padding:10px 8px;border-bottom:1px solid #eceef3;color:#0b1f44;'>{escape(str(i.get('product_name','Product')))}</td>"
        f"<td style='padding:10px 8px;border-bottom:1px solid #eceef3;text-align:center;color:#5b6472;'>{int(i.get('quantity',1))}</td></tr>"
        for i in items
    ) or "<tr><td colspan='2' style='padding:10px 8px;'>Items on file</td></tr>"

    # 4-step progress tracker; "Shipped" is the active step.
    def _step(label, active=False, done=False):
        if done:
            dot = f"background:{_BRAND_BLUE};color:#fff;"
            mark = "&#10004;"
        elif active:
            dot = f"background:{_BRAND_BLUE};color:#fff;"
            mark = "&#128666;"
        else:
            dot = "background:#fff;border:2px solid #cfd6e4;color:#cfd6e4;"
            mark = "&nbsp;"
        lab_color = _BRAND_BLUE if active else _GREY
        return (
            f"<td style='text-align:center;width:25%;'>"
            f"<div style='width:30px;height:30px;line-height:30px;border-radius:50%;margin:0 auto 6px;{dot}'>{mark}</div>"
            f"<div style='font-size:12px;color:{lab_color};font-weight:{800 if active else 400};'>{label}</div></td>"
        )

    tracker = (
        "<table role='presentation' width='100%' cellpadding='0' cellspacing='0' style='margin:0 0 22px;'><tr>"
        + _step("Ordered", done=True) + _step("Packed", done=True)
        + _step("Shipped", active=True) + _step("Delivered")
        + "</tr></table>"
    )

    html = _email_shell(f"""
      <div style="font-size:38px;margin-bottom:12px;">&#128230;</div>
      <h1 style="color:{_NAVY};font-size:27px;margin:0 0 8px;">Your order is on the way!</h1>
      <p style="color:{_GREY};font-size:15px;margin:0 0 24px;">Your item has been shipped and is on its way to you.</p>
      {tracker}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
             style="background:#f6f9ff;border-radius:10px;text-align:left;margin-bottom:18px;">
        <tr><td style="padding:12px 14px;color:{_GREY};font-size:13px;">Tracking ID:</td>
            <td style="padding:12px 14px;color:{_NAVY};font-weight:800;font-size:13px;text-align:right;">{tracking}</td></tr>
        <tr><td style="padding:12px 14px;color:{_GREY};font-size:13px;">Estimated delivery:</td>
            <td style="padding:12px 14px;color:{_NAVY};font-weight:800;font-size:13px;text-align:right;">{eta}</td></tr>
        <tr><td style="padding:12px 14px;color:{_GREY};font-size:13px;">Shipping to:</td>
            <td style="padding:12px 14px;color:{_NAVY};font-weight:800;font-size:13px;text-align:right;">{escape(str(order.get('shipping_address', 'address on file')))}</td></tr>
      </table>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"
             style="border:1px solid #eceef3;border-radius:10px;text-align:left;margin-bottom:24px;">
        <thead><tr style="background:#f6f9ff;">
          <th style="padding:10px 8px;color:#0b1f44;font-size:13px;">Item</th>
          <th style="padding:10px 8px;color:#0b1f44;font-size:13px;text-align:center;">Qty</th>
        </tr></thead>
        <tbody>{rows}</tbody>
      </table>
      {_button("Track Shipment")}
      <p style="color:{_GREY};font-size:12px;margin:26px 0 0;border-top:1px solid #eceef3;padding-top:16px;">
        You can also track your order from your Flipkart account.</p>
    """)
    return text, html
