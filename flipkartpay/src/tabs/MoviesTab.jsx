import { useEffect, useState } from "react";
import { apiGet, apiPost, currentUser } from "../api.js";
import PaymentMethods from "../PaymentMethods.jsx";

const today = () => new Date().toISOString().slice(0, 10);

export default function MoviesTab({ toast }) {
    const [cities, setCities] = useState([]);
    const [cityKey, setCityKey] = useState("");
    const [movies, setMovies] = useState([]);
    const [movie, setMovie] = useState(null);
    const [shows, setShows] = useState(null);
    const [show, setShow] = useState(null);
    const [seatMap, setSeatMap] = useState(null);
    const [seats, setSeats] = useState([]);
    const [pay, setPay] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);
    const date = today();

    useEffect(() => {
        apiGet("/movies/cities").then((d) => setCities(d.cities || [])).catch(() => { });
    }, []);

    useEffect(() => {
        if (!cityKey) return;
        setMovie(null); setShows(null); setShow(null); setSeatMap(null); setSeats([]);
        apiGet(`/movies/city/${cityKey}`).then((d) => setMovies(d.movies || [])).catch(() => setMovies([]));
    }, [cityKey]);

    async function openMovie(m) {
        setMovie(m); setShow(null); setSeatMap(null); setSeats([]);
        try {
            const d = await apiGet(`/movies/movie/${m.id}?city=${cityKey}&date=${date}`);
            setShows(d.shows || []);
        } catch { setShows([]); }
    }

    async function openShow(s) {
        setShow(s); setSeats([]);
        try {
            const d = await apiGet(`/movies/show/${s.show_id}/seats`);
            setSeatMap(d.seat_map || []);
        } catch { setSeatMap([]); }
    }

    function toggleSeat(seat, booked) {
        if (booked) return;
        setSeats(seats.includes(seat) ? seats.filter((x) => x !== seat) : [...seats, seat]);
    }

    const amount = (() => {
        if (!seatMap) return 0;
        let sum = 0;
        seatMap.forEach((cls) => cls.seats.forEach((s) => { if (seats.includes(s.seat)) sum += cls.price; }));
        return sum;
    })();

    function proceed() {
        if (!seats.length) return toast("Select at least one seat", "error");
        if (!currentUser()?.email) return toast("Please login on the home page first", "error");
        setPay(true);
    }

    async function onConfirm({ method }) {
        setBusy(true);
        try {
            const res = await apiPost("/movies/book", {
                email: currentUser().email, show_id: show.show_id, city: cities.find((c) => c.key === cityKey)?.name,
                theatre: show.theatre, movie: movie.title, show_datetime: `${date} ${show.time}`,
                screen_format: show.format, seats, payment_method: method,
            });
            setDone(res);
            toast("Movie ticket booked", "success");
        } catch (e) { toast(e.message || "Booking failed (seats may be taken)", "error"); }
        setBusy(false);
    }

    if (done) return (
        <div className="ticket">
            <div className="ok">🎬 Movie Booked · {done.booking_ref}</div>
            <p>{done.movie} · {done.theatre}</p>
            <p className="muted">{done.show_datetime}</p>
            <p className="big">₹{done.amount}</p>
            <div className="qr">▦ {done.booking_ref}</div>
            <p className="ref">Seats: {(done.seats || []).join(", ")}</p>
            <button className="link" onClick={() => { setDone(null); setPay(false); setShow(null); setMovie(null); setSeats([]); }}>Book another</button>
        </div>
    );

    if (pay) return <PaymentMethods amount={amount} busy={busy} onConfirm={onConfirm} />;

    if (show && seatMap) return (
        <div className="tab">
            <h2>{movie.title}</h2>
            <p className="muted">{show.theatre} · {show.time} · {show.format}</p>
            <div className="screen">SCREEN</div>
            {seatMap.map((cls) => (
                <div key={cls.row} className="seat-block">
                    <div className="seat-cls">{cls.class} · ₹{cls.price}</div>
                    <div className="seat-row">
                        {cls.seats.map((s) => (
                            <button key={s.seat} disabled={s.booked}
                                className={`seat ${s.booked ? "bk" : seats.includes(s.seat) ? "sel" : ""}`}
                                onClick={() => toggleSeat(s.seat, s.booked)}>{s.seat}</button>
                        ))}
                    </div>
                </div>
            ))}
            <button className="primary" onClick={proceed}>Proceed · ₹{amount} ({seats.length} seats)</button>
            <button className="link" onClick={() => { setShow(null); setSeatMap(null); setSeats([]); }}>Back to showtimes</button>
        </div>
    );

    if (movie && shows) return (
        <div className="tab">
            <h2>{movie.title}</h2>
            <p className="muted">{movie.language} · {movie.genre} · {movie.cert} · ⭐ {movie.rating} · {movie.runtime}</p>
            {shows.map((s) => (
                <div className="result-card" key={s.show_id}>
                    <div className="rc-head"><strong>{s.theatre}</strong><span className="muted">{s.format}</span></div>
                    <div className="rc-foot"><span className="muted">{s.time}</span><button className="mini" onClick={() => openShow(s)}>Select seats</button></div>
                </div>
            ))}
            <button className="link" onClick={() => { setMovie(null); setShows(null); }}>Back to movies</button>
        </div>
    );

    return (
        <div className="tab">
            <h2>Movie Tickets</h2>
            <select className="fld" value={cityKey} onChange={(e) => setCityKey(e.target.value)}>
                <option value="">Select city</option>
                {cities.map((c) => <option key={c.key} value={c.key}>{c.name} ({c.theatres} theatres)</option>)}
            </select>
            <div className="movie-grid">
                {movies.map((m) => (
                    <button key={m.id} className="movie-card" onClick={() => openMovie(m)}>
                        <div className="poster">🎞️</div>
                        <strong>{m.title}</strong>
                        <em>{m.language} · ⭐ {m.rating}</em>
                    </button>
                ))}
            </div>
        </div>
    );
}
