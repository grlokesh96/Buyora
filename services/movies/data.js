// Movie booking reference data: cities, theatre brands, currently-running
// movies (multi-language), seat classes. Shows are generated deterministically
// per theatre+movie+date so the catalog is stable across requests.

const THEATRE_BRANDS = ["PVR", "INOX", "Cinepolis", "AMB Cinemas", "Asian", "Prasads IMAX", "Miraj", "Carnival"];

const CITIES = {
    hyderabad: {
        name: "Hyderabad",
        theatres: [
            "PVR Nexus Mall Kukatpally", "AMB Cinemas Gachibowli", "Prasads IMAX Necklace Road",
            "INOX GVK One Banjara Hills", "Cinepolis Sudha Multiplex Dilsukhnagar", "Asian Miraj Ameerpet",
        ],
    },
    mumbai: {
        name: "Mumbai",
        theatres: [
            "PVR Phoenix Lower Parel", "INOX R City Ghatkopar", "Cinepolis Andheri",
            "PVR Icon Versova", "Carnival IMAX Wadala",
        ],
    },
    delhi: {
        name: "Delhi",
        theatres: [
            "PVR Select Citywalk Saket", "INOX Nehru Place", "Cinepolis DLF Place",
            "PVR Pacific Mall", "Miraj Cinemas Janakpuri",
        ],
    },
    bangalore: {
        name: "Bangalore",
        theatres: [
            "PVR Orion Mall", "INOX Garuda Mall", "Cinepolis Binnypete",
            "PVR Forum Koramangala", "Urvashi Cinema",
        ],
    },
    chennai: {
        name: "Chennai",
        theatres: [
            "PVR VR Chennai", "INOX Chennai Citi Centre", "Sathyam Cinemas",
            "AGS Cinemas OMR", "Rohini Silver Screens",
        ],
    },
    pune: {
        name: "Pune",
        theatres: [
            "PVR Phoenix Marketcity", "INOX Bund Garden", "Cinepolis Seasons Mall",
            "City Pride Kothrud", "E-Square Cinema",
        ],
    },
    kolkata: {
        name: "Kolkata",
        theatres: [
            "INOX South City Mall", "PVR Diamond Plaza", "Cinepolis Acropolis Mall",
            "Nazrul Tirtha", "Priya Cinema",
        ],
    },
};

// Currently-running movies across languages (title, language, genre, cert, rating, formats, runtime).
const MOVIES = [
    { id: "m1", title: "Pushpa 2: The Rule", language: "Telugu", genre: "Action/Drama", cert: "UA", rating: 8.4, formats: ["2D", "IMAX"], runtime: "3h 20m" },
    { id: "m2", title: "Devara Part 1", language: "Telugu", genre: "Action", cert: "UA", rating: 7.8, formats: ["2D", "3D"], runtime: "2h 56m" },
    { id: "m3", title: "Kalki 2898 AD", language: "Telugu", genre: "Sci-Fi", cert: "UA", rating: 8.1, formats: ["2D", "3D", "IMAX"], runtime: "3h 1m" },
    { id: "m4", title: "Stree 2", language: "Hindi", genre: "Horror/Comedy", cert: "UA", rating: 7.6, formats: ["2D"], runtime: "2h 29m" },
    { id: "m5", title: "Singham Again", language: "Hindi", genre: "Action", cert: "UA", rating: 7.2, formats: ["2D", "3D"], runtime: "2h 24m" },
    { id: "m6", title: "Bhool Bhulaiyaa 3", language: "Hindi", genre: "Horror/Comedy", cert: "UA", rating: 6.9, formats: ["2D"], runtime: "2h 38m" },
    { id: "m7", title: "Dune: Part Two", language: "English", genre: "Sci-Fi", cert: "UA", rating: 8.6, formats: ["2D", "IMAX"], runtime: "2h 46m" },
    { id: "m8", title: "Deadpool & Wolverine", language: "English", genre: "Action/Comedy", cert: "A", rating: 8.0, formats: ["2D", "3D", "IMAX"], runtime: "2h 8m" },
    { id: "m9", title: "The Greatest of All Time", language: "Tamil", genre: "Action", cert: "UA", rating: 7.4, formats: ["2D"], runtime: "3h 5m" },
    { id: "m10", title: "Amaran", language: "Tamil", genre: "Biopic/War", cert: "UA", rating: 8.2, formats: ["2D", "IMAX"], runtime: "2h 49m" },
    { id: "m11", title: "Kantara Chapter 1", language: "Kannada", genre: "Action/Drama", cert: "UA", rating: 8.5, formats: ["2D", "3D"], runtime: "2h 30m" },
    { id: "m12", title: "Aavesham", language: "Malayalam", genre: "Comedy/Action", cert: "UA", rating: 8.0, formats: ["2D"], runtime: "2h 38m" },
];

// Seat classes with price tiers.
const SEAT_CLASSES = [
    { code: "EXECUTIVE", name: "Executive", price: 180, rows: ["A", "B", "C"] },
    { code: "PRIME", name: "Prime", price: 250, rows: ["D", "E", "F", "G"] },
    { code: "RECLINER", name: "Recliner", price: 450, rows: ["H", "J"] },
];

const SHOW_TIMES = ["09:30 AM", "12:45 PM", "04:00 PM", "07:15 PM", "10:30 PM"];

module.exports = { CITIES, MOVIES, SEAT_CLASSES, SHOW_TIMES, THEATRE_BRANDS };
