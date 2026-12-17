// Flipkart E-commerce — shipping microservice (Rust / Axum)
// REST contract: GET/POST/DELETE /api/shipping
use axum::{
    extract::{Query, State},
    http::StatusCode,
    routing::get,
    Json, Router,
};
use serde::Deserialize;
use serde_json::{json, Value};
use sqlx::mysql::MySqlPoolOptions;
use sqlx::{MySql, Pool, Row};
use std::env;
use tower_http::cors::{Any, CorsLayer};

#[derive(Clone)]
struct AppState {
    pool: Pool<MySql>,
}

#[derive(Deserialize)]
struct EmailQuery {
    email: Option<String>,
}

#[derive(Deserialize)]
struct ItemBody {
    email: Option<String>,
    item_key: Option<String>,
    item_name: Option<String>,
}

fn env_or(key: &str, def: &str) -> String {
    // Trim whitespace/newlines: secret values can carry a trailing newline,
    // which makes sqlx reject DB_PORT with Configuration(InvalidPort).
    let v = env::var(key).unwrap_or_else(|_| def.to_string());
    let t = v.trim();
    if t.is_empty() {
        def.to_string()
    } else {
        t.to_string()
    }
}

async fn ensure_table(pool: &Pool<MySql>) {
    let _ = sqlx::query(
        "CREATE TABLE IF NOT EXISTS shipping (\
            id INT AUTO_INCREMENT PRIMARY KEY,\
            user_id INT NOT NULL,\
            item_key VARCHAR(150) NOT NULL,\
            item_name VARCHAR(255) DEFAULT NULL,\
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,\
            CONSTRAINT fk_shipping_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)",
    )
    .execute(pool)
    .await;
}

async fn user_id(pool: &Pool<MySql>, email: &str) -> Option<i32> {
    let row = sqlx::query("SELECT id FROM users WHERE email = ?")
        .bind(email)
        .fetch_optional(pool)
        .await
        .ok()??;
    Some(row.get::<i32, _>("id"))
}

async fn health() -> Json<Value> {
    Json(json!({"status": "healthy", "service": "shipping"}))
}

async fn list_items(
    State(st): State<AppState>,
    Query(q): Query<EmailQuery>,
) -> (StatusCode, Json<Value>) {
    let email = q.email.unwrap_or_default().trim().to_lowercase();
    if email.is_empty() {
        return (StatusCode::BAD_REQUEST, Json(json!({"error":"Email is required"})));
    }
    ensure_table(&st.pool).await;
    let uid = match user_id(&st.pool, &email).await {
        Some(u) => u,
        None => return (StatusCode::NOT_FOUND, Json(json!({"error":"User not found"}))),
    };
    let rows = sqlx::query("SELECT id, item_key, item_name FROM shipping WHERE user_id = ? ORDER BY id DESC")
        .bind(uid)
        .fetch_all(&st.pool)
        .await
        .unwrap_or_default();
    let items: Vec<Value> = rows
        .iter()
        .map(|r| json!({
            "id": r.get::<i32,_>("id"),
            "item_key": r.get::<String,_>("item_key"),
            "item_name": r.try_get::<String,_>("item_name").ok(),
        }))
        .collect();
    (StatusCode::OK, Json(json!({"items": items})))
}

async fn add_item(
    State(st): State<AppState>,
    Json(body): Json<ItemBody>,
) -> (StatusCode, Json<Value>) {
    let email = body.email.unwrap_or_default().trim().to_lowercase();
    let item_key = body.item_key.unwrap_or_default().trim().to_string();
    if email.is_empty() || item_key.is_empty() {
        return (StatusCode::BAD_REQUEST, Json(json!({"error":"Email and item_key are required"})));
    }
    ensure_table(&st.pool).await;
    let uid = match user_id(&st.pool, &email).await {
        Some(u) => u,
        None => return (StatusCode::NOT_FOUND, Json(json!({"error":"User not found"}))),
    };
    let _ = sqlx::query("INSERT INTO shipping (user_id, item_key, item_name) VALUES (?, ?, ?)")
        .bind(uid)
        .bind(&item_key)
        .bind(body.item_name)
        .execute(&st.pool)
        .await;
    (StatusCode::CREATED, Json(json!({"message":"Shipping saved"})))
}

async fn delete_item(
    State(st): State<AppState>,
    Json(body): Json<ItemBody>,
) -> (StatusCode, Json<Value>) {
    let email = body.email.unwrap_or_default().trim().to_lowercase();
    let item_key = body.item_key.unwrap_or_default().trim().to_string();
    if email.is_empty() || item_key.is_empty() {
        return (StatusCode::BAD_REQUEST, Json(json!({"error":"Email and item_key are required"})));
    }
    ensure_table(&st.pool).await;
    let uid = match user_id(&st.pool, &email).await {
        Some(u) => u,
        None => return (StatusCode::NOT_FOUND, Json(json!({"error":"User not found"}))),
    };
    let _ = sqlx::query("DELETE FROM shipping WHERE user_id = ? AND item_key = ?")
        .bind(uid)
        .bind(&item_key)
        .execute(&st.pool)
        .await;
    (StatusCode::OK, Json(json!({"message":"Shipping removed"})))
}

#[tokio::main]
async fn main() {
    let dsn = format!(
        "mysql://{}:{}@{}:{}/{}",
        env_or("DB_USER", "root"),
        env_or("DB_PASSWORD", ""),
        env_or("DB_HOST", "localhost"),
        env_or("DB_PORT", "3306"),
        env_or("DB_NAME", "flipkart_ecommerce"),
    );
    let pool = MySqlPoolOptions::new()
        .max_connections(5)
        .connect(&dsn)
        .await
        .expect("db connect");

    let state = AppState { pool };
    let cors = CorsLayer::new().allow_origin(Any).allow_methods(Any).allow_headers(Any);

    let app = Router::new()
        .route("/healthz", get(health))
        .route(
            "/api/shipping",
            get(list_items).post(add_item).delete(delete_item),
        )
        .layer(cors)
        .with_state(state);

    let port = env_or("PORT", "5000");
    let listener = tokio::net::TcpListener::bind(format!("0.0.0.0:{}", port))
        .await
        .unwrap();
    println!("shipping service on {}", port);
    axum::serve(listener, app).await.unwrap();
}
