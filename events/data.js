// Event reference data: cities, event types, venues, seat categories.
const CITIES = ["Hyderabad", "Mumbai", "Delhi", "Bangalore", "Chennai", "Pune", "Kolkata", "Goa"];

const VENUES = {
    Hyderabad: ["Gachibowli Stadium", "Shilpakala Vedika", "Hitex Exhibition Centre"],
    Mumbai: ["NSCI Dome", "Jio World Garden", "Wankhede Stadium"],
    Delhi: ["Jawaharlal Nehru Stadium", "Kingdom of Dreams", "Talkatora Stadium"],
    Bangalore: ["Palace Grounds", "Chinnaswamy Stadium", "Manpho Convention"],
    Chennai: ["YMCA Grounds", "Nehru Stadium", "Music Academy"],
    Pune: ["Balewadi Stadium", "Phoenix Marketcity Arena", "MITCON Hall"],
    Kolkata: ["Netaji Indoor Stadium", "Eco Park", "Science City Auditorium"],
    Goa: ["Vagator Grounds", "GMC Ground", "Shyama Prasad Stadium"],
};

// Event templates (name, type). Titles are generic/original, not real branded shows.
const EVENTS = [
    { name: "Indie Music Live", type: "Concert" },
    { name: "Standup Comedy Night", type: "Comedy" },
    { name: "Symphony Orchestra Evening", type: "Concert" },
    { name: "City Premier League Final", type: "Sports" },
    { name: "EDM Weekend Festival", type: "Concert" },
    { name: "Theatre: The Last Act", type: "Theatre" },
    { name: "Food & Culture Carnival", type: "Festival" },
    { name: "Tech & Startup Summit", type: "Conference" },
];

const SEAT_CATEGORIES = [
    { code: "SILVER", name: "Silver", price: 499 },
    { code: "GOLD", name: "Gold", price: 999 },
    { code: "PLATINUM", name: "Platinum", price: 1999 },
    { code: "VIP", name: "VIP Lounge", price: 3999 },
];

module.exports = { CITIES, VENUES, EVENTS, SEAT_CATEGORIES };
