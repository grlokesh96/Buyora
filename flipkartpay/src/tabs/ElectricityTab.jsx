import { useEffect, useState } from "react";
import { apiGet, apiPost, currentUser } from "../api.js";
import PaymentMethods from "../PaymentMethods.jsx";

export default function ElectricityTab({ toast }) {
    const [boards, setBoards] = useState([]);
    const [board, setBoard] = useState("");
    const [consumer, setConsumer] = useState("");
    const [bill, setBill] = useState(null);
    const [pay, setPay] = useState(false);
    const [busy, setBusy] = useState(false);
    const [done, setDone] = useState(null);

    useEffect(() => {
        apiGet("/bills/electricity/boards").then((d) => setBoards(d.boards || [])).catch(() => { });
    }, []);

    async function fetchBill() {
        if (!board) return toast("Select an electricity board", "error");
        if (!consumer.trim()) return toast("Enter consumer number", "error");
        try {
            const d = await apiPost("/bills/electricity/fetch", { board, consumer_no: consumer });
            setBill(d);
        } catch {
            toast("Could not fetch bill right now", "error");
        }
    }

    function proceed() {
        if (!currentUser()?.email) return toast("Please login on the home page first", "error");
        setPay(true);
    }

    async function onConfirm({ method }) {
        setBusy(true);
        const res = await apiPost("/bills/electricity/pay", {
            email: currentUser().email, board, consumer_no: consumer, amount: bill.amount, payment_method: method,
        }, { queueOnFail: true });
        setBusy(false);
        setDone({ board, consumer, amount: bill.amount, ref: res.transaction_reference });
        toast("Bill paid successfully", "success");
    }

    if (done) return (
        <div className="ticket">
            <div className="ok">✅ Bill Paid</div>
            <p>{done.board} · {done.consumer}</p>
            <p className="big">₹{done.amount}</p>
            {done.ref && <p className="ref">Ref: {done.ref}</p>}
            <button className="link" onClick={() => { setDone(null); setPay(false); setBill(null); }}>Pay another bill</button>
        </div>
    );

    if (pay) return <PaymentMethods amount={bill.amount} busy={busy} onConfirm={onConfirm} />;

    return (
        <div className="tab">
            <h2>Electricity Bill</h2>
            <select className="fld" value={board} onChange={(e) => { setBoard(e.target.value); setBill(null); }}>
                <option value="">Select your electricity board</option>
                {boards.map((b) => <option key={b.code} value={b.code}>{b.name} — {b.state}</option>)}
            </select>
            <input className="fld" placeholder="Consumer number" value={consumer}
                onChange={(e) => { setConsumer(e.target.value); setBill(null); }} />
            {!bill ? (
                <button className="primary" onClick={fetchBill}>Fetch Bill</button>
            ) : (
                <div className="bill-box">
                    <div className="bill-row"><span>Amount Due</span><strong>₹{bill.amount}</strong></div>
                    <div className="bill-row"><span>Due Date</span><strong>{bill.due_date}</strong></div>
                    <button className="primary" onClick={proceed}>Pay ₹{bill.amount}</button>
                </div>
            )}
        </div>
    );
}
