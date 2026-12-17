import { useMemo, useState } from "react";
import { OPERATORS, PLAN_CATEGORIES, plans } from "../plans.js";
import { apiPost, currentUser } from "../api.js";
import PaymentMethods from "../PaymentMethods.jsx";

export default function MobileTab({ toast }) {
    const [mobile, setMobile] = useState("");
    const [operator, setOperator] = useState("");
    const [category, setCategory] = useState("data");
    const [plan, setPlan] = useState(null);
    const [custom, setCustom] = useState("");
    const [pay, setPay] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);

    const amount = plan ? plan.amount : Number(custom || 0);
    const list = useMemo(() => (operator && plans[operator] ? plans[operator][category] || [] : []), [operator, category]);

    function proceed() {
        if (!/^\d{10}$/.test(mobile)) return toast("Enter a valid 10-digit number", "error");
        if (!operator) return toast("Select an operator", "error");
        if (amount <= 0) return toast("Select a plan or enter amount", "error");
        if (!currentUser()?.email) return toast("Please login on the home page first", "error");
        setPay(true);
    }

    async function onConfirm({ method }) {
        setBusy(true);
        const res = await apiPost("/recharges", {
            email: currentUser().email, mobile_number: mobile, operator_name: operator,
            plan_name: plan ? `${plan.amount} - ${plan.details}` : `Custom ₹${amount}`,
            amount, payment_method: method, status: "success",
            transaction_reference: `FPAY-${Date.now()}`,
        }, { queueOnFail: true });
        setBusy(false);
        setDone({ mobile, operator, amount, ref: res.transaction_reference || `FPAY-${Date.now()}` });
        toast("Recharge successful", "success");
    }

    if (done) return (
        <div className="ticket">
            <div className="ok">✅ Recharge Successful</div>
            <p>{done.operator.toUpperCase()} · {done.mobile}</p>
            <p className="big">₹{done.amount}</p>
            <button className="link" onClick={() => { setDone(null); setPay(false); setPlan(null); setCustom(""); }}>New recharge</button>
        </div>
    );

    if (pay) return <PaymentMethods amount={amount} busy={busy} onConfirm={onConfirm} />;

    return (
        <div className="tab">
            <h2>Mobile Recharge</h2>
            <input className="fld" inputMode="numeric" maxLength={10} placeholder="10-digit mobile number"
                value={mobile} onChange={(e) => setMobile(e.target.value.replace(/\D/g, ""))} />
            <div className="chips">
                {OPERATORS.map((o) => (
                    <button key={o.key} className={`chip ${operator === o.key ? "on" : ""}`} onClick={() => setOperator(o.key)}>{o.icon} {o.name}</button>
                ))}
            </div>
            <div className="segs">
                {PLAN_CATEGORIES.map((c) => (
                    <button key={c.key} className={`seg ${category === c.key ? "on" : ""}`} onClick={() => { setCategory(c.key); setPlan(null); }}>{c.label}</button>
                ))}
            </div>
            <div className="list">
                {list.map((p, i) => (
                    <button key={i} className={`row ${plan === p ? "on" : ""}`} onClick={() => { setPlan(p); setCustom(""); }}>
                        <span className="amt">₹{p.amount}</span><span className="det">{p.details}</span><span className="val">{p.validity}</span>
                    </button>
                ))}
            </div>
            <input className="fld" inputMode="numeric" placeholder="Or enter custom amount"
                value={custom} onChange={(e) => { setCustom(e.target.value.replace(/\D/g, "")); setPlan(null); }} />
            <button className="primary" onClick={proceed}>Proceed · ₹{amount || 0}</button>
        </div>
    );
}
