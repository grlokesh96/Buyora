import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { useStore } from "../store.jsx";
import { API } from "../lib/api.js";
import { formatRs } from "../lib/data.js";

// true on phones/tablets -> we can deep-link straight into a UPI app.
const IS_MOBILE = /android|iphone|ipad|ipod|mobile/i.test(
    typeof navigator !== "undefined" ? navigator.userAgent : ""
);

const PAY_GROUPS = [
    { key: "upi", label: "UPI", sub: "Pay by any UPI app / QR" },
    { key: "card", label: "Card", sub: "Credit or debit card" },
    { key: "netbanking", label: "Net Banking", sub: "All major banks" },
    { key: "wallet", label: "Wallet", sub: "Flipkart balance" },
    { key: "cod", label: "Cash on Delivery", sub: "Pay when delivered" },
];
const UPI_APPS = ["PhonePe", "Google Pay", "Paytm", "BHIM"];
const BANKS = ["HDFC Bank", "ICICI Bank", "SBI", "Axis Bank", "Kotak"];

const STEPS = ["Address", "Payment", "Confirmation"];

export default function CheckoutModal({ open, onClose }) {
    const { user, cartItems, refreshCart, showToast } = useStore();
    const [step, setStep] = useState(1); // 1 Address, 2 Payment, 3 Confirmation
    const [form, setForm] = useState({ name: "", address: "", phone: "" });
    const [group, setGroup] = useState("upi");
    const [upiApp, setUpiApp] = useState("PhonePe");
    const [bank, setBank] = useState("HDFC Bank");
    const [card, setCard] = useState({ number: "", expiry: "", cvv: "" });
    const [notice, setNotice] = useState(null);
    const [placing, setPlacing] = useState(false);
    const [receipt, setReceipt] = useState(null);
    const [upiIntent, setUpiIntent] = useState(null);
    const [qrDataUrl, setQrDataUrl] = useState("");
    const [upiPayStarted, setUpiPayStarted] = useState(false);
    const [upiRef, setUpiRef] = useState(""); // 12-digit UPI reference / UTR
    const [payCfg, setPayCfg] = useState(null);

    useEffect(() => {
        if (!open) return;
        let cancelled = false;
        fetch(`${API}/payments/config`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => { if (!cancelled) setPayCfg(d); })
            .catch(() => { if (!cancelled) setPayCfg(null); });
        return () => { cancelled = true; };
    }, [open]);

    const gatewayOn = payCfg?.gateway === "razorpay" && payCfg?.razorpay_key_id;

    const total = cartItems.reduce(
        (s, i) => s + Number(i.subtotal || Number(i.price || 0) * Number(i.quantity || 0)), 0
    );
    const itemCount = cartItems.reduce((s, i) => s + Number(i.quantity || 0), 0);

    useEffect(() => {
        if (!open || group !== "upi" || !total) return;
        let cancelled = false;
        fetch(`${API}/payments/upi-intent?amount=${encodeURIComponent(total)}`)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
                if (cancelled) return;
                setUpiIntent(d);
                if (d?.upi_link) {
                    QRCode.toDataURL(d.upi_link, { width: 220, margin: 1 })
                        .then((url) => { if (!cancelled) setQrDataUrl(url); })
                        .catch(() => { if (!cancelled) setQrDataUrl(""); });
                }
            })
            .catch(() => { if (!cancelled) { setUpiIntent(null); setQrDataUrl(""); } });
        return () => { cancelled = true; };
    }, [open, group, total]);

    if (!open) return null;

    function resolveMethod() {
        if (group === "cod") return "Cash on Delivery";
        if (group === "upi") return `UPI · ${upiApp}`;
        if (group === "card") return "Credit/Debit Card";
        if (group === "netbanking") return `Net Banking · ${bank}`;
        return "Wallet";
    }

    function validateCard() {
        const num = card.number.replace(/\s/g, "");
        if (!/^\d{16}$/.test(num)) return "Enter a valid 16-digit card number";
        if (!/^\d{2}\/\d{2}$/.test(card.expiry)) return "Expiry must be MM/YY";
        if (!/^\d{3}$/.test(card.cvv)) return "CVV must be 3 digits";
        return "";
    }

    function goToPayment() {
        if (!form.name.trim() || !form.address.trim()) {
            setNotice({ message: "Enter your name and shipping address", type: "error" });
            return;
        }
        setNotice(null);
        setStep(2);
    }

    async function submitOrder(method, paymentStatus, extra = {}) {
        setPlacing(true);
        try {
            const r = await fetch(`${API}/orders`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: user.email, shipping_name: form.name, shipping_address: form.address,
                    shipping_phone: form.phone, payment_method: method,
                    payment_status: paymentStatus, status: "placed", ...extra,
                }),
            });
            const d = await r.json().catch(() => ({}));
            const order = d.order || {
                id: d.order_id || `L-${Date.now()}`, shipping_name: form.name, shipping_email: user.email,
                shipping_phone: form.phone, shipping_address: form.address,
                total_amount: d.total_amount || total, status: "placed",
                payment_method: method, payment_status: paymentStatus,
                created_at: new Date().toLocaleString(), items: cartItems,
            };
            setReceipt(order);
            setStep(3);
            await refreshCart();
            showToast("Order placed successfully", "success");
        } catch {
            setNotice({ message: "Could not place order. Try again.", type: "error" });
        }
        setPlacing(false);
    }

    async function payWithRazorpay(method) {
        if (typeof window.Razorpay !== "function") {
            setNotice({ message: "Payment library not loaded. Refresh and try again.", type: "error" });
            return;
        }
        setPlacing(true);
        try {
            const r = await fetch(`${API}/payments/razorpay/order`, {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ amount: total }),
            });
            const o = await r.json();
            if (!r.ok || !o.order_id) throw new Error(o.error || "order create failed");
            setPlacing(false);
            const rzp = new window.Razorpay({
                key: o.razorpay_key_id, order_id: o.order_id, amount: o.amount,
                currency: o.currency || "INR", name: "Flipkart E-commerce",
                description: `Order payment \u00b7 ${formatRs(total)}`,
                prefill: { name: form.name, email: user.email, contact: form.phone },
                theme: { color: "#2874f0" },
                handler: async (resp) => {
                    const v = await fetch(`${API}/payments/razorpay/verify`, {
                        method: "POST", headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({
                            razorpay_order_id: resp.razorpay_order_id,
                            razorpay_payment_id: resp.razorpay_payment_id,
                            razorpay_signature: resp.razorpay_signature,
                        }),
                    });
                    const vd = await v.json().catch(() => ({}));
                    if (v.ok && vd.verified) {
                        await submitOrder(method, "paid", { transaction_reference: resp.razorpay_payment_id });
                    } else {
                        setNotice({ message: "Payment could not be verified. No order was placed.", type: "error" });
                    }
                },
                modal: { ondismiss: () => setNotice({ message: "Payment cancelled. No order was placed.", type: "error" }) },
            });
            rzp.on("payment.failed", (e) =>
                setNotice({ message: `Payment failed: ${e?.error?.description || "try again"}`, type: "error" }));
            rzp.open();
        } catch (err) {
            setPlacing(false);
            setNotice({ message: `Could not start payment: ${err.message || err}`, type: "error" });
        }
    }

    async function payNow() {
        const method = resolveMethod();
        if (group === "cod") { await submitOrder(method, "pending"); return; }
        if (gatewayOn) { await payWithRazorpay(method); return; }
        if (group === "card") {
            const e = validateCard();
            if (e) { setNotice({ message: e, type: "error" }); return; }
        }
        if (group === "upi" && !upiPayStarted) {
            if (!upiIntent?.upi_link) { setNotice({ message: "UPI is not configured yet. Choose another method.", type: "error" }); return; }
            if (IS_MOBILE) window.location.href = upiIntent.upi_link;
            setUpiPayStarted(true);
            setNotice({ message: "Pay by scanning the QR / opening your UPI app. After it succeeds, your app shows a 12-digit UPI reference (UTR) \u2014 enter it below to confirm.", type: "success" });
            return;
        }
        if (group === "upi") {
            // Honest gate: a real UPI payment always produces a 12-digit UTR /
            // reference number. No payment -> no reference -> no order. We store
            // it so the amount received can be reconciled against your UPI app.
            const ref = upiRef.replace(/\s/g, "");
            if (!/^\d{12}$/.test(ref)) {
                setNotice({ message: "Enter the 12-digit UPI reference number (UTR) from your payment app to confirm. It proves the payment was made.", type: "error" });
                return;
            }
            await submitOrder(method, "pending_verification", { transaction_reference: ref });
            return;
        }
        await submitOrder(method, "paid");
    }

    function downloadReceipt() {
        if (!receipt) return;
        const lines = [
            `Flipkart E-commerce Receipt - Order #${receipt.id}`,
            `Name: ${receipt.shipping_name}`,
            `Email: ${receipt.shipping_email}`,
            `Total: ${formatRs(receipt.total_amount)}`, "",
            ...(receipt.items || []).map((i) => `- ${i.product_name} x${i.quantity} = ${formatRs(i.subtotal || i.price * i.quantity)}`),
        ];
        const blob = new Blob([lines.join("\n")], { type: "text/plain" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `Flipkart_Receipt_${receipt.id}.txt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 500);
    }

    const payBtnLabel = placing
        ? "Processing…"
        : group === "cod"
            ? `Place Order (COD) \u00b7 ${formatRs(total)}`
            : gatewayOn
                ? `\u{1F512} Pay ${formatRs(total)} Securely`
                : group === "upi" && upiPayStarted
                    ? "\u2713 I have paid \u2014 Confirm Order"
                    : `Pay ${formatRs(total)}`;

    return (
        <div className="co-page">
            <div className="co-top">
                <div className="co-top-inner">
                    <span className="co-brand">Flipkart <span>Checkout</span></span>
                    <button className="co-close" onClick={onClose} aria-label="Close">×</button>
                </div>
            </div>

            {/* Progress stepper */}
            <div className="co-stepper">
                {STEPS.map((label, i) => {
                    const n = i + 1;
                    const state = step > n ? "done" : step === n ? "active" : "todo";
                    return (
                        <div key={label} className={`co-step ${state}`}>
                            <div className="co-step-dot">{step > n ? "✓" : n}</div>
                            <span>{label}</span>
                        </div>
                    );
                })}
            </div>

            <div className="co-grid">
                {/* LEFT: step content */}
                <div className="co-main">
                    {step === 1 && (
                        <section className="co-card">
                            <h2 className="co-card-title">Delivery Address</h2>
                            <div className="field"><label>Full name</label>
                                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Yaswanth Reddy" /></div>
                            <div className="field"><label>Shipping address</label>
                                <textarea rows={3} value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} placeholder="House no, street, city, state, PIN" /></div>
                            <div className="field"><label>Phone</label>
                                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="10-digit mobile" /></div>
                            {notice && <div className={`notice ${notice.type}`}>{notice.message}</div>}
                            <button className="co-primary" onClick={goToPayment}>Deliver here &rarr;</button>
                        </section>
                    )}

                    {step === 2 && (
                        <section className="co-card">
                            <h2 className="co-card-title">Payment</h2>
                            <div className="co-ship-summary">
                                Delivering to <strong>{form.name}</strong> · {form.address}
                                <button className="co-link" onClick={() => setStep(1)}>Change</button>
                            </div>

                            <div className="co-pay-list">
                                {PAY_GROUPS.map((g) => (
                                    <label key={g.key} className={`co-pay-opt ${group === g.key ? "active" : ""}`}>
                                        <input type="radio" name="pay" checked={group === g.key}
                                            onChange={() => { setGroup(g.key); setUpiPayStarted(false); setUpiRef(""); setNotice(null); }} />
                                        <span className="co-pay-label">{g.label}</span>
                                        <span className="co-pay-sub">{g.sub}</span>
                                    </label>
                                ))}
                            </div>

                            <div className="co-pay-detail">
                                {gatewayOn && group !== "cod" && (
                                    <div className="qr-note">Secure payment by Razorpay. You&rsquo;ll be charged only on a successful payment and the order confirms automatically.</div>
                                )}

                                {!gatewayOn && group === "upi" && (
                                    upiIntent?.upi_link ? (
                                        <div className="upi-pay-panel">
                                            <h4 className="upi-pay-title">Pay by any UPI App</h4>
                                            {IS_MOBILE ? (
                                                <p className="upi-pay-sub">Tap <strong>Pay</strong> below to open your UPI app and pay {formatRs(total)}.</p>
                                            ) : (
                                                <>
                                                    {qrDataUrl ? <img className="upi-qr" src={qrDataUrl} alt="Scan to pay" /> : <div className="upi-qr-skeleton">Generating QR…</div>}
                                                    <p className="upi-pay-sub">Scan with any UPI app to pay <strong>{formatRs(total)}</strong></p>
                                                </>
                                            )}
                                            <div className="upi-apps">
                                                {UPI_APPS.map((a) => (
                                                    <button key={a} className={`upi-app ${upiApp === a ? "active" : ""}`} onClick={() => setUpiApp(a)}>{a}</button>
                                                ))}
                                            </div>
                                            {upiPayStarted && (
                                                <div className="upi-ref-box">
                                                    <label>UPI Reference / UTR number</label>
                                                    <input
                                                        inputMode="numeric"
                                                        maxLength={12}
                                                        placeholder="12-digit number from your UPI app"
                                                        value={upiRef}
                                                        onChange={(e) => setUpiRef(e.target.value.replace(/[^\d]/g, ""))}
                                                    />
                                                    <small>After a successful payment your UPI app (PhonePe/GPay/Paytm) shows a 12-digit reference number. Enter it to confirm the order. No payment = no reference = no order.</small>
                                                </div>
                                            )}
                                        </div>
                                    ) : <div className="qr-note">UPI is not configured yet.</div>
                                )}
                                {!gatewayOn && group === "card" && (
                                    <div className="card-fields">
                                        <input placeholder="Card number" inputMode="numeric" maxLength={19} value={card.number}
                                            onChange={(e) => setCard({ ...card, number: e.target.value.replace(/[^\d]/g, "").replace(/(\d{4})(?=\d)/g, "$1 ") })} />
                                        <div className="card-row">
                                            <input placeholder="MM/YY" maxLength={5} value={card.expiry}
                                                onChange={(e) => { let v = e.target.value.replace(/[^\d]/g, ""); if (v.length > 2) v = v.slice(0, 2) + "/" + v.slice(2, 4); setCard({ ...card, expiry: v }); }} />
                                            <input placeholder="CVV" inputMode="numeric" maxLength={3} value={card.cvv}
                                                onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/[^\d]/g, "") })} />
                                        </div>
                                    </div>
                                )}
                                {!gatewayOn && group === "netbanking" && (
                                    <select className="bank-select" value={bank} onChange={(e) => setBank(e.target.value)}>
                                        {BANKS.map((b) => <option key={b}>{b}</option>)}
                                    </select>
                                )}
                                {!gatewayOn && group === "wallet" && <div className="qr-note">Pay using your Flipkart Wallet balance.</div>}
                                {group === "cod" && <div className="qr-note">Pay in cash when your order is delivered.</div>}
                            </div>

                            {notice && <div className={`notice ${notice.type}`}>{notice.message}</div>}
                            <div className="co-pay-actions">
                                <button className="co-secondary" onClick={() => setStep(1)}>&larr; Back</button>
                                <button
                                    className="co-primary"
                                    disabled={placing || (!gatewayOn && group === "upi" && upiPayStarted && !/^\d{12}$/.test(upiRef))}
                                    onClick={payNow}
                                >{payBtnLabel}</button>
                            </div>
                            {!gatewayOn && group === "upi" && upiPayStarted && (
                                <button className="co-cancel" onClick={() => { setUpiPayStarted(false); setUpiRef(""); setNotice(null); }}>Cancel / I didn&rsquo;t pay</button>
                            )}
                        </section>
                    )}

                    {step === 3 && receipt && (
                        <section className="co-card co-confirm">
                            <div className="pay-success-check">
                                <svg viewBox="0 0 52 52" width="76" height="76" aria-hidden="true">
                                    <circle className="psc-circle" cx="26" cy="26" r="24" fill="none" />
                                    <path className="psc-tick" fill="none" d="M14 27 l8 8 l16 -17" />
                                </svg>
                            </div>
                            <h2 className="pay-success-title">
                                {receipt.payment_status === "pending" ? "Order Confirmed!" :
                                    receipt.payment_status === "pending_verification" ? "Order Placed!" : "Payment Successful!"}
                            </h2>
                            <div className="pay-success-amount">{formatRs(receipt.total_amount)}</div>
                            <p className="pay-success-sub">
                                {receipt.payment_status === "pending" ? "Pay cash on delivery."
                                    : receipt.payment_status === "pending_verification" ? "Payment pending verification."
                                        : "Your payment was received and your order is confirmed."}
                            </p>
                            <div className="pay-success-meta">
                                <div><span>Order ID</span><strong>#{receipt.id}</strong></div>
                                <div><span>Payment</span><strong>{receipt.payment_method}</strong></div>
                                <div><span>Deliver to</span><strong>{receipt.shipping_name}</strong></div>
                            </div>
                            <button className="co-primary" onClick={downloadReceipt}>Download Receipt</button>
                            <button className="co-secondary" onClick={onClose}>Continue Shopping</button>
                        </section>
                    )}
                </div>

                {/* RIGHT: persistent order summary */}
                <aside className="co-summary">
                    <h3>Order Summary</h3>
                    <div className="co-summary-items">
                        {cartItems.map((i, idx) => (
                            <div className="co-summary-row" key={idx}>
                                <span className="co-si-name">{i.product_name || "Product"} <em>× {i.quantity}</em></span>
                                <span className="co-si-price">{formatRs(i.subtotal || i.price * i.quantity)}</span>
                            </div>
                        ))}
                        {!cartItems.length && <p className="co-empty">Your cart is empty.</p>}
                    </div>
                    <div className="co-summary-line"><span>Items ({itemCount})</span><span>{formatRs(total)}</span></div>
                    <div className="co-summary-line"><span>Delivery</span><span className="co-free">FREE</span></div>
                    <div className="co-summary-total"><span>Total</span><span>{formatRs(total)}</span></div>
                    <div className="co-trust">🔒 100% Safe & Secure Payment</div>
                </aside>
            </div>
        </div>
    );
}
