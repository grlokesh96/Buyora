// Real product photos from Picsum (royalty-free, hotlinkable, no copyright).
// Stable per-product seed keeps each product's image consistent.
export function productImage(label, icon) {
    const seed = encodeURIComponent(String(label || icon || "product").trim() || "product");
    return `https://picsum.photos/seed/flipkart-${seed}/420/420`;
}

// Generated SVG fallback used if the photo fails to load.
export function fallbackImage(label, icon) {
    const safe = String(label || "").slice(0, 22);
    const svg =
        `<svg xmlns='http://www.w3.org/2000/svg' width='420' height='420'>` +
        `<rect width='420' height='420' rx='16' fill='#e7f0ff'/>` +
        `<text x='210' y='205' font-size='150' text-anchor='middle' dominant-baseline='central'>${icon}</text>` +
        `<rect x='40' y='320' width='340' height='56' rx='10' fill='#ffffff' opacity='0.92'/>` +
        `<text x='210' y='352' font-size='22' font-weight='700' fill='#212121' text-anchor='middle' font-family='Roboto,Arial'>${safe}</text>` +
        `</svg>`;
    return "data:image/svg+xml," + encodeURIComponent(svg);
}
