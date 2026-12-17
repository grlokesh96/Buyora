"""Real hotel reference data: cities, chains, room types, per-night base fares."""

CITIES = [
    "Hyderabad", "Mumbai", "Delhi", "Bangalore", "Chennai", "Pune",
    "Kolkata", "Goa", "Jaipur", "Udaipur", "Kochi", "Shimla",
]

# Hotel chains with a star tier and per-night base price (INR).
CHAINS = [
    {"name": "Taj Hotels", "stars": 5, "base": 12000},
    {"name": "The Oberoi", "stars": 5, "base": 14000},
    {"name": "ITC Hotels", "stars": 5, "base": 11000},
    {"name": "Marriott", "stars": 5, "base": 9500},
    {"name": "Radisson Blu", "stars": 4, "base": 6500},
    {"name": "Lemon Tree", "stars": 3, "base": 4200},
    {"name": "OYO Townhouse", "stars": 3, "base": 2200},
    {"name": "Ginger Hotels", "stars": 3, "base": 2800},
]

ROOM_TYPES = [
    {"code": "STD", "name": "Standard Room", "mult": 1.0},
    {"code": "DLX", "name": "Deluxe Room", "mult": 1.4},
    {"code": "SUITE", "name": "Suite", "mult": 2.2},
    {"code": "PREMIUM", "name": "Premium Suite", "mult": 3.0},
]
