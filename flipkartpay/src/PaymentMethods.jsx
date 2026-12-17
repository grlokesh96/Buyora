import { useEffect, useState } from "react";
import { apiBase } from "./api.js";

// Shared payment method selector used by every paid flow.
// onConfirm receives { method, status } — status is "pending" for COD, else "paid".
// Set allowCOD only for e-commerce checkout.
export default function PaymentMethods({ amount, allowCOD = false, onConfirm, busy }) {
    const [group, setGroup] = useState("upi");
    const [upiApp, setUpiApp] = useState("PhonePe");
    const [bank, setBank] = useState("HDFC Bank");
    const [card, setCard] = useState({ number: "", expiry: "", cvv: "" });
    const [error, setError] = useState("");
    const [upiIntent, setUpiIntent] = useState(null);

    const upiApps = ["PhonePe", "Google Pay", "Paytm", "BHIM"];
    const banks = ["HDFC Bank", "ICICI Bank", "SBI", "Axis Bank", "Kotak", "Yes Bank"];

    // Fetch the real UPI intent (built from the merchant VPA in Secrets Manager)
    // when UPI is selected and an amount is known.
    useEffect(() => {
        if (group !== "upi" || !amount) return;
        let cancelled = false;
        fetch(`${apiBase()}/payments/upi-intent?amount=${encodeURIComponent(amount)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => { if (!cancelled) setUpiIntent(d); })
            .catch(() => { if (!cancelled) setUpiIntent(null); });
        return () => { cancelled = true; };
    }, [group, amount]);

    function validateCard() {
        const num = card.number.replace(/\s/g, "");
        if (!/^\d{16}$/.test(num)) return "Enter a valid 16-digit card number";
        if (!/^\d{2}\/\d{2}$/.test(card.expiry)) return "Expiry must be MM/YY";
        if (!/^\d{3}$/.test(card.cvv)) return "CVV must be 3 digits";
        return "";
    }

    function confirm() {
        setError("");
        let method;
        if (group === "cod") method = "Cash on Delivery";
        else if (group === "upi") method = `UPI · ${upiApp}`;
        else if (group === "card") {
            const e = validateCard();
            if (e) { setError(e); return; }
            method = "Credit/Debit Card";
        } else if (group === "netbanking") method = `Net Banking · ${bank}`;
        else method = "Wallet";
        const status = group === "cod" ? "pending" : "paid";
        onConfirm({ method, status });
    }

    return (
        <div className="pay">
            <h3>Payment {amount != null && <span className="pay-amt">₹{Number(amount).toLocaleString("en-IN")}</span>}</h3>

            <div className="pay-tabs">
                <button className={`pay-tab ${group === "upi" ? "on" : ""}`} onClick={() => setGroup("upi")}>UPI</button>
                <button className={`pay-tab ${group === "card" ? "on" : ""}`} onClick={() => setGroup("card")}>Card</button>
                <button className={`pay-tab ${group === "netbanking" ? "on" : ""}`} onClick={() => setGroup("netbanking")}>Net Banking</button>
                <button className={`pay-tab ${group === "wallet" ? "on" : ""}`} onClick={() => setGroup("wallet")}>Wallet</button>
                {allowCOD && <button className={`pay-tab ${group === "cod" ? "on" : ""}`} onClick={() => setGroup("cod")}>COD</button>}
            </div>

            {group === "upi" && (
                <div className="pay-body">
                    <div className="upi-apps">
                        {upiApps.map((a) => (
                            <button key={a} className={`upi-app ${upiApp === a ? "on" : ""}`} onClick={() => setUpiApp(a)}>{a}</button>
                        ))}
                    </div>
                    {upiIntent?.upi_link ? (
                        <div className="upi-live">
                            <div className="upi-qr">▦ Scan to pay</div>
                            <p className="upi-vpa">Pay to <strong>{upiIntent.vpa}</strong> ({upiIntent.payee})</p>
                            <a className="upi-open" href={upiIntent.upi_link}>Open in UPI app · ₹{upiIntent.amount}</a>
                        </div>
                    ) : (
                        <div className="upi-qr" aria-hidden>▦ UPI not configured yet</div>
                    )}
                </div>
            )}

            {group === "card" && (
                <div className="pay-body">
                    <input className="pf" placeholder="Card number" inputMode="numeric" maxLength={19}
                        value={card.number}
                        onChange={(e) => setCard({ ...card, number: e.target.value.replace(/[^\d]/g, "").replace(/(\d{4})(?=\d)/g, "$1 ") })} />
                    <div className="pf-row">
                        <input className="pf" placeholder="MM/YY" maxLength={5} value={card.expiry}
                            onChange={(e) => { let v = e.target.value.replace(/[^\d]/g, ""); if (v.length > 2) v = v.slice(0, 2) + "/" + v.slice(2, 4); setCard({ ...card, expiry: v }); }} />
                        <input className="pf" placeholder="CVV" inputMode="numeric" maxLength={3} value={card.cvv}
                            onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/[^\d]/g, "") })} />
                    </div>
                </div>
            )}

            {group === "netbanking" && (
                <div className="pay-body">
                    <select className="pf" value={bank} onChange={(e) => setBank(e.target.value)}>
                        {banks.map((b) => <option key={b}>{b}</option>)}
                    </select>
                </div>
            )}

            {group === "wallet" && <div className="pay-body"><p className="muted">Pay using your Flipkart Wallet balance.</p></div>}
            {group === "cod" && <div className="pay-body"><p className="muted">Pay in cash when your order is delivered.</p></div>}

            {error && <div className="pay-err">{error}</div>}
            <button className="pay-confirm" disabled={busy} onClick={confirm}>
                {busy ? "Processing..." : group === "cod" ? "Place Order (COD)" : `Pay ₹${Number(amount || 0).toLocaleString("en-IN")}`}
            </button>
        </div>
    );
}
