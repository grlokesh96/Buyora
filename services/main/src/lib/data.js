export const LOGIN_EXPIRE_MINUTES = 60;
export const USER_KEY = "flipkartEcommerceUser";
export const CART_KEY = "flipkartEcommerceHomeCart";
export const SERVICE_API_QUEUE_KEY = "flipkartEcommerceApiQueue";

export const categories = [
    { name: "Home", path: "/", cat: "all", icon: "🏠", deal: "Start here", color: "#eef3ff" },
    { name: "Fashion", path: "/fashion", cat: "fashion", icon: "👗", deal: "50-80% OFF", color: "#fdf2f8" },
    { name: "Mobiles", path: "/mobiles", cat: "mobiles", icon: "📱", deal: "Top Brands", color: "#eff6ff" },
    { name: "Beauty", path: "/beauty", cat: "beauty", icon: "💄", deal: "30% OFF", color: "#fff0f6" },
    { name: "Electronics", path: "/electronics", cat: "electronics", icon: "🔌", deal: "Latest Tech", color: "#e0f2fe" },
    { name: "Home", path: "/home", cat: "home", icon: "🏡", deal: "Decor & More", color: "#fdf4ff" },
    { name: "Appliances", path: "/appliances", cat: "appliances", icon: "🍳", deal: "Up to 60%", color: "#f0fdf4" },
    { name: "Toys", path: "/toys", cat: "toys", icon: "🧸", deal: "Fun & Learning", color: "#fff7ed" },
    { name: "Food & Health", path: "/food", cat: "food", icon: "🥗", deal: "Nutrition", color: "#f0fdf4" },
    { name: "Auto", path: "/auto", cat: "auto", icon: "🚗", deal: "Accessories", color: "#e0f2fe" },
    { name: "2 Wheelers", path: "/two-wheelers", cat: "two-wheelers", icon: "🛵", deal: "Helmets & EV", color: "#fef3c7" },
    { name: "Sports", path: "/sports", cat: "sports", icon: "⚽", deal: "Fitness Gear", color: "#ecfdf5" },
    { name: "Books", path: "/books", cat: "books", icon: "📚", deal: "Knowledge", color: "#f5f3ff" },
    { name: "Furniture", path: "/furniture", cat: "furniture", icon: "🪑", deal: "Home Setup", color: "#fffbeb" },
    { name: "Computers", path: "/computers", cat: "computers", icon: "💻", deal: "Work Gear", color: "#eef2ff" },
    { name: "Earphones", path: "/earphones", cat: "earphones", icon: "🎧", deal: "Music Deals", color: "#f0f9ff" },
    { name: "Flipkart Pay", path: "/flipkartpay", cat: "pay", icon: "💳", deal: "Recharge", color: "#ecfdf5" },
    { name: "Grocery", path: "/flipkartgrocery", cat: "grocery", icon: "🛒", deal: "Daily Fresh", color: "#f0fdf4" },
    { name: "Music", path: "/flipkartmusic", cat: "music", icon: "🎵", deal: "Streaming", color: "#fdf2f8" },
];

export const allProducts = [
    { id: "e1", name: "Pixel Home Hub", price: 1, off: 20, cat: "electronics", emoji: "Hub" },
    { id: "e2", name: "Nest Cam 4K", price: 1, off: 15, cat: "electronics", emoji: "Cam" },
    { id: "e3", name: "Chromecast Ultra", price: 1, off: 30, cat: "electronics", emoji: "TV" },
    { id: "e4", name: "Smart Lamp RGB", price: 1, off: 25, cat: "electronics", emoji: "Lamp" },
    { id: "e5", name: "Bluetooth Speaker", price: 1, off: 18, cat: "electronics", emoji: "Audio" },
    { id: "m1", name: "Pixel 9a", price: 1, off: 10, cat: "mobiles", emoji: "Phone" },
    { id: "m2", name: "Pixel Watch 2", price: 1, off: 12, cat: "mobiles", emoji: "Watch" },
    { id: "m3", name: "Fast Charger 45W", price: 1, off: 40, cat: "mobiles", emoji: "Charge" },
    { id: "m4", name: "Wireless Power Stand", price: 1, off: 22, cat: "mobiles", emoji: "Power" },
    { id: "m5", name: "Clear Phone Case", price: 1, off: 50, cat: "mobiles", emoji: "Case" },
    { id: "f1", name: "Cotton Casual Shirt", price: 1, off: 55, cat: "fashion", emoji: "Shirt" },
    { id: "f2", name: "Denim Jacket", price: 1, off: 40, cat: "fashion", emoji: "Jacket" },
    { id: "f3", name: "Running Sneakers", price: 1, off: 35, cat: "fashion", emoji: "Shoes" },
    { id: "f4", name: "Women Kurti Set", price: 1, off: 60, cat: "fashion", emoji: "Kurti" },
    { id: "f5", name: "Travel Backpack", price: 1, off: 45, cat: "fashion", emoji: "Bag" },
    { id: "b1", name: "Vitamin C Serum", price: 1, off: 30, cat: "beauty", emoji: "Glow" },
    { id: "b2", name: "Sunscreen SPF 50", price: 1, off: 25, cat: "beauty", emoji: "SPF" },
    { id: "b3", name: "Aloe Face Wash", price: 1, off: 20, cat: "beauty", emoji: "Wash" },
    { id: "a1", name: "Air Fryer 5L", price: 1, off: 28, cat: "appliances", emoji: "Fryer" },
    { id: "a2", name: "Mixer Grinder", price: 1, off: 35, cat: "appliances", emoji: "Mixer" },
    { id: "a3", name: "Water Purifier RO", price: 1, off: 20, cat: "appliances", emoji: "RO" },
    { id: "c1", name: "Laptop Pro Dock", price: 1, off: 18, cat: "computers", emoji: "Dock" },
    { id: "au1", name: "Bass Earbuds Pro", price: 1, off: 32, cat: "earphones", emoji: "Buds" },
];

