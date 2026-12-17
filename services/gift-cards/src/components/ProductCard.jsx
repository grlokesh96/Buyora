import { useState } from "react";
import { productImage, fallbackImage } from "../image.js";
import { addToCart, goToCart } from "../api.js";

const rupees = (v) => "Rs. " + Number(v).toLocaleString("en-IN");

export default function ProductCard({ product, icon }) {
    const [status, setStatus] = useState("");

    // marketplace-style listing fields derived from price + off%.
    const off = Number(product.off || 0);
    const original = off > 0 ? Math.round(product.price / (1 - off / 100)) : product.price;
    const seed = String(product.id || product.name || "x")
        .split("")
        .reduce((a, c) => a + c.charCodeAt(0), 0);
    const rating = (3.8 + (seed % 12) / 10).toFixed(1);
    const reviews = 120 + (seed * 37) % 9800;

    function onImgError(e) {
        if (e.currentTarget.dataset.fb) return;
        e.currentTarget.dataset.fb = "1";
        e.currentTarget.src = fallbackImage(product.short, icon);
    }

    async function handleAdd() {
        setStatus("adding");
        try {
            const ok = await addToCart(product);
            setStatus(ok ? "added" : "error");
            // On error, auto-clear so the button is usable again. On success,
            // keep the "Go to Cart" action visible (don't auto-reset).
            if (!ok) setTimeout(() => setStatus(""), 1800);
        } catch {
            setStatus("error");
            setTimeout(() => setStatus(""), 1800);
        }
    }

    return (
        <article className="card">
            <div className="thumb">
                <img
                    src={productImage(product.short, icon)}
                    alt={product.name}
                    loading="lazy"
                    onError={onImgError}
                />
            </div>
            <h3>{product.name}</h3>
            <div className="rating-row">
                <span className="rating-pill">{rating} &#9733;</span>
                <span className="rating-count">({reviews.toLocaleString("en-IN")})</span>
                <span className="assured-badge">Assured</span>
            </div>
            <div className="price-row">
                <span className="price">{rupees(product.price)}</span>
                {off > 0 && <span className="original">{rupees(original)}</span>}
                {off > 0 && <span className="off">{off}% off</span>}
            </div>
            {status === "added" ? (
                <button className="add go-cart" onClick={goToCart}>Go to Cart &rarr;</button>
            ) : (
                <button className="add" onClick={handleAdd} disabled={status === "adding"}>
                    {status === "error" ? "Try again" : status === "adding" ? "Adding..." : "Add to Cart"}
                </button>
            )}
        </article>
    );
}
