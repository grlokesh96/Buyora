import { useStore } from "../store.jsx";
import { categories } from "../lib/data.js";
import { API } from "../lib/api.js";


function useServiceNav() {
    const { user, requireLogin } = useStore();
    return (e, c, onOpenAuth) => {
        if (c.path === "/") return; // Home is this app; let the link proceed.
        if (!requireLogin("Please login to open services", onOpenAuth)) {
            e.preventDefault();
            return;
        }
        // Persist email so the category micro-frontend can read it for cart calls.
        try {
            if (user?.email) localStorage.setItem("flipkartEcommerceUserEmail", user.email);
        } catch (_) { }
        // Fire-and-forget activity log; navigation proceeds via the href.
        fetch(`${API}/service-activity`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                email: user.email, service_name: c.name, service_path: c.path,
                activity_type: "open", note: "Opened from home page",
            }),
            keepalive: true,
        }).catch(() => { });
    };
}

export function CategoryStrip({ onOpenAuth }) {
    const nav = useServiceNav();
    return (
        <nav className="cats-bar">
            <div className="cats-inner">
                {categories.map((c, i) => (
                    <a
                        key={`${c.path}-${i}`}
                        className={`cat-item ${i === 0 ? "active" : ""}`}
                        href={c.path}
                        onClick={(e) => nav(e, c, onOpenAuth)}
                    >
                        <span className="cat-emoji">{c.icon}</span>
                        <span>{c.name}</span>
                    </a>
                ))}
            </div>
        </nav>
    );
}

export function CategoryShowcase({ onOpenAuth }) {
    const nav = useServiceNav();
    return (
        <section className="section">
            <div className="section-header"><h2>Shop by Category</h2></div>
            <div className="cat-showcase-grid">
                {categories.filter((c) => c.path !== "/").map((c, i) => (
                    <a key={`${c.path}-${i}`} className="cat-tile" href={c.path} onClick={(e) => nav(e, c, onOpenAuth)}>
                        <div className="cat-tile-icon" style={{ background: c.color }}>{c.icon}</div>
                        <h3>{c.name}</h3>
                        <p>{c.deal}</p>
                    </a>
                ))}
            </div>
        </section>
    );
}
