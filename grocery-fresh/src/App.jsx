import { SERVICE } from "./service.js";
import { PRODUCTS } from "./catalog.js";
import Header from "./components/Header.jsx";
import Hero from "./components/Hero.jsx";
import ProductCard from "./components/ProductCard.jsx";

export default function App() {
  return (
    <>
      <Header title={SERVICE.title} />
      <Hero title={SERVICE.title} icon={SERVICE.icon} />
      <main className="grid">
        {PRODUCTS.map((p) => (
          <ProductCard key={p.id} product={p} icon={SERVICE.icon} />
        ))}
      </main>
      <footer className="footer">
        <strong>Flipkart</strong> &mdash; {SERVICE.title} service
      </footer>
    </>
  );
}
