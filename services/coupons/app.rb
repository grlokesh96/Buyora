# Flipkart E-commerce — coupons microservice (Ruby / Sinatra)
# REST contract: GET/POST/DELETE /api/coupons
require "sinatra"
require "sinatra/base"
require "mysql2"
require "json"

class Coupons < Sinatra::Base
  set :bind, "0.0.0.0"
  set :port, (ENV["PORT"] || "5000").to_i

  before do
    content_type :json
    headers "Access-Control-Allow-Origin" => "*",
            "Access-Control-Allow-Methods" => "GET, POST, PUT, DELETE, OPTIONS",
            "Access-Control-Allow-Headers" => "Content-Type, Authorization"
  end

  options "*" do
    halt 204
  end

  def client
    Mysql2::Client.new(
      host: ENV["DB_HOST"] || "localhost",
      username: ENV["DB_USER"] || "root",
      password: ENV["DB_PASSWORD"] || "",
      database: ENV["DB_NAME"] || "flipkart_ecommerce",
      port: (ENV["DB_PORT"] || "3306").to_i
    )
  end

  def ensure_table(db)
    db.query(<<~SQL)
      CREATE TABLE IF NOT EXISTS coupons (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        item_key VARCHAR(150) NOT NULL,
        item_name VARCHAR(255) DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_coupons_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
      )
    SQL
  end

  def user_id(db, email)
    row = db.query("SELECT id FROM users WHERE email = '#{db.escape(email)}'").first
    row && row["id"]
  end

  get "/healthz" do
    { status: "healthy", service: "coupons" }.to_json
  end

  get "/api/coupons" do
    email = (params["email"] || "").strip.downcase
    halt 400, { error: "Email is required" }.to_json if email.empty?
    db = client
    ensure_table(db)
    uid = user_id(db, email)
    halt 404, { error: "User not found" }.to_json unless uid
    rows = db.query("SELECT id, item_key, item_name FROM coupons WHERE user_id = #{uid.to_i} ORDER BY id DESC").to_a
    { items: rows }.to_json
  end

  post "/api/coupons" do
    data = JSON.parse(request.body.read) rescue {}
    email = (data["email"] || "").strip.downcase
    item_key = (data["item_key"] || "").strip
    halt 400, { error: "Email and item_key are required" }.to_json if email.empty? || item_key.empty?
    db = client
    ensure_table(db)
    uid = user_id(db, email)
    halt 404, { error: "User not found" }.to_json unless uid
    name = data["item_name"] ? "'#{db.escape(data["item_name"])}'" : "NULL"
    db.query("INSERT INTO coupons (user_id, item_key, item_name) VALUES (#{uid.to_i}, '#{db.escape(item_key)}', #{name})")
    status 201
    { message: "Coupon saved" }.to_json
  end

  delete "/api/coupons" do
    data = JSON.parse(request.body.read) rescue {}
    email = (data["email"] || "").strip.downcase
    item_key = (data["item_key"] || "").strip
    halt 400, { error: "Email and item_key are required" }.to_json if email.empty? || item_key.empty?
    db = client
    ensure_table(db)
    uid = user_id(db, email)
    halt 404, { error: "User not found" }.to_json unless uid
    db.query("DELETE FROM coupons WHERE user_id = #{uid.to_i} AND item_key = '#{db.escape(item_key)}'")
    { message: "Coupon removed" }.to_json
  end

  run! if app_file == $0
end

Coupons.run!
