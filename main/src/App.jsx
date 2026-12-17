import { useEffect, useMemo, useState } from "react";
import { useStore } from "./store.jsx";
import { allProducts } from "./lib/data.js";
import Header from "./components/Header.jsx";
import { CategoryStrip, CategoryShowcase } from "./components/CategoryBar.jsx";
import ProductGrid from "./components/ProductGrid.jsx";
import CartDrawer from "./components/CartDrawer.jsx";
import AuthModal from "./components/AuthModal.jsx";
import CheckoutModal from "./components/CheckoutModal.jsx";
import OrdersModal from "./components/OrdersModal.jsx";
import Toast from "./components/Toast.jsx";

export default function App() {
    const { user, requireLogin, showToast } = useStore();
    const [authOpen, setAuthOpen] = useState(false);
    const [cartOpen, setCartOpen] = useState(false);
    const [checkoutOpen, setCheckoutOpen] = useState(false);
    const [ordersOpen, setOrdersOpen] = useState(false);
    const [search, setSearch] = useState("");

    const openAuth = () => setAuthOpen(true);

    // A category micro-frontend sends the user here with ?cart=1 after an
    // "Add to Cart" so they land straight in the cart to review + checkout.
    // If logged in, open the cart; otherwise open login first.
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if (params.get("cart") === "1") {
            if (user) setCartOpen(true); else setAuthOpen(true);
            window.history.replaceState({}, "", window.location.pathname);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const featured = useMemo(
        () => allProducts.filter((p) => ["e1", "e2", "e3", "m1", "m2", "f3", "a1", "b1", "b2", "c1"].includes(p.id)),
        []
    );
    const popular = useMemo(
        () => allProducts.filter((p) => ["f4", "f5", "m3", "m4", "b3", "a2", "e4", "e5", "f2", "au1"].includes(p.id)),
        []
    );

    const results = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return null;
        return allProducts.filter((p) => p.name.toLowerCase().includes(q) || p.cat.includes(q));
    }, [search]);

    function openCart() {
        if (!requireLogin("Please login to view your cart", openAuth)) return;
        setCartOpen(true);
    }
    function openOrders() {
        if (!requireLogin("Please login to check your orders", openAuth)) return;
        setOrdersOpen(true);
    }
    function goCheckout() {
        setCartOpen(false);
        setCheckoutOpen(true);
    }

    return (
        <>
            <Header
                onOpenAuth={openAuth}
                onOpenCart={openCart}
                onOpenOrders={openOrders}
                onSearch={(q) => { setSearch(q); if (q) showToast(`Showing results for "${q}"`, "success"); }}
            />
            <CategoryStrip onOpenAuth={openAuth} />

            <div className="hero-banner">
                <div className="hero-inner">
                    <h1>Big Savings Days</h1>
                    <p>Deals across mobiles, fashion, electronics and more.</p>
                </div>
            </div>

            {results ? (
                <ProductGrid title={`Search results (${results.length})`} products={results} onOpenAuth={openAuth} />
            ) : (
                <>
                    <ProductGrid title="Featured Products" products={featured} onOpenAuth={openAuth} />
                    <CategoryShowcase onOpenAuth={openAuth} />
                    <ProductGrid title="Popular Right Now" products={popular} onOpenAuth={openAuth} />
                </>
            )}

            <footer className="footer">
                <strong>Flipkart E-commerce</strong> — 50 Microservices Platform
                <span className="footer-sub">Secure payments · Fast delivery · 24/7 support</span>
            </footer>

            <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} onCheckout={goCheckout} />
            <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />
            <CheckoutModal open={checkoutOpen} onClose={() => setCheckoutOpen(false)} />
            <OrdersModal open={ordersOpen} onClose={() => setOrdersOpen(false)} />
            <Toast />
        </>
    );
}
