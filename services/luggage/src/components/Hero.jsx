export default function Hero({ title, icon }) {
    return (
        <section className="hero">
            <div className="hero-card">
                <div className="emoji">{icon}</div>
                <div>
                    <h1>{title}</h1>
                    <p>Shop the best deals in {title} on Flipkart.</p>
                </div>
            </div>
        </section>
    );
}
