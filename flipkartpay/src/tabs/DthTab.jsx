import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost, currentUser } from "../api.js";
import PaymentMethods from "../PaymentMethods.jsx";

export default function DthTab({ toast }) {
    const [providers, setProviders] = useState([]);
    const [providerId, setProviderId] = useState("");
    const [subscriber, setSubscriber] = useState("");
    const [pack, setPack] = useState(null);
    const [pay, setPay] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);

    useEffect(() => {
        apiGet("/bills/dth/providers").then((d) => setProviders(d.providers || [])).catch(() => { });
    }, []);

    const provider = useMemo(() => providers.find((p) => p.id === providerId), [providers, providerId]);

    function proceed() {
        if (!providerId) return toast("Select a DTH provider", "error");
        if (!subscriber.trim()) return toast("Enter subscriber/VC number", "error");
        if (!pack) return toast("Select a pack", "error");
        if (!currentUser()?.email) return toast("Please login on the home page first", "error");
        setPay(true);
    }

    async function onConfirm({ method }) {
        setBusy(true);
        const res = await apiPost("/bills/dth", {
            email: currentUser().email, provider: providerId, subscriber_no: subscriber,
            amount: pack.amount, payment_method: method,
        }, { queueOnFail: true });
        setBusy(false);
        setDone({ provider: provider.name, subscriber, amount: pack.amount, ref: res.transaction_reference });
        toast("DTH recharge successful", "success");
    }

    if (done) return (
        <div className="ticket">
            <div className="ok">✅ DTH Recharge Successful</div>
            <p>{done.provider} · {done.subscriber}</p>
            <p className="big">₹{done.amount}</p>
            {done.ref && <p className="ref">Ref: {done.ref}</p>}
            <button className="link" onClick={() => { setDone(null); setPay(false); setPack(null); }}>New recharge</button>
        </div>
    );

    if (pay) return <PaymentMethods amount={pack.amount} busy={busy} onConfirm={onConfirm} />;

    return (
        <div className="tab">
            <h2>DTH Recharge</h2>
            <div className="chips">
                {providers.map((p) => (
                    <button key={p.id} className={`chip ${providerId === p.id ? "on" : ""}`} onClick={() => { setProviderId(p.id); setPack(null); }}>{p.name}</button>
                ))}
            </div>
            <input className="fld" placeholder="Subscriber / VC number" value={subscriber}
                onChange={(e) => setSubscriber(e.target.value)} />
            {provider && (
                <div className="list">
                    {provider.packs.map((pk, i) => (
                        <button key={i} className={`row ${pack === pk ? "on" : ""}`} onClick={() => setPack(pk)}>
                            <span className="amt">₹{pk.amount}</span><span className="det">{pk.name}</span><span className="val">{pk.validity}</span>
                        </button>
                    ))}
                </div>
            )}
            <button className="primary" onClick={proceed}>Proceed{pack ? ` · ₹${pack.amount}` : ""}</button>
        </div>
    );
}
