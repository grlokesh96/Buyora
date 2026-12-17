import { useEffect, useState } from "react";
import { apiGet, apiPost, currentUser } from "../api.js";
import PaymentMethods from "../PaymentMethods.jsx";

const today = () => new Date().toISOString().slice(0, 10);

export default function FlightsTab({ toast }) {
    const [airports, setAirports] = useState([]);
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [date, setDate] = useState(today());
    const [travelClass, setTravelClass] = useState("ECONOMY");
    const [results, setResults] = useState(null);
    const [pick, setPick] = useState(null);
    const [passengers, setPassengers] = useState([{ name: "", age: "" }]);
    const [pay, setPay] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);

    useEffect(() => {
        apiGet("/flights/airports").then((d) => setAirports(d.airports || [])).catch(() => { });
    }, []);

    async function search() {
        if (!from || !to) return toast("Select origin and destination", "error");
        if (from === to) return toast("Origin and destination cannot be the same", "error");
        try {
            const d = await apiPost("/flights/search", { from, to, date, travel_class: travelClass });
            setResults(d.flights || []);
            if (!(d.flights || []).length) toast("No flights found", "error");
        } catch (e) { toast(e.message || "Search failed", "error"); }
    }

    function proceed() {
        if (passengers.some((p) => !p.name.trim() || !p.age)) return toast("Enter all passenger details", "error");
        if (!currentUser()?.email) return toast("Please login on the home page first", "error");
        setPay(true);
    }

    async function onConfirm({ method }) {
        setBusy(true);
        try {
            const res = await apiPost("/flights/book", {
                email: currentUser().email, flight_no: pick.flight_no, airline: pick.airline,
                from, to, travel_class: travelClass, date, passengers, fare: pick.fare, payment_method: method,
            });
            setDone(res);
            toast("Flight booked", "success");
        } catch (e) { toast(e.message || "Booking failed", "error"); }
        setBusy(false);
    }

    if (done) return (
        <div className="ticket">
            <div className="ok">✈️ Flight Booked · PNR {done.pnr}</div>
            <p>{done.airline} · {done.flight_no}</p>
            <p className="big">₹{done.fare}</p>
            <p className="ref">{done.passengers} passenger(s)</p>
            <button className="link" onClick={() => { setDone(null); setPay(false); setPick(null); setResults(null); }}>Book another</button>
        </div>
    );

    if (pay) return <PaymentMethods amount={pick.fare * passengers.length} busy={busy} onConfirm={onConfirm} />;

    if (pick) return (
        <div className="tab">
            <h2>{pick.airline} · {pick.flight_no}</h2>
            <p className="muted">{from} → {to} · Dep {pick.dep} · {pick.duration} · {travelClass}</p>
            {passengers.map((p, i) => (
                <div className="pf-row" key={i}>
                    <input className="fld" placeholder={`Passenger ${i + 1} name`} value={p.name}
                        onChange={(e) => setPassengers(passengers.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
                    <input className="fld" placeholder="Age" inputMode="numeric" style={{ maxWidth: 90 }} value={p.age}
                        onChange={(e) => setPassengers(passengers.map((x, j) => j === i ? { ...x, age: e.target.value.replace(/\D/g, "") } : x))} />
                </div>
            ))}
            <button className="link" onClick={() => setPassengers([...passengers, { name: "", age: "" }])}>+ Add passenger</button>
            <button className="primary" onClick={proceed}>Proceed · ₹{pick.fare * passengers.length}</button>
            <button className="link" onClick={() => setPick(null)}>Back to results</button>
        </div>
    );

    return (
        <div className="tab">
            <h2>Flight Tickets</h2>
            <select className="fld" value={from} onChange={(e) => setFrom(e.target.value)}>
                <option value="">From airport</option>
                {airports.map((a) => <option key={a.code} value={a.code}>{a.city} ({a.code})</option>)}
            </select>
            <select className="fld" value={to} onChange={(e) => setTo(e.target.value)}>
                <option value="">To airport</option>
                {airports.map((a) => <option key={a.code} value={a.code}>{a.city} ({a.code})</option>)}
            </select>
            <div className="pf-row">
                <input className="fld" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
                <select className="fld" value={travelClass} onChange={(e) => setTravelClass(e.target.value)}>
                    <option value="ECONOMY">Economy</option>
                    <option value="BUSINESS">Business</option>
                </select>
            </div>
            <button className="primary" onClick={search}>Search Flights</button>

            {results && results.map((f) => (
                <div className="result-card" key={f.flight_no}>
                    <div className="rc-head"><strong>{f.airline}</strong><span className="muted">{f.flight_no}</span></div>
                    <div className="muted">Dep {f.dep} · {f.duration}</div>
                    <div className="rc-foot"><span className="amt">₹{f.fare}</span><button className="mini" onClick={() => setPick(f)}>Select</button></div>
                </div>
            ))}
        </div>
    );
}
