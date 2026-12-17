import { useState } from "react";
import { useStore } from "../store.jsx";
import { formatRs } from "../lib/data.js";

export default function Header({ onOpenAuth, onOpenCart, onOpenOrders, onSearch }) {
    const { user, cartItems, clearUser, refreshCart, showToast } = useStore();
    const [query, setQuery] = useState("");
    const [menuOpen, setMenuOpen] = useState(false);

    const count = cartItems.reduce((s, i) => s + Number(i.quantity || 0), 0);
    const total = cartItems.reduce(
        (s, i) => s + Number(i.subtotal || Number(i.price || 0) * Number(i.quantity || 0)),
        0
    );

    function logout() {
        clearUser();
        refreshCart(null);
        setMenuOpen(false);
        showToast("Logged out successfully", "success");
    }

    const initials = (user?.username || user?.email || "U")[0].toUpperCase();

    return (
        <header className="topbar">
            <div className="topbar-inner">
                <a href="/" className="brand" aria-label="Flipkart home">
                    <svg className="brand-logo" width="75" height="36" viewBox="0 0 75 36" role="img" aria-label="Flipkart">
                        {/* Yellow shopping-bag mark with an 'f' (original SVG, not a copied asset) */}
                        <rect x="0" y="2" width="30" height="32" rx="4" fill="#ffe11b" />
                        <path d="M9 9 h12 v2 a6 6 0 0 1-12 0 z" fill="none" stroke="#2874f0" strokeWidth="1.6" />
                        <text x="15" y="27" textAnchor="middle" fontSize="18" fontWeight="700"
                            fontStyle="italic" fill="#2874f0" fontFamily="Roboto, Arial, sans-serif">f</text>
                        {/* Wordmark */}
                        <text x="34" y="18" fontSize="15" fontWeight="700" fontStyle="italic"
                            fill="#ffffff" fontFamily="Roboto, Arial, sans-serif">Flipkart</text>
                        <text x="34" y="30" fontSize="8" fontStyle="italic"
                            fill="#f0f3f7" fontFamily="Roboto, Arial, sans-serif">Explore
                            <tspan fill="#ffe11b" fontWeight="700"> Plus</tspan>
                            <tspan fill="#ffe11b"> &#9733;</tspan>
                        </text>
                    </svg>
                </a>

                <div className="search-wrap">
                    <input
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        onKeyDown={(e) => e.key === "Enter" && onSearch(query)}
                        placeholder="Search for products, brands and more"
                        aria-label="Search"
                    />
                    <button className="search-btn" onClick={() => onSearch(query)}>&#128269;</button>
                </div>

                <div className="topbar-actions">
                    <button className="topbar-btn" onClick={onOpenCart}>
                        <span className="icon">🛒</span>
                        <span>Cart</span>
                        {count > 0 && <span className="cart-badge">{count}</span>}
                        <span className="cart-total">{formatRs(total)}</span>
                    </button>

                    {user ? (
                        <div className="user-chip" onClick={() => setMenuOpen((v) => !v)}>
                            <div className="avatar">{initials}</div>
                            <span className="user-name">{user.username || "User"}</span>
                            {menuOpen && (
                                <div className="user-menu" onClick={(e) => e.stopPropagation()}>
                                    <div className="user-menu-header">
                                        <h3>{user.full_name || user.username || "User"}</h3>
                                        <p>{user.email}</p>
                                    </div>
                                    <div className="menu-item" onClick={() => { setMenuOpen(false); onOpenOrders(); }}>My Orders</div>
                                    <div className="menu-item" onClick={() => { setMenuOpen(false); onOpenOrders(); }}>Order History</div>
                                    <div className="menu-item danger" onClick={logout}>Logout</div>
                                </div>
                            )}
                        </div>
                    ) : (
                        <button className="topbar-btn" onClick={onOpenAuth}>
                            <span className="icon">👤</span><span>Login</span>
                        </button>
                    )}
                </div>
            </div>
        </header>
    );
}
