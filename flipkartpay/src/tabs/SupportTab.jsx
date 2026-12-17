import { useCallback, useEffect, useState } from "react";
import { apiGet, apiPost, currentUser } from "../api.js";

const CATEGORIES = ["Order Issue", "Payment", "Refund", "Delivery", "Account", "Other"];

export default function SupportTab({ toast }) {
    const [tickets, setTickets] = useState([]);
    const [form, setForm] = useState({ subject: "", category: "Order Issue", message: "" });
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        const email = currentUser()?.email;
        if (!email) return;
        try {
            const d = await apiGet(`/support/tickets?email=${encodeURIComponent(email)}`);
            setTickets(d.tickets || []);
        } catch { /* ignore */ }
    }, []);

    useEffect(() => { load(); }, [load]);

    async function create() {
        if (!currentUser()?.email) return toast("Please login on the home page first", "error");
        if (!form.subject.trim() || !form.message.trim()) return toast("Enter subject and message", "error");
        setBusy(true);
        try {
            await apiPost("/support/tickets", { email: currentUser().email, ...form });
            setForm({ subject: "", category: "Order Issue", message: "" });
            toast("Ticket raised", "success");
            await load();
        } catch (e) { toast(e.message || "Could not raise ticket", "error"); }
        setBusy(false);
    }

    async function close(ref) {
        try {
            await apiPost("/support/close", { email: currentUser().email, ticket_ref: ref });
            toast("Ticket closed", "success");
            await load();
        } catch (e) { toast(e.message || "Could not close ticket", "error"); }
    }

    return (
        <div className="tab">
            <h2>Customer Support</h2>
            <input className="fld" placeholder="Subject" value={form.subject}
                onChange={(e) => setForm({ ...form, subject: e.target.value })} />
            <select className="fld" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <textarea className="fld" rows={3} placeholder="Describe your issue" value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })} />
            <button className="primary" disabled={busy} onClick={create}>{busy ? "Submitting..." : "Raise Ticket"}</button>

            {tickets.length > 0 && (
                <>
                    <h2 style={{ marginTop: 20 }}>My Tickets</h2>
                    {tickets.map((t) => (
                        <div className="result-card" key={t.id}>
                            <div className="rc-head"><strong>{t.subject}</strong><span className="muted">{t.status}</span></div>
                            <div className="muted">{t.category} · {t.ticket_ref}</div>
                            <div className="muted" style={{ marginTop: 4 }}>{t.message}</div>
                            {t.status === "open" && (
                                <div className="rc-foot"><span /><button className="mini" onClick={() => close(t.ticket_ref)}>Close ticket</button></div>
                            )}
                        </div>
                    ))}
                </>
            )}
        </div>
    );
}
