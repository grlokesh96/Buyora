export const CATEGORIES = ["All", "Fruits", "Vegetables", "Dairy", "Bakery", "Meat", "Pantry"];

const ICONS = {
    Fruits: "🍎", Vegetables: "🥕", Dairy: "🥛", Bakery: "🍞", Meat: "🍗", Pantry: "🥫",
};

export function tile(cat) {
    const icon = ICONS[cat] || "🛒";
    const svg =
        `<svg xmlns='http://www.w3.org/2000/svg' width='420' height='320'>` +
        `<rect width='420' height='320' rx='14' fill='#eafff2'/>` +
        `<text x='210' y='170' font-size='120' text-anchor='middle' dominant-baseline='central'>${icon}</text>` +
        `</svg>`;
    return "data:image/svg+xml," + encodeURIComponent(svg);
}

export const PRODUCTS = [
    { id: "g1", name: "Cosmic Apples (1 kg)", price: 3.29, cat: "Fruits" },
    { id: "g2", name: "Lunar Bananas (bunch)", price: 1.69, cat: "Fruits" },
    { id: "g3", name: "Starlight Oranges (1 kg)", price: 3.49, cat: "Fruits" },
    { id: "g13", name: "Pluto Pears (1 kg)", price: 2.95, cat: "Fruits" },
    { id: "g4", name: "Meteor Carrots (1 kg)", price: 1.39, cat: "Vegetables" },
    { id: "g5", name: "Nebula Broccoli (500 g)", price: 2.79, cat: "Vegetables" },
    { id: "g6", name: "Galaxy Spinach (200 g)", price: 1.99, cat: "Vegetables" },
    { id: "g14", name: "Celestial Tomatoes (500 g)", price: 2.15, cat: "Vegetables" },
    { id: "g7", name: "Moon Milk (1 L)", price: 1.29, cat: "Dairy" },
    { id: "g8", name: "Stellar Cheddar (200 g)", price: 4.99, cat: "Dairy" },
    { id: "g15", name: "Milky Galaxy Yogurt (400 g)", price: 2.25, cat: "Dairy" },
    { id: "g16", name: "Astronaut Butter (250 g)", price: 3.49, cat: "Dairy" },
    { id: "g9", name: "Orbit Bread Loaf", price: 2.79, cat: "Bakery" },
    { id: "g17", name: "Galactic Croissant", price: 1.49, cat: "Bakery" },
    { id: "g18", name: "Nebula Baguette", price: 2.29, cat: "Bakery" },
    { id: "g19", name: "Meteor Muffins (2 pcs)", price: 1.99, cat: "Bakery" },
    { id: "g10", name: "Comet Chicken (1 kg)", price: 8.49, cat: "Meat" },
    { id: "g20", name: "Star Steak (400 g)", price: 9.99, cat: "Meat" },
    { id: "g21", name: "Moon Mince (500 g)", price: 6.79, cat: "Meat" },
    { id: "g22", name: "Meteor Sausage Pack", price: 4.65, cat: "Meat" },
    { id: "g11", name: "Pasta Nebula (500 g)", price: 1.99, cat: "Pantry" },
    { id: "g12", name: "Marinara Meteor", price: 1.49, cat: "Pantry" },
];
