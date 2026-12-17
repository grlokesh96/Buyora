"""Real Indian airport + airline reference data for flight search/booking."""

AIRPORTS = [
    {"code": "HYD", "city": "Hyderabad", "name": "Rajiv Gandhi Intl"},
    {"code": "DEL", "city": "Delhi", "name": "Indira Gandhi Intl"},
    {"code": "BOM", "city": "Mumbai", "name": "Chhatrapati Shivaji Intl"},
    {"code": "BLR", "city": "Bangalore", "name": "Kempegowda Intl"},
    {"code": "MAA", "city": "Chennai", "name": "Chennai Intl"},
    {"code": "CCU", "city": "Kolkata", "name": "Netaji Subhas Chandra Bose Intl"},
    {"code": "PNQ", "city": "Pune", "name": "Pune Airport"},
    {"code": "GOI", "city": "Goa", "name": "Dabolim Airport"},
    {"code": "COK", "city": "Kochi", "name": "Cochin Intl"},
    {"code": "AMD", "city": "Ahmedabad", "name": "Sardar Vallabhbhai Patel Intl"},
    {"code": "JAI", "city": "Jaipur", "name": "Jaipur Intl"},
    {"code": "LKO", "city": "Lucknow", "name": "Chaudhary Charan Singh Intl"},
    {"code": "PAT", "city": "Patna", "name": "Jay Prakash Narayan"},
    {"code": "NAG", "city": "Nagpur", "name": "Dr Babasaheb Ambedkar Intl"},
    {"code": "IXC", "city": "Chandigarh", "name": "Chandigarh Airport"},
    {"code": "TRV", "city": "Trivandrum", "name": "Trivandrum Intl"},
    {"code": "VTZ", "city": "Visakhapatnam", "name": "Visakhapatnam Airport"},
    {"code": "GAU", "city": "Guwahati", "name": "Lokpriya Gopinath Bordoloi Intl"},
    {"code": "IDR", "city": "Indore", "name": "Devi Ahilya Bai Holkar"},
    {"code": "SXR", "city": "Srinagar", "name": "Srinagar Airport"},
]

AIRLINES = [
    {"code": "6E", "name": "IndiGo"},
    {"code": "AI", "name": "Air India"},
    {"code": "UK", "name": "Vistara"},
    {"code": "SG", "name": "SpiceJet"},
    {"code": "QP", "name": "Akasa Air"},
]

CLASSES = [
    {"code": "ECONOMY", "name": "Economy", "mult": 1.0},
    {"code": "BUSINESS", "name": "Business", "mult": 2.8},
]

# Approx flight distances (km) for base fare.
DISTANCE = {
    "HYD|DEL": 1270, "HYD|BOM": 620, "HYD|BLR": 500, "HYD|MAA": 520,
    "HYD|CCU": 1180, "HYD|GOI": 560, "DEL|BOM": 1150, "DEL|BLR": 1740,
    "DEL|MAA": 1760, "DEL|CCU": 1300, "BOM|BLR": 840, "BOM|GOI": 420,
    "BLR|MAA": 290, "BLR|CCU": 1560, "MAA|CCU": 1370, "DEL|JAI": 240,
    "BOM|AMD": 440, "HYD|PNQ": 500, "DEL|LKO": 420, "BLR|COK": 360,
}
BASE_PER_KM = 3.2
