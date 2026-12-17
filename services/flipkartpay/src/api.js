// Runtime backend base + current user (shared across all tabs).
const SERVICE_API_QUEUE_KEY = "flipkartEcommerceApiQueue";
const USER_KEY = "flipkartEcommerceUser";

export function apiBase() {
    const h = window.location.hostname;
    if (h === "localhost" || h === "127.0.0.1" || h.endsWith(".localhost") || /^\d+\.\d+\.\d+\.\d+$/.test(h)) return "/api";
    const root = h.split(".").length > 2 ? h.split(".").slice(-2).join(".") : h;
    return `${window.location.protocol}//api.${root}/api`;
}

export function currentUser() {
    try {
        return JSON.parse(localStorage.getItem(USER_KEY) || "null");
    } catch {
        return null;
    }
}

function queue(path, body, method) {
    let q = [];
    try { q = JSON.parse(localStorage.getItem(SERVICE_API_QUEUE_KEY) || "[]"); } catch { q = []; }
    q.push({ id: `${Date.now()}-${Math.random().toString(16).slice(2)}`, path, method, body, source: "flipkartpay" });
    localStorage.setItem(SERVICE_API_QUEUE_KEY, JSON.stringify(q));
}

// GET helper.
export async function apiGet(path) {
    const res = await fetch(`${apiBase()}${path}`);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
}

// POST helper with offline queue fallback for write actions.
export async function apiPost(path, body, { queueOnFail = false } = {}) {
    try {
        const res = await fetch(`${apiBase()}${path}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Request failed");
        return data;
    } catch (e) {
        if (queueOnFail) {
            queue(path, body, "POST");
            return { queued: true, message: "Saved. Will sync when the backend is reachable." };
        }
        throw e;
    }
}
