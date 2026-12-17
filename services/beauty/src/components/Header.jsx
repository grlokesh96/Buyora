import { useState } from "react";

// Categories shown in the strip (same set + order as the main storefront).
// Each links to its micro-frontend path under app.<domain>.
const CATEGORIES = [
    { name: "Home", path: "/", icon: "\u{1F3E0}" },
    { name: "Fashion", path: "/fashion", icon: "\u{1F457}" },
    { name: "Mobiles", path: "/mobiles", icon: "\u{1F4F1}" },
    { name: "Beauty", path: "/beauty", icon: "\u{1F484}" },
    { name: "Electronics", path: "/electronics", icon: "\u{1F50C}" },
    { name: "Home", path: "/home", icon: "\u{1F3E1}" },
    { name: "Appliances", path: "/appliances", icon: "\u{1F373}" },
    { name: "Toys", path: "/toys", icon: "\u{1F9F8}" },
    { name: "Food & Health", path: "/food", icon: "\u{1F957}" },
    { name: "Auto", path: "/auto", icon: "\u{1F697}" },
    { name: "2 Wheelers", path: "/two-wheelers", icon: "\u{1F6F5}" },
    { name: "Sports", path: "/sports", icon: "\u26BD" },
    { name: "Books", path: "/books", icon: "\u{1F4DA}" },
    { name: "Furniture", path: "/furniture", icon: "\u{1FA91}" },
    { name: "Computers", path: "/computers", icon: "\u{1F4BB}" },
    { name: "Earphones", path: "/earphones", icon: "\u{1F3A7}" },
];

function appUrl(path) {
    if (typeof window === "undefined") return path;
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost")) return path;
    const root = host.split(".").slice(-2).join(".");
    return root ? `https://app.${root}${path}` : path;
}

export default function Header({ title, activePath }) {
    const [query, setQuery] = useState("");
    // Which category is active = the current service's path (e.g. /fashion).
    const current = activePath || (typeof window !== "undefined" ? window.location.pathname.replace(/\/+$/, "") || "/" : "/");

    return (
        <>
            <header className="topbar">
                <div className="topbar-inner">
                    <a href={appUrl("/")} className="brand" aria-label="Flipkart home">
                        <svg className="brand-logo" width="75" height="36" viewBox="0 0 75 36" role="img" aria-label="Flipkart">
                            <rect x="0" y="2" width="30" height="32" rx="4" fill="#ffe11b" />
                            <path d="M9 9 h12 v2 a6 6 0 0 1-12 0 z" fill="none" stroke="#2874f0" strokeWidth="1.6" />
                            <text x="15" y="27" textAnchor="middle" fontSize="18" fontWeight="700"
                                fontStyle="italic" fill="#2874f0" fontFamily="Roboto, Arial, sans-serif">f</text>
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
                            placeholder={`Search ${title} products`}
                            aria-label="Search"
                        />
                        <button className="search-btn" aria-label="Search">&#128269;</button>
                    </div>

                    <div className="topbar-actions">
                        <a className="topbar-btn" href={appUrl("/")}>
                            <span className="icon">🛒</span><span>Cart</span>
                        </a>
                        <a className="topbar-btn" href={appUrl("/")}>
                            <span className="icon">👤</span><span>Account</span>
                        </a>
                    </div>
                </div>
            </header>

            <nav className="cats-bar">
                <div className="cats-inner">
                    {CATEGORIES.map((c, i) => (
                        <a
                            key={`${c.path}-${i}`}
                            className={`cat-item ${current === c.path ? "active" : ""}`}
                            href={appUrl(c.path)}
                        >
                            <span className="cat-emoji">{c.icon}</span>
                            <span>{c.name}</span>
                        </a>
                    ))}
                </div>
            </nav>
        </>
    );
}
