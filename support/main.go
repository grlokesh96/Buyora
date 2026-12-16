// Support microservice (Go) — customer support tickets (create/list/close).
// REST: /api/support/tickets (GET list, POST create), /api/support/close (POST)
package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"os"
	"strings"
	"time"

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

func ensureTable() {
	if db == nil {
		return
	}
	db.Exec(`CREATE TABLE IF NOT EXISTS support_tickets (
		id INT AUTO_INCREMENT PRIMARY KEY,
		user_id INT NOT NULL,
		subject VARCHAR(200) NOT NULL,
		category VARCHAR(60) DEFAULT NULL,
		message TEXT NOT NULL,
		ticket_ref VARCHAR(30) NOT NULL,
		status VARCHAR(20) NOT NULL DEFAULT 'open',
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
		updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
		CONSTRAINT fk_support_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`)
}

func writeJSON(w http.ResponseWriter, code int, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

func userID(email string) (int, error) {
	var id int
	err := db.QueryRow("SELECT id FROM users WHERE email = ?", strings.ToLower(email)).Scan(&id)
	return id, err
}

func handleTickets(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		writeJSON(w, 204, nil)
		return
	}
	ensureTable()

	if r.Method == http.MethodGet {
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
		rows, err := db.Query("SELECT id, subject, category, message, ticket_ref, status, created_at FROM support_tickets WHERE user_id = ? ORDER BY id DESC", uid)
		if err != nil {
			writeJSON(w, 500, map[string]string{"error": "server_error"})
			return
		}
		defer rows.Close()
		tickets := []map[string]interface{}{}
		for rows.Next() {
			var id int
			var subject, message, ref, status string
			var category sql.NullString
			var created time.Time
			rows.Scan(&id, &subject, &category, &message, &ref, &status, &created)
			tickets = append(tickets, map[string]interface{}{
				"id": id, "subject": subject, "category": category.String,
				"message": message, "ticket_ref": ref, "status": status,
				"created_at": created.Format(time.RFC3339),
			})
		}
		writeJSON(w, 200, map[string]interface{}{"tickets": tickets})
		return
	}

	if r.Method == http.MethodPost {
		var body map[string]interface{}
		json.NewDecoder(r.Body).Decode(&body)
		email := strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", body["email"])))
		subject := strings.TrimSpace(fmt.Sprintf("%v", body["subject"]))
		message := strings.TrimSpace(fmt.Sprintf("%v", body["message"]))
		if email == "" || subject == "" || message == "" || subject == "<nil>" {
			writeJSON(w, 400, map[string]string{"error": "email, subject and message are required"})
			return
		}
		uid, err := userID(email)
		if err != nil {
			writeJSON(w, 404, map[string]string{"error": "User not found"})
			return
		}
		category := ""
		if v, ok := body["category"]; ok {
			category = fmt.Sprintf("%v", v)
		}
		ref := fmt.Sprintf("TKT-%d", time.Now().Unix())
		db.Exec("INSERT INTO support_tickets (user_id, subject, category, message, ticket_ref) VALUES (?,?,?,?,?)",
			uid, subject, category, message, ref)
		writeJSON(w, 201, map[string]interface{}{"message": "Ticket created", "ticket_ref": ref, "status": "open"})
		return
	}

	writeJSON(w, 405, map[string]string{"error": "method_not_allowed"})
}

func handleClose(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		writeJSON(w, 204, nil)
		return
	}
	ensureTable()
	var body map[string]interface{}
	json.NewDecoder(r.Body).Decode(&body)
	email := strings.ToLower(strings.TrimSpace(fmt.Sprintf("%v", body["email"])))
	ref := strings.TrimSpace(fmt.Sprintf("%v", body["ticket_ref"]))
	if email == "" || ref == "" {
		writeJSON(w, 400, map[string]string{"error": "email and ticket_ref are required"})
		return
	}
	uid, err := userID(email)
	if err != nil {
		writeJSON(w, 404, map[string]string{"error": "User not found"})
		return
	}
	db.Exec("UPDATE support_tickets SET status = 'closed' WHERE user_id = ? AND ticket_ref = ?", uid, ref)
	writeJSON(w, 200, map[string]string{"message": "Ticket closed", "ticket_ref": ref})
}

func main() {
	var err error
	db, err = openDB()
	if err != nil {
		log.Println("db open (non-fatal at start):", err)
	} else {
		db.SetMaxOpenConns(5)
		ensureTable()
	}

	http.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, 200, map[string]string{"status": "healthy", "service": "support"})
	})
	http.HandleFunc("/api/support/tickets", handleTickets)
	http.HandleFunc("/api/support/close", handleClose)

	port := env("PORT", "5000")
	log.Printf("support service on %s", port)
	log.Fatal(http.ListenAndServe("0.0.0.0:"+port, nil))
}
