// Flipkart E-commerce — reviews microservice (Go / net/http)
// REST contract: GET/POST/DELETE /api/reviews
package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"

	_ "github.com/go-sql-driver/mysql"
)

var db *sql.DB

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func openDB() (*sql.DB, error) {
	dsn := fmt.Sprintf("%s:%s@tcp(%s:%s)/%s?parseTime=true",
		env("DB_USER", "root"), env("DB_PASSWORD", ""),
		env("DB_HOST", "localhost"), env("DB_PORT", "3306"),
		env("DB_NAME", "flipkart_ecommerce"))
	return sql.Open("mysql", dsn)
}

func ensureTable() error {
	_, err := db.Exec(`CREATE TABLE IF NOT EXISTS reviews (
		id INT AUTO_INCREMENT PRIMARY KEY,
		user_id INT NOT NULL,
		item_key VARCHAR(150) NOT NULL,
		item_name VARCHAR(255) DEFAULT NULL,
		rating INT DEFAULT NULL,
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
		CONSTRAINT fk_reviews_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
	)`)
	return err
}

func userID(email string) (int, error) {
	var id int
	err := db.QueryRow("SELECT id FROM users WHERE email = ?", email).Scan(&id)
	return id, err
}

func writeJSON(w http.ResponseWriter, code int, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func cors(w http.ResponseWriter) {
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
}

func handler(w http.ResponseWriter, r *http.Request) {
	cors(w)
	if r.Method == http.MethodOptions {
		w.WriteHeader(204)
		return
	}
	if err := ensureTable(); err != nil {
		writeJSON(w, 500, map[string]string{"error": "server_error"})
		return
	}

	switch r.Method {
	case http.MethodGet:
		email := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("email")))
		if email == "" {
			writeJSON(w, 400, map[string]string{"error": "Email is required"})
			return
		}
		uid, err := userID(email)
		if err != nil {
			writeJSON(w, 404, map[string]string{"error": "User not found"})
			return
		}
		rows, err := db.Query("SELECT id, item_key, item_name FROM reviews WHERE user_id = ? ORDER BY id DESC", uid)
		if err != nil {
			writeJSON(w, 500, map[string]string{"error": "server_error"})
			return
		}
		defer rows.Close()
		items := []map[string]interface{}{}
		for rows.Next() {
			var id int
			var key string
			var name sql.NullString
			rows.Scan(&id, &key, &name)
			items = append(items, map[string]interface{}{"id": id, "item_key": key, "item_name": name.String})
		}
		writeJSON(w, 200, map[string]interface{}{"items": items})

	case http.MethodPost:
		var body map[string]interface{}
		json.NewDecoder(r.Body).Decode(&body)
		email := strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", body["email"])))
		itemKey := strings.TrimSpace(fmt.Sprintf("%v", body["item_key"]))
		if email == "" || itemKey == "" || email == "<nil>" || itemKey == "<nil>" {
			writeJSON(w, 400, map[string]string{"error": "Email and item_key are required"})
			return
		}
		uid, err := userID(email)
		if err != nil {
			writeJSON(w, 404, map[string]string{"error": "User not found"})
			return
		}
		var name interface{}
		if v, ok := body["item_name"]; ok {
			name = v
		}
		db.Exec("INSERT INTO reviews (user_id, item_key, item_name) VALUES (?, ?, ?)", uid, itemKey, name)
		writeJSON(w, 201, map[string]string{"message": "Review saved"})

	case http.MethodDelete:
		var body map[string]interface{}
		json.NewDecoder(r.Body).Decode(&body)
		email := strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", body["email"])))
		itemKey := strings.TrimSpace(fmt.Sprintf("%v", body["item_key"]))
		if email == "" || itemKey == "" {
			writeJSON(w, 400, map[string]string{"error": "Email and item_key are required"})
			return
		}
		uid, err := userID(email)
		if err != nil {
			writeJSON(w, 404, map[string]string{"error": "User not found"})
			return
		}
		db.Exec("DELETE FROM reviews WHERE user_id = ? AND item_key = ?", uid, itemKey)
		writeJSON(w, 200, map[string]string{"message": "Review removed"})

	default:
		writeJSON(w, 405, map[string]string{"error": "method_not_allowed"})
	}
}

func main() {
	var err error
	db, err = openDB()
	if err != nil {
		log.Fatal(err)
	}
	db.SetMaxOpenConns(5)

	http.HandleFunc("/api/reviews", handler)
	http.HandleFunc("/api/reviews/", handler)
	http.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]string{"status": "healthy", "service": "reviews"})
	})

	port := env("PORT", "5000")
	log.Printf("reviews service on %s", port)
	log.Fatal(http.ListenAndServe("0.0.0.0:"+port, nil))
}
