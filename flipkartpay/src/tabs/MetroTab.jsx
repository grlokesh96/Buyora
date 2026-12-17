import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost, currentUser } from "../api.js";
import PaymentMethods from "../PaymentMethods.jsx";

export default function MetroTab({ toast }) {
    const [cities, setCities] = useState([]);
    const [cityKey, setCityKey] = useState("");
    const [cityData, setCityData] = useState(null);
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [quote, setQuote] = useState(null);
    const [pay, setPay] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);

    useEffect(() => {
        apiGet("/metro/cities").then((d) => setCities(d.cities || [])).catch(() => { });
    }, []);

    useEffect(() => {
        if (!cityKey) return;
        apiGet(`/metro/city/${cityKey}`).then(setCityData).catch(() => setCityData(null));
        setFrom(""); setTo(""); setQuote(null);
    }, [cityKey]);

    const allStations = useMemo(() => {
        if (!cityData) return [];
        const set = new Set();
        (cityData.lines || []).forEach((l) => l.stations.forEach((s) => set.add(s)));
        return [...set].sort();
    }, [cityData]);

    async function getFare() {
        if (!from || !to) return toast("Select origin and destination", "error");
        if (from === to) return toast("Origin and destination cannot be the same", "error");
        try {
            const q = await apiPost("/metro/fare", { city: cityKey, from, to });
            setQuote(q);
        } catch (e) {
            toast(e.message || "No route found", "error");
        }
    }

    function proceed() {
        if (!currentUser()?.email) return toast("Please login on the home page first", "error");
        setPay(true);
    }

    async function onConfirm({ method }) {
        setBusy(true);
        try {
            const res = await apiPost("/metro/book", { email: currentUser().email, city: cityKey, from, to, payment_method: method });
            setDone(res);
            toast("Metro ticket booked", "success");
        } catch (e) {
            toast(e.message || "Booking failed", "error");
        }
        setBusy(false);
    }

    if (done) return (
        <div className="ticket">
            <div className="ok">🚇 Metro Ticket Booked</div>
            <p>{done.city}: {done.from} → {done.to}</p>
            <p className="big">₹{done.fare}</p>
            <div className="qr">▦ {done.token}</div>
            <button className="link" onClick={() => { setDone(null); setPay(false); setQuote(null); }}>Book another</button>
        </div>
    );

    if (pay) return <PaymentMethods amount={quote.fare} busy={busy} onConfirm={onConfirm} />;

    return (
        <div className="tab">
            <h2>Metro Ticket</h2>
            <select className="fld" value={cityKey} onChange={(e) => setCityKey(e.target.value)}>
                <option value="">Select city</option>
                {cities.map((c) => <option key={c.key} value={c.key}>{c.name} ({c.lines} lines · {c.stations} stations)</option>)}
            </select>
            {cityData && (
                <>
                    <select className="fld" value={from} onChange={(e) => { setFrom(e.target.value); setQuote(null); }}>
                        <option value="">From station</option>
                        {allStations.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    <select className="fld" value={to} onChange={(e) => { setTo(e.target.value); setQuote(null); }}>
                        <option value="">To station</option>
                        {allStations.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {!quote ? (
                        <button className="primary" onClick={getFare}>Check Fare</button>
                    ) : (
                        <div className="bill-box">
                            <div className="bill-row"><span>Stations</span><strong>{quote.stations}</strong></div>
                            {quote.interchanges?.length > 0 && <div className="bill-row"><span>Interchange</span><strong>{quote.interchanges.join(", ")}</strong></div>}
                            <div className="bill-row"><span>Fare</span><strong>₹{quote.fare}</strong></div>
                            <button className="primary" onClick={proceed}>Book · ₹{quote.fare}</button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
}
