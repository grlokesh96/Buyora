// Resolves the backend API base URL at runtime.
// - localhost dev  -> "/api" (proxy or same origin)
// - deployed        -> "https://api.<root-domain>/api" (shared ALB)
export function apiBase() {
    const h = window.location.hostname;
    if (h === "localhost" || h === "127.0.0.1" || h.endsWith(".localhost")) return "/api";
    const root = h.split(".").slice(-2).join(".");
    return `https://api.${root}/api`;
}

// Read the logged-in user's email. The main app stores the full user object
// under "flipkartEcommerceUser" and also mirrors the email to
// "flipkartEcommerceUserEmail" before navigating to a category. Accept either.
export function currentEmail() {
    const direct = localStorage.getItem("flipkartEcommerceUserEmail");
    if (direct) return direct;
    try {
        const u = JSON.parse(localStorage.getItem("flipkartEcommerceUser") || "null");
        return u && u.email ? u.email : "";
    } catch {
        return "";
    }
}

// Navigate to the main storefront's cart/checkout (the shared cart + full-page
// checkout live in the main app; category apps just add to the shared cart).
export function goToCart() {
    const h = window.location.hostname;
    if (h === "localhost" || h === "127.0.0.1" || h.endsWith(".localhost")) { window.location.href = "/?cart=1"; return; }
    const root = h.split(".").slice(-2).join(".");
    window.location.href = `https://app.${root}/?cart=1`;
}

export async function addToCart(product) {
    const email = currentEmail();
    if (!email) {
        // Send the user to the main site to log in, then come back.
        const host = window.location.hostname;
        if (host === "localhost" || host === "127.0.0.1" || host.endsWith(".localhost")) {
            window.location.href = "/";
        } else {
            const root = host.split(".").slice(-2).join(".");
            window.location.href = `https://app.${root}/`;
        }
        return false;
    }
    const res = await fetch(`${apiBase()}/cart/items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email,
            product_id: product.id,
            product_name: product.name,
            price: product.price,
            quantity: 1,
        }),
    });
    return res.ok;
}
