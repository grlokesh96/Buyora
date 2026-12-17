import { useEffect, useState } from "react";
import { apiGet, apiPost, currentUser } from "../api.js";
import PaymentMethods from "../PaymentMethods.jsx";

const today = () => new Date().toISOString().slice(0, 10);

export default function TrainsTab({ toast }) {
    const [stations, setStations] = useState([]);
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [date, setDate] = useState(today());
    const [results, setResults] = useState(null);
    const [pick, setPick] = useState(null); // { train, cls }
    const [passengers, setPassengers] = useState([{ name: "", age: "" }]);
    const [pay, setPay] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);

    useEffect(() => {
        apiGet("/trains/stations").then((d) => setStations(d.stations || [])).catch(() => { });
    }, []);

    async function search() {
        if (!from || !to) return toast("Select origin and destination", "error");
        if (from === to) return toast("Origin and destination cannot be the same", "error");
        try {
            const d = await apiPost("/trains/search", { from, to, date });
            setResults(d.trains || []);
            if (!(d.trains || []).length) toast("No direct trains found for this route", "error");
        } catch (e) { toast(e.message || "Search failed", "error"); }
    }

    function selectClass(train, cls) {
        setPick({ train, cls });
        setPassengers([{ name: "", age: "" }]);
    }

    function proceed() {
        if (passengers.some((p) => !p.name.trim() || !p.age)) return toast("Enter all passenger details", "error");
        if (!currentUser()?.email) return toast("Please login on the home page first", "error");
        setPay(true);
    }

    async function onConfirm({ method }) {
        setBusy(true);
        try {
            const res = await apiPost("/trains/book", {
                email: currentUser().email, train_no: pick.train.no, travel_class: pick.cls.code,
                date, passengers, payment_method: method,
            });
            setDone(res);
            toast("Train ticket booked", "success");
        } catch (e) { toast(e.message || "Booking failed", "error"); }
        setBusy(false);
    }

    if (done) return (
        <div className="ticket">
            <div className="ok">🚆 Train Booked · PNR {done.pnr}</div>
            <p>{done.train} · {done.class}</p>
            <p className="big">₹{done.fare}</p>
            <p className="ref">{done.passengers} passenger(s)</p>
            <button className="link" onClick={() => { setDone(null); setPay(false); setPick(null); setResults(null); }}>Book another</button>
        </div>
    );

    if (pay) {
        const fare = pick.cls.fare * passengers.length;
        return <PaymentMethods amount={fare} busy={busy} onConfirm={onConfirm} />;
    }

    if (pick) return (
        <div className="tab">
            <h2>{pick.train.name} · {pick.cls.name}</h2>
            <p className="muted">{pick.train.from} → {pick.train.to} · {pick.train.dep}–{pick.train.arr}</p>
            {passengers.map((p, i) => (
                <div className="pf-row" key={i}>
                    <input className="fld" placeholder={`Passenger ${i + 1} name`} value={p.name}
                        onChange={(e) => setPassengers(passengers.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
                    <input className="fld" placeholder="Age" inputMode="numeric" style={{ maxWidth: 90 }} value={p.age}
                        onChange={(e) => setPassengers(passengers.map((x, j) => j === i ? { ...x, age: e.target.value.replace(/\D/g, "") } : x))} />
                </div>
            ))}
            <button className="link" onClick={() => setPassengers([...passengers, { name: "", age: "" }])}>+ Add passenger</button>
            <button className="primary" onClick={proceed}>Proceed · ₹{pick.cls.fare * passengers.length}</button>
            <button className="link" onClick={() => setPick(null)}>Back to results</button>
        </div>
    );

    return (
        <div className="tab">
            <h2>Train Tickets</h2>
            <select className="fld" value={from} onChange={(e) => setFrom(e.target.value)}>
                <option value="">From station</option>
                {stations.map((s) => <option key={s.code} value={s.code}>{s.name} ({s.code})</option>)}
            </select>
            <select className="fld" value={to} onChange={(e) => setTo(e.target.value)}>
                <option value="">To station</option>
                {stations.map((s) => <option key={s.code} value={s.code}>{s.name} ({s.code})</option>)}
            </select>
            <input className="fld" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            <button className="primary" onClick={search}>Search Trains</button>

            {results && results.map((t) => (
                <div className="result-card" key={t.no}>
                    <div className="rc-head"><strong>{t.name}</strong><span className="muted">#{t.no}</span></div>
                    <div className="muted">{t.from} {t.dep} → {t.to} {t.arr}</div>
                    <div className="cls-row">
                        {t.classes.map((c) => (
                            <button key={c.code} className="cls" onClick={() => selectClass(t, c)}>
                                {c.code} ₹{c.fare}<em>{c.availability}</em>
                            </button>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
