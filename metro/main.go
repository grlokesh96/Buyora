// Metro microservice (Go) — real per-city networks + route/fare + booking.
// REST: /api/metro/cities, /api/metro/city/{city}, /api/metro/fare, /api/metro/book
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
	db.Exec(`CREATE TABLE IF NOT EXISTS metro_bookings (
		id INT AUTO_INCREMENT PRIMARY KEY,
		user_id INT NOT NULL,
		city VARCHAR(60) NOT NULL,
		from_station VARCHAR(120) NOT NULL,
		to_station VARCHAR(120) NOT NULL,
		stations INT NOT NULL DEFAULT 0,
		fare DECIMAL(10,2) NOT NULL,
		payment_method VARCHAR(50) DEFAULT NULL,
		token VARCHAR(60) NOT NULL,
		status VARCHAR(50) NOT NULL DEFAULT 'booked',
		created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
		CONSTRAINT fk_metro_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`)
}

func writeJSON(w http.ResponseWriter, code int, v interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Access-Control-Allow-Origin", "*")
	w.Header().Set("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
	w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}

// stationIndex returns line index + position of a station within a city.
func locate(city City, station string) (int, int) {
	for li, line := range city.Lines {
		for si, s := range line.Stations {
			if strings.EqualFold(s, station) {
				return li, si
			}
		}
	}
	return -1, -1
}

// routeStations computes number of stations between two stations, handling a
// single interchange when they are on different lines.
func routeStations(city City, from, to string) (int, []string, bool) {
	fl, fi := locate(city, from)
	tl, ti := locate(city, to)
	if fl < 0 || tl < 0 {
		return 0, nil, false
	}
	if fl == tl {
		d := ti - fi
		if d < 0 {
			d = -d
		}
		return d, nil, true
	}
	// Different lines: find a shared interchange station present on both lines.
	for _, ic := range city.Interchange {
		_, a := locate(cityWithLine(city, fl), ic)
		_, b := locate(cityWithLine(city, tl), ic)
		if a >= 0 && b >= 0 {
			d1 := a - fi
			if d1 < 0 {
				d1 = -d1
			}
			d2 := ti - b
			if d2 < 0 {
				d2 = -d2
			}
			return d1 + d2, []string{ic}, true
		}
	}
	return 0, nil, false
}

// cityWithLine returns a City containing only one line (helper for locate).
func cityWithLine(city City, li int) City {
	return City{Lines: []Line{city.Lines[li]}}
}

// fareFor maps station count to a real distance-based slab.
func fareFor(stations int) float64 {
	switch {
	case stations <= 2:
		return 10
	case stations <= 4:
		return 15
	case stations <= 6:
		return 25
	case stations <= 9:
		return 30
	case stations <= 12:
		return 40
	case stations <= 15:
		return 50
	default:
		return 60
	}
}

func cityKey(s string) string {
	return strings.ToLower(strings.TrimSpace(s))
}

func handleCities(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		writeJSON(w, 204, nil)
		return
	}
	list := []map[string]interface{}{}
	for key, c := range CITIES {
		stations := 0
		for _, l := range c.Lines {
			stations += len(l.Stations)
		}
		list = append(list, map[string]interface{}{
			"key": key, "name": c.Name, "lines": len(c.Lines), "stations": stations,
		})
	}
	writeJSON(w, 200, map[string]interface{}{"cities": list})
}

func handleCity(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		writeJSON(w, 204, nil)
		return
	}
	key := cityKey(strings.TrimPrefix(r.URL.Path, "/api/metro/city/"))
	c, ok := CITIES[key]
	if !ok {
		writeJSON(w, 404, map[string]string{"error": "Unknown city"})
		return
	}
	writeJSON(w, 200, c)
}

type fareReq struct {
	City string `json:"city"`
	From string `json:"from"`
	To   string `json:"to"`
}

func handleFare(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		writeJSON(w, 204, nil)
		return
	}
	var req fareReq
	json.NewDecoder(r.Body).Decode(&req)
	c, ok := CITIES[cityKey(req.City)]
	if !ok {
		writeJSON(w, 404, map[string]string{"error": "Unknown city"})
		return
	}
	if strings.EqualFold(req.From, req.To) {
		writeJSON(w, 400, map[string]string{"error": "Origin and destination cannot be the same"})
		return
	}
	stations, interchanges, ok := routeStations(c, req.From, req.To)
	if !ok {
		writeJSON(w, 400, map[string]string{"error": "No route between the selected stations"})
		return
	}
	writeJSON(w, 200, map[string]interface{}{
		"stations": stations, "interchanges": interchanges, "fare": fareFor(stations),
	})
}

type bookReq struct {
	Email         string `json:"email"`
	City          string `json:"city"`
	From          string `json:"from"`
	To            string `json:"to"`
	PaymentMethod string `json:"payment_method"`
}

func userID(email string) (int, error) {
	var id int
	err := db.QueryRow("SELECT id FROM users WHERE email = ?", strings.ToLower(email)).Scan(&id)
	return id, err
}

func handleBook(w http.ResponseWriter, r *http.Request) {
	if r.Method == http.MethodOptions {
		writeJSON(w, 204, nil)
		return
	}
	var req bookReq
	json.NewDecoder(r.Body).Decode(&req)
	c, ok := CITIES[cityKey(req.City)]
	if !ok {
		writeJSON(w, 404, map[string]string{"error": "Unknown city"})
		return
	}
	if strings.EqualFold(req.From, req.To) {
		writeJSON(w, 400, map[string]string{"error": "Origin and destination cannot be the same"})
		return
	}
	stations, _, ok := routeStations(c, req.From, req.To)
	if !ok {
		writeJSON(w, 400, map[string]string{"error": "No route between the selected stations"})
		return
	}
	fare := fareFor(stations)
	ensureTable()
	uid, err := userID(req.Email)
	if err != nil {
		writeJSON(w, 404, map[string]string{"error": "User not found"})
		return
	}
	token := fmt.Sprintf("MTR-%s-%d", strings.ToUpper(c.Name[:3]), time.Now().Unix())
	method := req.PaymentMethod
	if method == "" {
		method = "UPI"
	}
	db.Exec(`INSERT INTO metro_bookings (user_id, city, from_station, to_station, stations, fare, payment_method, token)
		VALUES (?,?,?,?,?,?,?,?)`, uid, c.Name, req.From, req.To, stations, fare, method, token)
	writeJSON(w, 201, map[string]interface{}{
		"message": "Metro ticket booked", "token": token, "fare": fare,
		"stations": stations, "city": c.Name, "from": req.From, "to": req.To,
	})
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
		writeJSON(w, 200, map[string]string{"status": "healthy", "service": "metro"})
	})
	http.HandleFunc("/api/metro/cities", handleCities)
	http.HandleFunc("/api/metro/city/", handleCity)
	http.HandleFunc("/api/metro/fare", handleFare)
	http.HandleFunc("/api/metro/book", handleBook)

	port := env("PORT", "5000")
	log.Printf("metro service on %s", port)
	log.Fatal(http.ListenAndServe("0.0.0.0:"+port, nil))
}