const CAT_ART = {
    electronics: { icon: "🔌", c1: "#e7f0ff", c2: "#cfe0ff" },
    mobiles: { icon: "📱", c1: "#e7f0ff", c2: "#d6e6ff" },
    fashion: { icon: "👕", c1: "#ffeaf3", c2: "#ffd6e8" },
    beauty: { icon: "💄", c1: "#fdeaff", c2: "#f3d6ff" },
    appliances: { icon: "🏠", c1: "#eafff2", c2: "#d2f6e2" },
    computers: { icon: "💻", c1: "#eef2ff", c2: "#dbe3ff" },
    earphones: { icon: "🎧", c1: "#eafcff", c2: "#cdf1fb" },
    books: { icon: "📚", c1: "#fff7e6", c2: "#ffe9bf" },
    food: { icon: "🍔", c1: "#fff1e6", c2: "#ffdcc2" },
    furniture: { icon: "🛋️", c1: "#f3f0ea", c2: "#e4dccb" },
    sports: { icon: "⚽", c1: "#eafff0", c2: "#cef0db" },
    toys: { icon: "🧸", c1: "#fff0f6", c2: "#ffd9e8" },
    auto: { icon: "🚗", c1: "#eef4ff", c2: "#d6e4ff" },
    home: { icon: "🛋️", c1: "#eef6ff", c2: "#d9ebff" },
};

function escapeXml(s) {
    return String(s || "").replace(/[&<>"']/g, (m) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" }[m])
    );
}

// Real product photos from Picsum (royalty-free, hotlinkable, no copyright).
// A stable per-product seed keeps each product's image consistent.
export function photoUrl(p) {
    const seed = encodeURIComponent(p.id || p.name || "product");
    return `https://picsum.photos/seed/flipkart-${seed}/420/420`;
}

export function imgUrl(p) {
    const art = CAT_ART[p.cat] || { icon: "🛍️", c1: "#eef2f7", c2: "#dbe3ee" };
    const name = escapeXml((p.name || "").slice(0, 22));
    const tag = escapeXml((p.emoji || "").slice(0, 10));
    const svg =
        `<svg xmlns='http://www.w3.org/2000/svg' width='420' height='420' viewBox='0 0 420 420'>` +
        `<defs><linearGradient id='g' x1='0' y1='0' x2='0' y2='1'>` +
        `<stop offset='0' stop-color='${art.c1}'/><stop offset='1' stop-color='${art.c2}'/></linearGradient></defs>` +
        `<rect width='420' height='420' rx='18' fill='url(#g)'/>` +
        `<circle cx='210' cy='170' r='96' fill='#ffffff' opacity='0.72'/>` +
        `<text x='210' y='205' font-size='110' text-anchor='middle' font-family='Segoe UI Emoji, Arial'>${art.icon}</text>` +
        `<rect x='40' y='300' width='340' height='70' rx='12' fill='#ffffff' opacity='0.9'/>` +
        `<text x='210' y='334' font-size='24' font-weight='700' fill='#212121' text-anchor='middle' font-family='Roboto, Arial'>${name}</text>` +
        `<text x='210' y='360' font-size='16' font-weight='700' fill='#2874f0' text-anchor='middle' font-family='Roboto, Arial'>${tag}</text>` +
        `</svg>`;
    return "data:image/svg+xml;utf8," + encodeURIComponent(svg);
}

export function formatRs(v) {
    return "Rs. " + Number(v || 0).toLocaleString("en-IN");
}
