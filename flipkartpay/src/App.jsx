import { useState } from "react";
import MobileTab from "./tabs/MobileTab.jsx";
import DthTab from "./tabs/DthTab.jsx";
import ElectricityTab from "./tabs/ElectricityTab.jsx";
import FlightsTab from "./tabs/FlightsTab.jsx";
import TrainsTab from "./tabs/TrainsTab.jsx";
import BusTab from "./tabs/BusTab.jsx";
import MetroTab from "./tabs/MetroTab.jsx";
import MoviesTab from "./tabs/MoviesTab.jsx";
import HotelsTab from "./tabs/HotelsTab.jsx";
import EventsTab from "./tabs/EventsTab.jsx";
import InsuranceTab from "./tabs/InsuranceTab.jsx";
import SupportTab from "./tabs/SupportTab.jsx";

const TABS = [
    { key: "mobile", label: "Mobile", icon: "📱", C: MobileTab },
    { key: "dth", label: "DTH", icon: "📡", C: DthTab },
    { key: "electricity", label: "Electricity", icon: "💡", C: ElectricityTab },
    { key: "flights", label: "Flights", icon: "✈️", C: FlightsTab },
    { key: "trains", label: "Trains", icon: "🚆", C: TrainsTab },
    { key: "bus", label: "Bus", icon: "🚌", C: BusTab },
    { key: "metro", label: "Metro", icon: "🚇", C: MetroTab },
    { key: "movies", label: "Movies", icon: "🎬", C: MoviesTab },
    { key: "hotels", label: "Hotels", icon: "🏨", C: HotelsTab },
    { key: "events", label: "Events", icon: "🎟️", C: EventsTab },
    { key: "insurance", label: "Insurance", icon: "🛡️", C: InsuranceTab },
    { key: "support", label: "Support", icon: "💬", C: SupportTab },
];

export default function App() {
    const [active, setActive] = useState("mobile");
    const [toast, setToast] = useState(null);

    const showToast = (message, type = "success") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 2800);
    };

    const Active = TABS.find((t) => t.key === active).C;

    return (
        <>
            <header className="topbar">
                <div className="topbar-inner">
                    <a href="/" className="brand">
                        <span className="brand-name">Flipkart <span className="brand-icon">F</span></span>
                        <small>Pay · Recharge · Book</small>
                    </a>
                    <a className="home-btn" href="/">Home</a>
                </div>
            </header>

            <nav className="hub-tabs">
                {TABS.map((t) => (
                    <button key={t.key} className={`hub-tab ${active === t.key ? "on" : ""}`} onClick={() => setActive(t.key)}>
                        <span className="hub-icon">{t.icon}</span>{t.label}
                    </button>
                ))}
            </nav>

            <main className="hub-body">
                <Active toast={showToast} />
            </main>

            {toast && <div className={`toast ${toast.type}`}>{toast.message}</div>}
        </>
    );
}
