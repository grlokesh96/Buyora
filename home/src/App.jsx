import { useMemo } from "react";
import { SERVICE } from "./service.js";
import Header from "./components/Header.jsx";
import Hero from "./components/Hero.jsx";
import ProductCard from "./components/ProductCard.jsx";

const CATALOG = [
    "Value Pack", "Premium Choice", "Daily Essential", "Best Seller",
    "Combo Offer", "Starter Kit", "Family Pack", "Pro Series",
    "Eco Range", "Deluxe Edition", "Smart Pick", "Trending Now",
];

export default function App() {
    const products = useMemo(
        () =>
            CATALOG.map((short, i) => ({
                id: `${SERVICE.slug}-${i}`,
                short,
                name: `${SERVICE.title} ${short}`,
                price: 1, // Rs.1 for the real-money end-to-end test
                off: 10 + (i % 6) * 8,
            })),
        []
    );

    return (
        <>
            <Header title={SERVICE.title} />
            <Hero title={SERVICE.title} icon={SERVICE.icon} />
            <main className="grid">
                {products.map((p) => (
                    <ProductCard key={p.id} product={p} icon={SERVICE.icon} />
                ))}
            </main>
            <footer className="footer">
                <strong>Flipkart</strong> &mdash; {SERVICE.title} service
            </footer>
        </>
    );
}
