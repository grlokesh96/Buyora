import { useMemo, useState } from "react";
import { CATEGORIES, PRODUCTS, tile } from "./data.js";

function apiBase() {
    const h = window.location.hostname;
    if (h === "localhost" || h === "127.0.0.1" || h.endsWith(".localhost")) return "/api";
    const root = h.split(".").slice(-2).join(".");
    return `https://api.${root}/api`;
}

export default function App() {
    const [category, setCategory] = useState("All");
    const [cart, setCart] = useState({});
    const [toast, setToast] = useState(null);

    const show = (message, type = "success") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 2400);
    };

    const products = useMemo(
        () => (category === "All" ? PRODUCTS : PRODUCTS.filter((p) => p.cat === category)),
        [category]
    );

    const cartCount = Object.values(cart).reduce((s, n) => s + n, 0);
    const cartTotal = Object.entries(cart).reduce((s, [id, qty]) => {
        const p = PRODUCTS.find((x) => x.id === id);
        return s + (p ? p.price * qty : 0);
    }, 0);

    async function add(p) {
        setCart((c) => ({ ...c, [p.id]: (c[p.id] || 0) + 1 }));
        const email = localStorage.getItem("flipkartEcommerceUserEmail");
        if (email) {
            try {
                await fetch(`${apiBase()}/cart/items`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ email, product_id: p.id, product_name: p.name, price: p.price, quantity: 1 }),
                });
            } catch { /* offline: local cart still updates */ }
        }
        show(`${p.name} added`);
    }

    return (
        <>
            <header className="topbar">
                <div className="topbar-inner">
                    <a href="/" className="brand">
                        <span className="brand-name">Flipkart <span className="brand-icon">F</span></span>
                        <small>Grocery · Daily Fresh</small>
                    </a>
                    <div className="cart-pill">🛒 {cartCount} · ${cartTotal.toFixed(2)}</div>
                    <a className="home-btn" href="/">Home</a>
                </div>
            </header>

            <div className="cat-strip">
                {CATEGORIES.map((c) => (
                    <button key={c} className={`cat ${category === c ? "active" : ""}`} onClick={() => setCategory(c)}>{c}</button>
                ))}
            </div>

            <main className="grid">
                {products.map((p) => (
                    <article className="card" key={p.id}>
                        <div className="thumb"><img src={tile(p.cat)} alt={p.name} loading="lazy" /></div>
                        <h3>{p.name}</h3>
                        <div className="row">
                            <span className="price">${p.price.toFixed(2)}</span>
                            <button className="add" onClick={() => add(p)}>
                                {cart[p.id] ? `In cart (${cart[p.id]})` : "Add"}
                            </button>
                        </div>
                    </article>
                ))}
            </main>

            <footer className="footer"><strong>Flipkart</strong> — Grocery service</footer>
            {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
        </>
    );
}
