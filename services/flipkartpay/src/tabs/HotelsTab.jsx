import { useEffect, useState } from "react";
import { apiGet, apiPost, currentUser } from "../api.js";
import PaymentMethods from "../PaymentMethods.jsx";

const today = () => new Date().toISOString().slice(0, 10);

export default function HotelsTab({ toast }) {
    const [cities, setCities] = useState([]);
    const [city, setCity] = useState("");
    const [checkin, setCheckin] = useState(today());
    const [nights, setNights] = useState(1);
    const [results, setResults] = useState(null);
    const [pick, setPick] = useState(null); // { hotel, room }
    const [pay, setPay] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);

    useEffect(() => {
        apiGet("/hotels/cities").then((d) => setCities(d.cities || [])).catch(() => { });
    }, []);

    async function search() {
        if (!city) return toast("Select a city", "error");
        try {
            const d = await apiPost("/hotels/search", { city, checkin });
            setResults(d.hotels || []);
        } catch (e) { toast(e.message || "Search failed", "error"); }
    }

    function proceed() {
        if (!currentUser()?.email) return toast("Please login on the home page first", "error");
        setPay(true);
    }

    async function onConfirm({ method }) {
        setBusy(true);
        try {
            const res = await apiPost("/hotels/book", {
                email: currentUser().email, city, hotel: pick.hotel.name, room_type: pick.room.name,
                checkin, nights: Number(nights), price: pick.room.price, payment_method: method,
            });
            setDone(res);
            toast("Hotel booked", "success");
        } catch (e) { toast(e.message || "Booking failed", "error"); }
        setBusy(false);
    }

    if (done) return (
        <div className="ticket">
            <div className="ok">🏨 Hotel Booked · {done.booking_ref}</div>
            <p>{done.hotel}</p>
            <p className="muted">{done.nights} night(s)</p>
            <p className="big">₹{done.amount}</p>
            <button className="link" onClick={() => { setDone(null); setPay(false); setPick(null); setResults(null); }}>Book another</button>
        </div>
    );

    if (pay) return <PaymentMethods amount={pick.room.price * Number(nights)} busy={busy} onConfirm={onConfirm} />;

    if (pick) return (
        <div className="tab">
            <h2>{pick.hotel.name}</h2>
            <p className="muted">{"★".repeat(pick.hotel.stars)} · ⭐ {pick.hotel.rating} · {pick.room.name}</p>
            <div className="pf-row">
                <input className="fld" type="date" value={checkin} onChange={(e) => setCheckin(e.target.value)} />
                <input className="fld" type="number" min="1" style={{ maxWidth: 110 }} value={nights}
                    onChange={(e) => setNights(Math.max(1, Number(e.target.value)))} />
            </div>
            <div className="bill-box">
                <div className="bill-row"><span>Per night</span><strong>₹{pick.room.price}</strong></div>
                <div className="bill-row"><span>Nights</span><strong>{nights}</strong></div>
                <div className="bill-row"><span>Total</span><strong>₹{pick.room.price * Number(nights)}</strong></div>
            </div>
            <button className="primary" onClick={proceed}>Book · ₹{pick.room.price * Number(nights)}</button>
            <button className="link" onClick={() => setPick(null)}>Back to hotels</button>
        </div>
    );

    return (
        <div className="tab">
            <h2>Hotels</h2>
            <select className="fld" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="">Select city</option>
                {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input className="fld" type="date" value={checkin} onChange={(e) => setCheckin(e.target.value)} />
            <button className="primary" onClick={search}>Search Hotels</button>

            {results && results.map((h) => (
                <div className="result-card" key={h.id}>
                    <div className="rc-head"><strong>{h.name}</strong><span className="muted">{"★".repeat(h.stars)} · ⭐ {h.rating}</span></div>
                    <div className="cls-row">
                        {h.rooms.map((r) => (
                            <button key={r.code} className="cls" onClick={() => setPick({ hotel: h, room: r })}>
                                {r.name}<em>₹{r.price}/night</em>
                            </button>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
