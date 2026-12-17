import { useEffect, useMemo, useState } from "react";
import { apiGet, apiPost, currentUser } from "../api.js";
import PaymentMethods from "../PaymentMethods.jsx";

const PLAN_LABEL = { term: "Term Life", health: "Health", motor: "Motor" };
const COVERS = [500000, 1000000, 2500000, 5000000, 10000000];

export default function InsuranceTab({ toast }) {
    const [insurers, setInsurers] = useState({});
    const [planType, setPlanType] = useState("term");
    const [insurerId, setInsurerId] = useState("");
    const [cover, setCover] = useState(1000000);
    const [age, setAge] = useState(30);
    const [quote, setQuote] = useState(null);
    const [pay, setPay] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);

    useEffect(() => {
        apiGet("/insurance/plans").then((d) => setInsurers(d.insurers || {})).catch(() => { });
    }, []);

    const options = useMemo(() => insurers[planType] || [], [insurers, planType]);

    async function getQuote() {
        if (!insurerId) return toast("Select an insurer", "error");
        try {
            const q = await apiPost("/insurance/quote", { plan_type: planType, insurer_id: insurerId, sum_assured: cover, age: Number(age) });
            setQuote(q);
        } catch (e) { toast(e.message || "Quote failed", "error"); }
    }

    function proceed() {
        if (!currentUser()?.email) return toast("Please login on the home page first", "error");
        setPay(true);
    }

    async function onConfirm({ method }) {
        setBusy(true);
        try {
            const res = await apiPost("/insurance/buy", {
                email: currentUser().email, plan_type: planType, insurer_id: insurerId,
                sum_assured: cover, premium: quote.premium, payment_method: method,
            });
            setDone(res);
            toast("Policy purchased", "success");
        } catch (e) { toast(e.message || "Purchase failed", "error"); }
        setBusy(false);
    }

    if (done) return (
        <div className="ticket">
            <div className="ok">🛡️ Policy Active · {done.policy_number}</div>
            <p>{done.insurer}</p>
            <p className="big">₹{done.premium}/yr</p>
            <button className="link" onClick={() => { setDone(null); setPay(false); setQuote(null); }}>Buy another</button>
        </div>
    );

    if (pay) return <PaymentMethods amount={quote.premium} busy={busy} onConfirm={onConfirm} />;

    return (
        <div className="tab">
            <h2>Insurance</h2>
            <div className="segs">
                {Object.keys(PLAN_LABEL).map((k) => (
                    <button key={k} className={`seg ${planType === k ? "on" : ""}`} onClick={() => { setPlanType(k); setInsurerId(""); setQuote(null); }}>{PLAN_LABEL[k]}</button>
                ))}
            </div>
            <select className="fld" value={insurerId} onChange={(e) => { setInsurerId(e.target.value); setQuote(null); }}>
                <option value="">Select insurer</option>
                {options.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
            </select>
            <div className="pf-row">
                <select className="fld" value={cover} onChange={(e) => { setCover(Number(e.target.value)); setQuote(null); }}>
                    {COVERS.map((c) => <option key={c} value={c}>Cover ₹{(c / 100000).toFixed(0)}L</option>)}
                </select>
                <input className="fld" type="number" min="18" max="80" style={{ maxWidth: 110 }} value={age}
                    onChange={(e) => { setAge(e.target.value); setQuote(null); }} placeholder="Age" />
            </div>
            {!quote ? (
                <button className="primary" onClick={getQuote}>Get Quote</button>
            ) : (
                <div className="bill-box">
                    <div className="bill-row"><span>Insurer</span><strong>{quote.insurer}</strong></div>
                    <div className="bill-row"><span>Cover</span><strong>₹{(quote.sum_assured / 100000).toFixed(0)}L</strong></div>
                    <div className="bill-row"><span>Annual Premium</span><strong>₹{quote.premium}</strong></div>
                    <button className="primary" onClick={proceed}>Buy · ₹{quote.premium}/yr</button>
                </div>
            )}
        </div>
    );
}
