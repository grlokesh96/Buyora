import { useStore } from "../store.jsx";
import { imgUrl, photoUrl, formatRs } from "../lib/data.js";

function ProductCard({ p, onOpenAuth }) {
    const { user, requireLogin, quickAdd } = useStore();
    const add = () => {
        if (!requireLogin("Please login to add items", onOpenAuth)) return;
        quickAdd(p.id);
    };
    // Real royalty-free photo; if it fails to load, fall back to the generated
    // SVG tile so a card is never empty.
    const onImgError = (e) => {
        if (e.currentTarget.dataset.fallback) return;
        e.currentTarget.dataset.fallback = "1";
        e.currentTarget.src = imgUrl(p);
    };
    // marketplace-style listing fields derived from price + off%.
    const off = Number(p.off || 0);
    const original = off > 0 ? Math.round(p.price / (1 - off / 100)) : p.price;
    // Stable pseudo-rating from the id so it doesn't flicker between renders.
    const seed = (p.id || p.name || "x").split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    const rating = (3.8 + (seed % 12) / 10).toFixed(1); // 3.8 - 4.9
    const reviews = 120 + (seed * 37) % 9800;

    return (
        <div className="product-card">
            <div className="product-thumb">
                <img src={photoUrl(p)} alt={p.name} loading="lazy" onError={onImgError} />
            </div>
            <h3>{p.name}</h3>
            <div className="product-rating-row">
                <span className="rating-pill">{rating} ★</span>
                <span className="rating-count">({reviews.toLocaleString("en-IN")})</span>
                <span className="assured-badge">Assured</span>
            </div>
            <div className="product-price-row">
                <span className="product-price">{formatRs(p.price)}</span>
                {off > 0 && <span className="product-original">{formatRs(original)}</span>}
                {off > 0 && <span className="product-off">{off}% off</span>}
            </div>
            <button className="add-btn" onClick={add}>Add to Cart</button>
        </div>
    );
}

export default function ProductGrid({ title, products, onOpenAuth }) {
    return (
        <section className="section">
            <div className="section-header"><h2>{title}</h2></div>
            <div className="section-body">
                <div className="products-grid">
                    {products.map((p) => (
                        <ProductCard key={p.id} p={p} onOpenAuth={onOpenAuth} />
                    ))}
                </div>
            </div>
        </section>
    );
}
