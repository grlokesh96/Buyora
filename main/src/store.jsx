import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { API, apiRequest } from "./lib/api.js";
import {
    USER_KEY, CART_KEY, SERVICE_API_QUEUE_KEY, LOGIN_EXPIRE_MINUTES,
    allProducts, imgUrl,
} from "./lib/data.js";

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

function readUser() {
    try {
        const u = JSON.parse(localStorage.getItem(USER_KEY) || "null");
        if (!u?.email) return null;
        if (u.t && Date.now() - u.t > LOGIN_EXPIRE_MINUTES * 60000) {
            localStorage.removeItem(USER_KEY);
            return null;
        }
        return u;
    } catch {
        return null;
    }
}

const cartKey = (email) => `${email || "guest"}:home`;
function readLocalCart(email) {
    try {
        const all = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
        return all[cartKey(email)] || [];
    } catch {
        return [];
    }
}
function writeLocalCart(email, items) {
    let all = {};
    try { all = JSON.parse(localStorage.getItem(CART_KEY) || "{}"); } catch { /* ignore */ }
    all[cartKey(email)] = items;
    localStorage.setItem(CART_KEY, JSON.stringify(all));
}

export function StoreProvider({ children }) {
    const [user, setUser] = useState(() => readUser());
    const [cartItems, setCartItems] = useState([]);
    const [history, setHistory] = useState(null);
    const [toast, setToast] = useState(null);

    const showToast = useCallback((message, type = "success") => {
        setToast({ message, type, id: Date.now() });
        setTimeout(() => setToast(null), 2600);
    }, []);

    const saveUser = useCallback((u) => {
        localStorage.setItem(USER_KEY, JSON.stringify({ ...u, t: Date.now() }));
        setUser(readUser());
    }, []);

    const clearUser = useCallback(() => {
        localStorage.removeItem(USER_KEY);
        setUser(null);
        setHistory(null);
    }, []);

    const refreshCart = useCallback(async (u = user) => {
        if (!u?.email) {
            setCartItems([]);
            return;
        }
        try {
            const r = await fetch(`${API}/cart?email=${encodeURIComponent(u.email)}`);
            const d = await r.json().catch(() => ({}));
            setCartItems(d.items || readLocalCart(u.email) || []);
        } catch {
            setCartItems(readLocalCart(u.email) || []);
        }
    }, [user]);

    // Sync any queued anonymous service actions once logged in.
    const processQueue = useCallback(async (u = user) => {
        if (!u?.email) return;
        let requests = [];
        try {
            const parsed = JSON.parse(localStorage.getItem(SERVICE_API_QUEUE_KEY) || "[]");
            requests = Array.isArray(parsed) ? parsed : [];
        } catch { requests = []; }
        if (!requests.length) return;
        const remaining = [];
        let synced = 0;
        for (const req of requests) {
            const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
            if (body.email && body.email !== u.email) { remaining.push(req); continue; }
            try {
                await apiRequest(req.path, { method: req.method || "POST", body: JSON.stringify({ ...body, email: body.email || u.email }) });
                synced += 1;
            } catch { remaining.push(req); }
        }
        localStorage.setItem(SERVICE_API_QUEUE_KEY, JSON.stringify(remaining));
        if (synced) showToast(`${synced} service action(s) synced`, "success");
    }, [user, showToast]);

    useEffect(() => {
        refreshCart();
        processQueue();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const requireLogin = useCallback((msg, openAuth) => {
        if (user?.email) return true;
        showToast(msg || "Please login first", "error");
        if (openAuth) openAuth();
        return false;
    }, [user, showToast]);

    const quickAdd = useCallback(async (productId) => {
        const p = allProducts.find((x) => x.id === productId);
        if (!p || !user?.email) return;
        try {
            await fetch(`${API}/cart/items`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    email: user.email, product_id: p.id, product_name: p.name,
                    product_image: imgUrl(p), product_description: `${p.cat} - ${p.off}% off`,
                    price: p.price, quantity: 1,
                }),
            });
            await refreshCart();
        } catch {
            const items = readLocalCart(user.email);
            const idx = items.findIndex((x) => x.product_id === productId);
            if (idx >= 0) {
                items[idx].quantity += 1;
                items[idx].subtotal = Number(items[idx].price || 0) * Number(items[idx].quantity || 0);
            } else {
                items.push({ product_id: p.id, product_name: p.name, product_image: imgUrl(p), price: p.price, quantity: 1, subtotal: p.price });
            }
            writeLocalCart(user.email, items);
            setCartItems(items);
        }
        showToast(`${p.name} added to cart`, "success");
    }, [user, refreshCart, showToast]);

    const changeQty = useCallback(async (productId, delta) => {
        const item = cartItems.find((x) => x.product_id === productId);
        if (!item || !user?.email) return;
        const newQty = Number(item.quantity || 1) + delta;
        if (newQty <= 0) return removeItem(productId);
        try {
            await fetch(`${API}/cart/items`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: user.email, product_id: productId, quantity: newQty }) });
            await refreshCart();
        } catch {
            const items = readLocalCart(user.email).map((x) =>
                x.product_id === productId ? { ...x, quantity: newQty, subtotal: Number(x.price) * newQty } : x
            );
            writeLocalCart(user.email, items);
            setCartItems(items);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [cartItems, user, refreshCart]);

    const removeItem = useCallback(async (productId) => {
        if (!user?.email) return;
        try {
            await fetch(`${API}/cart/items`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: user.email, product_id: productId }) });
            await refreshCart();
        } catch {
            const items = readLocalCart(user.email).filter((x) => x.product_id !== productId);
            writeLocalCart(user.email, items);
            setCartItems(items);
        }
    }, [user, refreshCart]);

    const loadHistory = useCallback(async () => {
        if (!user?.email) return;
        try {
            const r = await fetch(`${API}/history?email=${encodeURIComponent(user.email)}`);
            setHistory(await r.json().catch(() => ({})));
        } catch {
            setHistory({ orders: [], payments: [], recharges: [], service_activity: [] });
        }
    }, [user]);

    const value = useMemo(() => ({
        user, cartItems, history, toast,
        showToast, saveUser, clearUser, refreshCart, processQueue, requireLogin,
        quickAdd, changeQty, removeItem, loadHistory, setHistory,
    }), [user, cartItems, history, toast, showToast, saveUser, clearUser,
        refreshCart, processQueue, requireLogin, quickAdd, changeQty, removeItem, loadHistory]);

    return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
