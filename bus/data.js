// Real intercity bus reference data: cities, operators, routes, bus types.
const CITIES = [
    "Hyderabad", "Bangalore", "Chennai", "Mumbai", "Pune", "Vijayawada",
    "Visakhapatnam", "Tirupati", "Coimbatore", "Kochi", "Goa", "Nagpur",
    "Delhi", "Jaipur", "Ahmedabad", "Indore", "Mysore", "Mangalore",
];

const OPERATORS = [
    { name: "APSRTC", type: "Govt" },
    { name: "TSRTC", type: "Govt" },
    { name: "KSRTC", type: "Govt" },
    { name: "MSRTC", type: "Govt" },
    { name: "Orange Travels", type: "Private" },
    { name: "Kaveri Travels", type: "Private" },
    { name: "VRL Travels", type: "Private" },
    { name: "SRS Travels", type: "Private" },
    { name: "Morning Star Travels", type: "Private" },
    { name: "IntrCity SmartBus", type: "Private" },
];

const BUS_TYPES = [
    { name: "AC Sleeper (2+1)", mult: 1.6 },
    { name: "AC Seater (2+2)", mult: 1.2 },
    { name: "Non-AC Sleeper", mult: 1.1 },
    { name: "Non-AC Seater", mult: 1.0 },
    { name: "Volvo Multi-Axle AC", mult: 1.8 },
];

// Approx distances (km) for base fare between common city pairs.
const DISTANCE = {
    "Hyderabad|Bangalore": 570, "Hyderabad|Chennai": 630, "Hyderabad|Vijayawada": 275,
    "Hyderabad|Visakhapatnam": 620, "Hyderabad|Pune": 560, "Hyderabad|Mumbai": 710,
    "Hyderabad|Tirupati": 560, "Hyderabad|Nagpur": 500,
    "Bangalore|Chennai": 350, "Bangalore|Mysore": 145, "Bangalore|Coimbatore": 360,
    "Bangalore|Goa": 560, "Bangalore|Mangalore": 350, "Bangalore|Tirupati": 250,
    "Chennai|Coimbatore": 500, "Chennai|Tirupati": 150, "Chennai|Kochi": 690,
    "Mumbai|Pune": 150, "Mumbai|Goa": 590, "Mumbai|Ahmedabad": 530, "Mumbai|Nagpur": 830,
    "Delhi|Jaipur": 280, "Delhi|Indore": 800, "Pune|Goa": 450,
};

function distanceKm(from, to) {
    return DISTANCE[`${from}|${to}`] || DISTANCE[`${to}|${from}`] || 400;
}

const BASE_PER_KM = 1.15;

module.exports = { CITIES, OPERATORS, BUS_TYPES, distanceKm, BASE_PER_KM };
