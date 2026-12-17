<?php
// Flipkart E-commerce — recommendations microservice (PHP)
// REST contract: GET/POST/DELETE /api/recommendations

header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Authorization");
header("Content-Type: application/json");

if ($_SERVER["REQUEST_METHOD"] === "OPTIONS") {
    http_response_code(204);
    exit;
}

function db() {
    $host = getenv("DB_HOST") ?: "localhost";
    $port = (int)(getenv("DB_PORT") ?: 3306);
    $user = getenv("DB_USER") ?: "root";
    $pass = getenv("DB_PASSWORD") ?: "";
    $name = getenv("DB_NAME") ?: "flipkart_ecommerce";
    $conn = new mysqli($host, $user, $pass, $name, $port);
    if ($conn->connect_errno) {
        http_response_code(500);
        echo json_encode(["error" => "db_connect_failed"]);
        exit;
    }
    return $conn;
}

function ensure_table($conn) {
    $conn->query("CREATE TABLE IF NOT EXISTS recommendations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        item_key VARCHAR(150) NOT NULL,
        item_name VARCHAR(255) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_recommendations_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    )");
}

function user_id($conn, $email) {
    $stmt = $conn->prepare("SELECT id FROM users WHERE email = ?");
    $stmt->bind_param("s", $email);
    $stmt->execute();
    $res = $stmt->get_result()->fetch_assoc();
    return $res ? (int)$res["id"] : null;
}

$path = parse_url($_SERVER["REQUEST_URI"], PHP_URL_PATH);
if ($path === "/healthz") {
    echo json_encode(["status" => "healthy", "service" => "recommendations"]);
    exit;
}

$method = $_SERVER["REQUEST_METHOD"];
$conn = db();
ensure_table($conn);

if ($method === "GET") {
    $email = strtolower(trim($_GET["email"] ?? ""));
    if ($email === "") { http_response_code(400); echo json_encode(["error" => "Email is required"]); exit; }
    $uid = user_id($conn, $email);
    if (!$uid) { http_response_code(404); echo json_encode(["error" => "User not found"]); exit; }
    $stmt = $conn->prepare("SELECT id, item_key, item_name FROM recommendations WHERE user_id = ? ORDER BY id DESC");
    $stmt->bind_param("i", $uid);
    $stmt->execute();
    $rows = $stmt->get_result()->fetch_all(MYSQLI_ASSOC);
    echo json_encode(["items" => $rows]);
    exit;
}

$body = json_decode(file_get_contents("php://input"), true) ?: [];
$email = strtolower(trim($body["email"] ?? ""));
$item_key = trim($body["item_key"] ?? "");

if ($method === "POST") {
    if ($email === "" || $item_key === "") { http_response_code(400); echo json_encode(["error" => "Email and item_key are required"]); exit; }
    $uid = user_id($conn, $email);
    if (!$uid) { http_response_code(404); echo json_encode(["error" => "User not found"]); exit; }
    $name = $body["item_name"] ?? null;
    $stmt = $conn->prepare("INSERT INTO recommendations (user_id, item_key, item_name) VALUES (?, ?, ?)");
    $stmt->bind_param("iss", $uid, $item_key, $name);
    $stmt->execute();
    http_response_code(201);
    echo json_encode(["message" => "Recommendation saved"]);
    exit;
}

if ($method === "DELETE") {
    if ($email === "" || $item_key === "") { http_response_code(400); echo json_encode(["error" => "Email and item_key are required"]); exit; }
    $uid = user_id($conn, $email);
    if (!$uid) { http_response_code(404); echo json_encode(["error" => "User not found"]); exit; }
    $stmt = $conn->prepare("DELETE FROM recommendations WHERE user_id = ? AND item_key = ?");
    $stmt->bind_param("is", $uid, $item_key);
    $stmt->execute();
    echo json_encode(["message" => "Recommendation removed"]);
    exit;
}

http_response_code(405);
echo json_encode(["error" => "method_not_allowed"]);
