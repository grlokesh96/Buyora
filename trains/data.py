"""Real Indian railway reference data: stations + named trains + class fares."""

# Major stations (code, name, city)
STATIONS = [
    {"code": "SC", "name": "Secunderabad Junction", "city": "Hyderabad"},
    {"code": "HYB", "name": "Hyderabad Deccan (Nampally)", "city": "Hyderabad"},
    {"code": "NDLS", "name": "New Delhi", "city": "Delhi"},
    {"code": "DLI", "name": "Old Delhi", "city": "Delhi"},
    {"code": "CSMT", "name": "Mumbai CSMT", "city": "Mumbai"},
    {"code": "LTT", "name": "Lokmanya Tilak Terminus", "city": "Mumbai"},
    {"code": "MAS", "name": "MGR Chennai Central", "city": "Chennai"},
    {"code": "SBC", "name": "KSR Bengaluru", "city": "Bangalore"},
    {"code": "HWH", "name": "Howrah Junction", "city": "Kolkata"},
    {"code": "SDAH", "name": "Sealdah", "city": "Kolkata"},
    {"code": "PUNE", "name": "Pune Junction", "city": "Pune"},
    {"code": "ADI", "name": "Ahmedabad Junction", "city": "Ahmedabad"},
    {"code": "JP", "name": "Jaipur Junction", "city": "Jaipur"},
    {"code": "LKO", "name": "Lucknow Charbagh", "city": "Lucknow"},
    {"code": "BPL", "name": "Bhopal Junction", "city": "Bhopal"},
    {"code": "NGP", "name": "Nagpur Junction", "city": "Nagpur"},
    {"code": "PNBE", "name": "Patna Junction", "city": "Patna"},
    {"code": "BBS", "name": "Bhubaneswar", "city": "Bhubaneswar"},
    {"code": "TVC", "name": "Thiruvananthapuram Central", "city": "Trivandrum"},
    {"code": "ERS", "name": "Ernakulam Junction", "city": "Kochi"},
    {"code": "VSKP", "name": "Visakhapatnam", "city": "Visakhapatnam"},
    {"code": "BZA", "name": "Vijayawada Junction", "city": "Vijayawada"},
    {"code": "CBE", "name": "Coimbatore Junction", "city": "Coimbatore"},
    {"code": "GHY", "name": "Guwahati", "city": "Guwahati"},
    {"code": "INDB", "name": "Indore Junction", "city": "Indore"},
]

CLASSES = [
    {"code": "SL", "name": "Sleeper", "mult": 1.0},
    {"code": "3A", "name": "AC 3 Tier", "mult": 2.6},
    {"code": "2A", "name": "AC 2 Tier", "mult": 3.8},
    {"code": "1A", "name": "AC First Class", "mult": 6.2},
]

# Real named trains (number, name, from_code, to_code, dep, arr, distance_km)
TRAINS = [
    {"no": "12723", "name": "Telangana Express", "from": "SC", "to": "NDLS", "dep": "06:05", "arr": "07:35", "km": 1660},
    {"no": "12759", "name": "Charminar Express", "from": "HYB", "to": "MAS", "dep": "18:30", "arr": "07:15", "km": 790},
    {"no": "12951", "name": "Mumbai Rajdhani", "from": "CSMT", "to": "NDLS", "dep": "17:00", "arr": "08:35", "km": 1385},
    {"no": "12621", "name": "Tamil Nadu Express", "from": "MAS", "to": "NDLS", "dep": "22:00", "arr": "07:00", "km": 2180},
    {"no": "12627", "name": "Karnataka Express", "from": "SBC", "to": "NDLS", "dep": "19:20", "arr": "10:45", "km": 2445},
    {"no": "12301", "name": "Howrah Rajdhani", "from": "HWH", "to": "NDLS", "dep": "16:50", "arr": "10:00", "km": 1445},
    {"no": "11077", "name": "Jhelum Express", "from": "PUNE", "to": "NDLS", "dep": "17:20", "arr": "04:55", "km": 1560},
    {"no": "12009", "name": "Shatabdi Express", "from": "ADI", "to": "CSMT", "dep": "06:20", "arr": "13:25", "km": 490},
    {"no": "12956", "name": "Jaipur SF Express", "from": "JP", "to": "CSMT", "dep": "14:05", "arr": "09:35", "km": 1155},
    {"no": "12649", "name": "Sampark Kranti", "from": "SBC", "to": "NDLS", "dep": "21:00", "arr": "13:45", "km": 2400},
    {"no": "12841", "name": "Coromandel Express", "from": "HWH", "to": "MAS", "dep": "14:50", "arr": "16:40", "km": 1660},
    {"no": "12801", "name": "Purushottam Express", "from": "PNBE", "to": "NDLS", "dep": "22:10", "arr": "13:10", "km": 995},
    {"no": "22691", "name": "Rajdhani Express", "from": "SBC", "to": "NDLS", "dep": "20:00", "arr": "05:30", "km": 2365},
    {"no": "12703", "name": "Falaknuma Express", "from": "SC", "to": "HWH", "dep": "16:00", "arr": "18:35", "km": 1550},
    {"no": "17225", "name": "Amaravathi Express", "from": "HYB", "to": "VSKP", "dep": "13:00", "arr": "05:30", "km": 700},
    {"no": "12713", "name": "Satavahana Express", "from": "SC", "to": "VSKP", "dep": "06:00", "arr": "14:30", "km": 700},
    {"no": "16031", "name": "Andaman Express", "from": "MAS", "to": "SC", "dep": "23:40", "arr": "13:10", "km": 790},
    {"no": "12163", "name": "Dadar Chennai Express", "from": "CSMT", "to": "MAS", "dep": "20:30", "arr": "20:15", "km": 1280},
    {"no": "12007", "name": "Mysuru Shatabdi", "from": "MAS", "to": "SBC", "dep": "06:00", "arr": "11:00", "km": 360},
    {"no": "12295", "name": "Sanghamitra Express", "from": "SBC", "to": "PNBE", "dep": "09:00", "arr": "13:30", "km": 2500},
]

BASE_PER_KM = 0.55  # SL base rate; deterministic fare = km * rate * class mult
