// Flipkart E-commerce — inventory microservice (C# / .NET 8 minimal API)
// REST contract: GET/POST/DELETE /api/inventory
using MySqlConnector;

var builder = WebApplication.CreateBuilder(args);
builder.WebHost.UseUrls($"http://0.0.0.0:{Environment.GetEnvironmentVariable("PORT") ?? "5000"}");
var app = builder.Build();

app.Use(async (ctx, next) =>
{
    ctx.Response.Headers["Access-Control-Allow-Origin"] = "*";
    ctx.Response.Headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, DELETE, OPTIONS";
    ctx.Response.Headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization";
    if (ctx.Request.Method == "OPTIONS") { ctx.Response.StatusCode = 204; return; }
    await next();
});

string ConnStr()
{
    var host = Environment.GetEnvironmentVariable("DB_HOST") ?? "localhost";
    var port = Environment.GetEnvironmentVariable("DB_PORT") ?? "3306";
    var user = Environment.GetEnvironmentVariable("DB_USER") ?? "root";
    var pass = Environment.GetEnvironmentVariable("DB_PASSWORD") ?? "";
    var name = Environment.GetEnvironmentVariable("DB_NAME") ?? "flipkart_ecommerce";
    return $"Server={host};Port={port};User ID={user};Password={pass};Database={name};";
}

async Task<MySqlConnection> OpenAsync()
{
    var conn = new MySqlConnection(ConnStr());
    await conn.OpenAsync();
    return conn;
}

async Task EnsureTable(MySqlConnection conn)
{
    using var cmd = conn.CreateCommand();
    cmd.CommandText = @"CREATE TABLE IF NOT EXISTS inventory (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        item_key VARCHAR(150) NOT NULL,
        item_name VARCHAR(255) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_inventory_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)";
    await cmd.ExecuteNonQueryAsync();
}

async Task<int?> UserId(MySqlConnection conn, string email)
{
    using var cmd = conn.CreateCommand();
    cmd.CommandText = "SELECT id FROM users WHERE email = @e";
    cmd.Parameters.AddWithValue("@e", email);
    var r = await cmd.ExecuteScalarAsync();
    return r == null ? null : Convert.ToInt32(r);
}

app.MapGet("/healthz", () => Results.Json(new { status = "healthy", service = "inventory" }));

app.MapGet("/api/inventory", async (string email) =>
{
    email = (email ?? "").Trim().ToLower();
    if (email == "") return Results.Json(new { error = "Email is required" }, statusCode: 400);
    using var conn = await OpenAsync();
    await EnsureTable(conn);
    var uid = await UserId(conn, email);
    if (uid == null) return Results.Json(new { error = "User not found" }, statusCode: 404);
    using var cmd = conn.CreateCommand();
    cmd.CommandText = "SELECT id, item_key, item_name FROM inventory WHERE user_id = @u ORDER BY id DESC";
    cmd.Parameters.AddWithValue("@u", uid);
    var items = new List<object>();
    using var rd = await cmd.ExecuteReaderAsync();
    while (await rd.ReadAsync())
        items.Add(new { id = rd.GetInt32(0), item_key = rd.GetString(1), item_name = rd.IsDBNull(2) ? null : rd.GetString(2) });
    return Results.Json(new { items });
});

app.MapPost("/api/inventory", async (Dictionary<string, object> body) =>
{
    var email = (body.GetValueOrDefault("email")?.ToString() ?? "").Trim().ToLower();
    var itemKey = (body.GetValueOrDefault("item_key")?.ToString() ?? "").Trim();
    if (email == "" || itemKey == "") return Results.Json(new { error = "Email and item_key are required" }, statusCode: 400);
    using var conn = await OpenAsync();
    await EnsureTable(conn);
    var uid = await UserId(conn, email);
    if (uid == null) return Results.Json(new { error = "User not found" }, statusCode: 404);
    using var cmd = conn.CreateCommand();
    cmd.CommandText = "INSERT INTO inventory (user_id, item_key, item_name) VALUES (@u, @k, @n)";
    cmd.Parameters.AddWithValue("@u", uid);
    cmd.Parameters.AddWithValue("@k", itemKey);
    cmd.Parameters.AddWithValue("@n", body.GetValueOrDefault("item_name")?.ToString() ?? (object)DBNull.Value);
    await cmd.ExecuteNonQueryAsync();
    return Results.Json(new { message = "Inventory saved" }, statusCode: 201);
});

app.MapMethods("/api/inventory", new[] { "DELETE" }, async (Dictionary<string, object> body) =>
{
    var email = (body.GetValueOrDefault("email")?.ToString() ?? "").Trim().ToLower();
    var itemKey = (body.GetValueOrDefault("item_key")?.ToString() ?? "").Trim();
    if (email == "" || itemKey == "") return Results.Json(new { error = "Email and item_key are required" }, statusCode: 400);
    using var conn = await OpenAsync();
    await EnsureTable(conn);
    var uid = await UserId(conn, email);
    if (uid == null) return Results.Json(new { error = "User not found" }, statusCode: 404);
    using var cmd = conn.CreateCommand();
    cmd.CommandText = "DELETE FROM inventory WHERE user_id = @u AND item_key = @k";
    cmd.Parameters.AddWithValue("@u", uid);
    cmd.Parameters.AddWithValue("@k", itemKey);
    await cmd.ExecuteNonQueryAsync();
    return Results.Json(new { message = "Inventory removed" });
});

app.Run();
