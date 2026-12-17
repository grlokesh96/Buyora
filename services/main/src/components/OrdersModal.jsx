import { useEffect, useState } from "react";
import { useStore } from "../store.jsx";
import { formatRs, photoUrl } from "../lib/data.js";

const TABS = [
    { key: "orders", label: "Orders" },
    { key: "payments", label: "Payments" },
    { key: "recharges", label: "Recharges" },
    { key: "activity", label: "Activity" },
];

function statusClass(s) {
    if (s === "placed" || s === "processing") return "status-placed";
    if (s === "delivered" || s === "success" || s === "paid") return "status-delivered";
    if (s === "cancelled") return "status-cancelled";
    return "status-processing";
}

// marketplace-style order progress timeline. We derive the stage from the order
// status; "placed" maps to Confirmed. (No live courier feed, so Delivered is
// shown as the final target.)
const TRACK_STAGES = ["Confirmed", "Packed", "Shipped", "Delivered"];
function stageIndex(status) {
    switch ((status || "").toLowerCase()) {
        case "delivered": return 3;
        case "shipped": case "out for delivery": return 2;
        case "packed": return 1;
        case "cancelled": return -1;
        default: return 0; // placed / processing / confirmed
    }
}

function OrderTrack({ status }) {
    const active = stageIndex(status);
    if (active < 0) {
        return <div className="otrack-cancelled">Order cancelled</div>;
    }
    return (
        <div className="otrack">
            {TRACK_STAGES.map((label, i) => {
                const state = i < active ? "done" : i === active ? "current" : "todo";
                return (
                    <div key={label} className={`otrack-step ${state}`}>
                        <span className="otrack-dot">{i <= active ? "✓" : ""}</span>
                        <span className="otrack-label">{label}</span>
                    </div>
                );
            })}
        </div>
    );
}

export default function OrdersModal({ open, onClose }) {
    const { user, history, loadHistory } = useStore();
    const [tab, setTab] = useState("orders");

    useEffect(() => {
        if (open && !history) loadHistory();
    }, [open, history, loadHistory]);

    if (!open) return null;

    const orders = history?.orders || [];
    const payments = history?.payments || [];
    const recharges = history?.recharges || [];
    const activities = history?.service_activity || [];

    return (
        <div className="overlay open" onClick={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal-card orders-modal">
                <button className="modal-close" onClick={onClose}>×</button>
                <div className="modal-top">
                    <h2>My Account</h2>
                    <p>Showing history for {user?.email}</p>
                </div>
                <div className="modal-body">
                    <div className="history-tabs">
                        {TABS.map((t) => (
                            <button key={t.key} className={`history-tab ${tab === t.key ? "active" : ""}`} onClick={() => setTab(t.key)}>{t.label}</button>
                        ))}
                    </div>

                    {tab === "orders" && (
                        orders.length ? (
                            <div className="orders-list">
                                {orders.map((o) => (
                                    <div className="fk-order" key={o.id}>
                                        <div className="fk-order-head">
                                            <div>
                                                <span className="fk-order-id">Order&nbsp;#{o.id}</span>
                                                <span className="fk-order-date">Placed on {new Date(o.created_at || Date.now()).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</span>
                                            </div>
                                            <span className={`status-badge ${statusClass(o.status)}`}>{(o.status || "placed").toUpperCase()}</span>
                                        </div>

                                        {(o.items || []).map((item, i) => (
                                            <div className="fk-order-item" key={i}>
                                                <img
                                                    className="fk-order-thumb"
                                                    src={photoUrl({ id: item.product_id, name: item.product_name })}
                                                    alt={item.product_name || "Product"}
                                                    loading="lazy"
                                                />
                                                <div className="fk-order-item-info">
                                                    <h5>{item.product_name || "Product"}</h5>
                                                    <p>Qty: {item.quantity}</p>
                                                </div>
                                                <div className="fk-order-item-price">{formatRs(item.subtotal || item.price * item.quantity)}</div>
                                            </div>
                                        ))}

                                        <OrderTrack status={o.status} />

                                        <div className="fk-order-foot">
                                            <span className="fk-order-pay">{o.payment_method || "Payment"}
                                                {o.payment_status === "pending" ? " · Pay on delivery"
                                                    : o.payment_status === "pending_verification" ? " · Pending verification"
                                                        : " · Paid"}</span>
                                            <span className="fk-order-total">Total {formatRs(o.total_amount)}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : <Empty icon="📦" title="No orders yet" text="Start shopping to see your orders here." />
                    )}

                    {tab === "payments" && (
                        payments.length ? (
                            <table className="hist-table">
                                <thead><tr><th>ID</th><th>Method</th><th>Amount</th><th>Status</th></tr></thead>
                                <tbody>
                                    {payments.map((p) => (
                                        <tr key={p.id}><td>#{p.id}</td><td>{p.payment_method || "Payment"}</td><td>{formatRs(p.amount)}</td><td><span className={`status-badge ${statusClass(p.status)}`}>{p.status || "paid"}</span></td></tr>
                                    ))}
                                </tbody>
                            </table>
                        ) : <Empty icon="💳" title="No payments yet" text="Your payment history will appear here." />
                    )}

                    {tab === "recharges" && (
                        recharges.length ? recharges.map((r) => (
                            <div className="order-card" key={r.id}>
                                <div className="order-card-header">
                                    <div><h4>{r.operator_name || "Operator"} Recharge</h4><div className="activity-meta">{r.mobile_number}</div></div>
                                    <span className={`status-badge ${statusClass(r.status)}`}>{r.status || "success"}</span>
                                </div>
                                <div className="order-footer"><div className="order-total">{formatRs(r.amount)}</div></div>
                            </div>
                        )) : <Empty icon="📡" title="No recharges yet" text="Your recharge history will appear here." />
                    )}

                    {tab === "activity" && (
                        activities.length ? activities.map((a, i) => (
                            <div className="activity-row" key={i}>
                                <div className="activity-icon">🛍️</div>
                                <div style={{ flex: 1 }}>
                                    <div className="activity-title">{a.service_name || "Service"}</div>
                                    <div className="activity-meta">{a.activity_type || "open"} · {a.note || a.service_path || ""}</div>
                                </div>
                                <div className="activity-meta">{new Date(a.created_at || Date.now()).toLocaleDateString("en-IN")}</div>
                            </div>
                        )) : <Empty icon="📊" title="No activity yet" text="Open services from this page to see activity here." />
                    )}
                </div>
            </div>
        </div>
    );
}

function Empty({ icon, title, text }) {
    return (
        <div className="empty-state">
            <div className="big-icon">{icon}</div>
            <h3>{title}</h3>
            <p>{text}</p>
        </div>
    );
}
