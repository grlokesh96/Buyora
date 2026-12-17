import { useEffect, useState } from "react";
import { apiGet, apiPost, currentUser } from "../api.js";
import PaymentMethods from "../PaymentMethods.jsx";

const today = () => new Date().toISOString().slice(0, 10);

export default function BusTab({ toast }) {
    const [cities, setCities] = useState([]);
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [date, setDate] = useState(today());
    const [results, setResults] = useState(null);
    const [pick, setPick] = useState(null);
    const [seats, setSeats] = useState([]);
    const [pay, setPay] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);

    useEffect(() => {
        apiGet("/bus/cities").then((d) => setCities(d.cities || [])).catch(() => { });
    }, []);

    async function search() {
        if (!from || !to) return toast("Select from and to cities", "error");
        if (from === to) return toast("From and to cannot be the same", "error");
        try {
            const d = await apiPost("/bus/search", { from, to, date });
            setResults(d.services || []);
            if (!(d.services || []).length) toast("No buses found", "error");
        } catch (e) { toast(e.message || "Search failed", "error"); }
    }

    const SEAT_LABELS = Array.from({ length: 20 }, (_, i) => `S${i + 1}`);
    function toggleSeat(s) {
        setSeats(seats.includes(s) ? seats.filter((x) => x !== s) : [...seats, s]);
    }

    function proceed() {
        if (!seats.length) return toast("Select at least one seat", "error");
        if (!currentUser()?.email) return toast("Please login on the home page first", "error");
        setPay(true);
    }

    async function onConfirm({ method }) {
        setBusy(true);
        try {
            const res = await apiPost("/bus/book", {
                email: currentUser().email, service_id: pick.id, from, to, date,
                bus_type: pick.bus_type, operator: pick.operator, fare: pick.fare,
                seats, payment_method: method,
            });
            setDone(res);
            toast("Bus ticket booked", "success");
        } catch (e) { toast(e.message || "Booking failed", "error"); }
        setBusy(false);
    }

    if (done) return (
        <div className="ticket">
            <div className="ok">🚌 Bus Booked · {done.ticket_ref}</div>
            <p>{done.from} → {done.to}</p>
            <p className="big">₹{done.fare}</p>
            <p className="ref">Seats: {(done.seats || []).join(", ")}</p>
            <button className="link" onClick={() => { setDone(null); setPay(false); setPick(null); setSeats([]); setResults(null); }}>Book another</button>
        </div>
    );

    if (pay) return <PaymentMethods amount={pick.fare * seats.length} busy={busy} onConfirm={onConfirm} />;

    if (pick) return (
        <div className="tab">
            <h2>{pick.operator} · {pick.bus_type}</h2>
            <p className="muted">{from} → {to} · Dep {pick.departure} · ₹{pick.fare}/seat</p>
            <div className="seatmap">
                {SEAT_LABELS.map((s) => (
                    <button key={s} className={`seat ${seats.includes(s) ? "sel" : ""}`} onClick={() => toggleSeat(s)}>{s}</button>
                ))}
            </div>
            <button className="primary" onClick={proceed}>Proceed · ₹{pick.fare * seats.length}</button>
            <button className="link" onClick={() => { setPick(null); setSeats([]); }}>Back to results</button>
        </div>
    );

    return (
        <div className="tab">
            <h2>Bus Tickets</h2>
            <select className="fld" value={from} onChange={(e) => setFrom(e.target.value)}>
                <option value="">From city</option>
                {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <select className="fld" value={to} onChange={(e) => setTo(e.target.value)}>
                <option value="">To city</option>
                {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input className="fld" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <button className="primary" onClick={search}>Search Buses</button>

            {results && results.map((s) => (
                <div className="result-card" key={s.id}>
                    <div className="rc-head"><strong>{s.operator}</strong><span className="muted">{s.operator_type}</span></div>
                    <div className="muted">{s.bus_type} · Dep {s.departure} · {s.duration} · {s.seats_left} seats left</div>
                    <div className="rc-foot"><span className="amt">₹{s.fare}</span><button className="mini" onClick={() => setPick(s)}>Select seats</button></div>
                </div>
            ))}
        </div>
    );
}
