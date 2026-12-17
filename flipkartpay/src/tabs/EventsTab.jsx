import { useEffect, useState } from "react";
import { apiGet, apiPost, currentUser } from "../api.js";
import PaymentMethods from "../PaymentMethods.jsx";

export default function EventsTab({ toast }) {
    const [cities, setCities] = useState([]);
    const [city, setCity] = useState("");
    const [events, setEvents] = useState([]);
    const [pick, setPick] = useState(null); // { event, category }
    const [tickets, setTickets] = useState(1);
    const [pay, setPay] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);

    useEffect(() => {
        apiGet("/events/cities").then((d) => setCities(d.cities || [])).catch(() => { });
    }, []);

    useEffect(() => {
        if (!city) return;
        setPick(null); setEvents([]);
        apiGet(`/events/city/${city}`).then((d) => setEvents(d.events || [])).catch(() => setEvents([]));
    }, [city]);

    function proceed() {
        if (!currentUser()?.email) return toast("Please login on the home page first", "error");
        setPay(true);
    }

    async function onConfirm({ method }) {
        setBusy(true);
        try {
            const res = await apiPost("/events/book", {
                email: currentUser().email, city, event_name: pick.event.name, venue: pick.event.venue,
                event_date: pick.event.date, seat_category: pick.category.name, tickets: Number(tickets),
                price: pick.category.price, payment_method: method,
            });
            setDone(res);
            toast("Event ticket booked", "success");
        } catch (e) { toast(e.message || "Booking failed", "error"); }
        setBusy(false);
    }

    if (done) return (
        <div className="ticket">
            <div className="ok">🎟️ Event Booked · {done.booking_ref}</div>
            <p>{done.event_name}</p>
            <p className="muted">{done.tickets} ticket(s)</p>
            <p className="big">₹{done.amount}</p>
            <div className="qr">▦ {done.booking_ref}</div>
            <button className="link" onClick={() => { setDone(null); setPay(false); setPick(null); }}>Book another</button>
        </div>
    );

    if (pay) return <PaymentMethods amount={pick.category.price * Number(tickets)} busy={busy} onConfirm={onConfirm} />;

    if (pick) return (
        <div className="tab">
            <h2>{pick.event.name}</h2>
            <p className="muted">{pick.event.type} · {pick.event.venue} · {pick.event.date} · {pick.category.name}</p>
            <div className="pf-row">
                <span className="muted" style={{ alignSelf: "center" }}>Tickets</span>
                <input className="fld" type="number" min="1" max="10" style={{ maxWidth: 110 }} value={tickets}
                    onChange={(e) => setTickets(Math.max(1, Number(e.target.value)))} />
            </div>
            <button className="primary" onClick={proceed}>Book · ₹{pick.category.price * Number(tickets)}</button>
            <button className="link" onClick={() => setPick(null)}>Back to events</button>
        </div>
    );

    return (
        <div className="tab">
            <h2>Events</h2>
            <select className="fld" value={city} onChange={(e) => setCity(e.target.value)}>
                <option value="">Select city</option>
                {cities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {events.map((ev) => (
                <div className="result-card" key={ev.id}>
                    <div className="rc-head"><strong>{ev.name}</strong><span className="muted">{ev.type}</span></div>
                    <div className="muted">{ev.venue} · {ev.date}</div>
                    <div className="cls-row">
                        {ev.categories.map((cat) => (
                            <button key={cat.code} className="cls" onClick={() => setPick({ event: ev, category: cat })}>
                                {cat.name}<em>₹{cat.price}</em>
                            </button>
                        ))}
                    </div>
                </div>
            ))}
        </div>
    );
}
