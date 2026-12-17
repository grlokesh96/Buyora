package main

// Real metro networks (line names, colors, ordered stations, interchanges).
// Station lists reflect real operational corridors. Used for route + fare calc.

type Line struct {
	Name     string   `json:"name"`
	Color    string   `json:"color"`
	Stations []string `json:"stations"`
}

type City struct {
	Name        string   `json:"name"`
	Currency    string   `json:"currency"`
	Lines       []Line   `json:"lines"`
	Interchange []string `json:"interchanges"`
}

var CITIES = map[string]City{
	"hyderabad": {
		Name: "Hyderabad", Currency: "INR",
		Interchange: []string{"Ameerpet", "MG Bus Station", "Parade Ground"},
		Lines: []Line{
			{Name: "Red Line", Color: "#e53935", Stations: []string{
				"Miyapur", "JNTU College", "KPHB Colony", "Kukatpally", "Balanagar",
				"Moosapet", "Bharat Nagar", "Erragadda", "ESI Hospital", "SR Nagar",
				"Ameerpet", "Punjagutta", "Irrum Manzil", "Khairatabad", "Lakdi-ka-pul",
				"Assembly", "Nampally", "Gandhi Bhavan", "Osmania Medical College",
				"MG Bus Station", "Malakpet", "New Market", "Musarambagh", "Dilsukhnagar",
				"Chaitanyapuri", "Victoria Memorial", "LB Nagar",
			}},
			{Name: "Blue Line", Color: "#1e88e5", Stations: []string{
				"Nagole", "Uppal", "Stadium", "NGRI", "Habsiguda", "Tarnaka",
				"Mettuguda", "Secunderabad East", "Parade Ground", "Paradise",
				"Rasoolpura", "Prakash Nagar", "Begumpet", "Ameerpet", "Madhura Nagar",
				"Yusufguda", "Road No 5 Jubilee Hills", "Jubilee Hills Checkpost",
				"Peddamma Gudi", "Madhapur", "Durgam Cheruvu", "HITEC City", "Raidurg",
			}},
			{Name: "Green Line", Color: "#43a047", Stations: []string{
				"JBS Parade Ground", "Secunderabad West", "Gandhi Hospital", "Musheerabad",
				"RTC Cross Roads", "Chikkadpally", "Narayanaguda", "Sultan Bazaar",
				"MG Bus Station",
			}},
		},
	},
	"pune": {
		Name: "Pune", Currency: "INR",
		Interchange: []string{"Civil Court"},
		Lines: []Line{
			{Name: "Purple Line", Color: "#8e24aa", Stations: []string{
				"PCMC", "Sant Tukaram Nagar", "Bhosari", "Kasarwadi", "Phugewadi",
				"Dapodi", "Bopodi", "Khadki", "Range Hills", "Shivaji Nagar",
				"Civil Court", "Budhwar Peth", "Mandai", "Swargate",
			}},
			{Name: "Aqua Line", Color: "#00acc1", Stations: []string{
				"Vanaz", "Anand Nagar", "Ideal Colony", "Nal Stop", "Garware College",
				"Deccan Gymkhana", "Chhatrapati Sambhaji Udyan", "PMC", "Civil Court",
				"Mangalwar Peth", "Pune Railway Station", "Ruby Hall Clinic", "Bund Garden",
				"Yerawada", "Kalyani Nagar", "Ramwadi",
			}},
		},
	},
	"delhi": {
		Name: "Delhi", Currency: "INR",
		Interchange: []string{"Rajiv Chowk", "Kashmere Gate", "Central Secretariat"},
		Lines: []Line{
			{Name: "Yellow Line", Color: "#fdd835", Stations: []string{
				"Samaypur Badli", "Rohini Sector 18", "Haiderpur Badli Mor", "Jahangirpuri",
				"Adarsh Nagar", "Azadpur", "Model Town", "GTB Nagar", "Vishwavidyalaya",
				"Vidhan Sabha", "Civil Lines", "Kashmere Gate", "Chandni Chowk",
				"Chawri Bazar", "New Delhi", "Rajiv Chowk", "Patel Chowk",
				"Central Secretariat", "Udyog Bhawan", "Lok Kalyan Marg", "Jor Bagh",
				"INA", "AIIMS", "Green Park", "Hauz Khas", "Malviya Nagar", "Saket",
				"Qutab Minar", "Chhatarpur", "Sultanpur", "Ghitorni", "Arjan Garh",
				"Guru Dronacharya", "Sikanderpur", "MG Road", "IFFCO Chowk", "HUDA City Centre",
			}},
			{Name: "Blue Line", Color: "#1e88e5", Stations: []string{
				"Dwarka Sector 21", "Dwarka Sector 8", "Dwarka", "Janakpuri West",
				"Tilak Nagar", "Rajouri Garden", "Kirti Nagar", "Karol Bagh",
				"Rajendra Place", "Patel Nagar", "RK Ashram Marg", "Rajiv Chowk",
				"Barakhamba Road", "Mandi House", "Pragati Maidan", "Indraprastha",
				"Yamuna Bank", "Akshardham", "Mayur Vihar", "Noida Sector 15",
				"Noida Sector 16", "Noida Sector 18", "Botanical Garden", "Noida City Centre",
			}},
		},
	},
	"bangalore": {
		Name: "Bangalore", Currency: "INR",
		Interchange: []string{"Majestic (Nadaprabhu Kempegowda)"},
		Lines: []Line{
			{Name: "Purple Line", Color: "#8e24aa", Stations: []string{
				"Whitefield (Kadugodi)", "Hopefarm Channasandra", "Kadugodi Tree Park",
				"Pattandur Agrahara", "Sri Sathya Sai Hospital", "Nallurhalli", "Kundalahalli",
				"Seetharampalya", "Hoodi", "Garudacharpalya", "Mahadevapura", "Krishnarajapura",
				"Benniganahalli", "Baiyappanahalli", "Swami Vivekananda Road", "Indiranagar",
				"Halasuru", "Trinity", "MG Road", "Cubbon Park", "Vidhana Soudha",
				"Sir M Visvesvaraya", "Majestic (Nadaprabhu Kempegowda)", "City Railway Station",
				"Magadi Road", "Hosahalli", "Vijayanagar", "Attiguppe", "Deepanjali Nagar",
				"Mysuru Road", "Nayandahalli", "Rajarajeshwari Nagar", "Jnanabharathi",
				"Pattanagere", "Kengeri Bus Terminal", "Kengeri", "Challaghatta",
			}},
			{Name: "Green Line", Color: "#43a047", Stations: []string{
				"Madavara", "Chikkabidarakallu", "Manjunathanagar", "Nagasandra",
				"Dasarahalli", "Jalahalli", "Peenya Industry", "Peenya", "Goraguntepalya",
				"Yeshwanthpur", "Sandal Soap Factory", "Mahalakshmi", "Rajajinagar",
				"Mahakavi Kuvempu Road", "Srirampura", "Mantri Square Sampige Road",
				"Majestic (Nadaprabhu Kempegowda)", "Chickpete", "Krishna Rajendra Market",
				"National College", "Lalbagh", "South End Circle", "Jayanagar",
				"Rashtreeya Vidyalaya Road", "Banashankari", "Jayaprakash Nagar",
				"Yelachenahalli", "Konanakunte Cross", "Doddakallasandra", "Vajarahalli",
				"Thalaghattapura", "Silk Institute",
			}},
		},
	},
	"chennai": {
		Name: "Chennai", Currency: "INR",
		Interchange: []string{"Alandur", "Chennai Central"},
		Lines: []Line{
			{Name: "Blue Line", Color: "#1e88e5", Stations: []string{
				"Wimco Nagar Depot", "Wimco Nagar", "Tiruvottiyur", "Tiruvottiyur Theradi",
				"Kaladipet", "Tollgate", "New Washermenpet", "Tondiarpet", "Sir Theagaraya College",
				"Washermenpet", "Mannadi", "High Court", "Chennai Central", "Government Estate",
				"LIC", "Thousand Lights", "AG-DMS", "Teynampet", "Nandanam", "Saidapet",
				"Little Mount", "Guindy", "Alandur", "Nanganallur Road", "Meenambakkam",
				"Chennai Airport",
			}},
			{Name: "Green Line", Color: "#43a047", Stations: []string{
				"Chennai Central", "Egmore", "Nehru Park", "Kilpauk", "Pachaiyappa's College",
				"Shenoy Nagar", "Anna Nagar East", "Anna Nagar Tower", "Thirumangalam",
				"Koyambedu", "CMBT", "Arumbakkam", "Vadapalani", "Ashok Nagar", "Ekkattuthangal",
				"Alandur", "St Thomas Mount",
			}},
		},
	},
	"kolkata": {
		Name: "Kolkata", Currency: "INR",
		Interchange: []string{"Esplanade"},
		Lines: []Line{
			{Name: "Blue Line", Color: "#1e88e5", Stations: []string{
				"Dakshineswar", "Baranagar", "Noapara", "Dum Dum", "Belgachia", "Shyambazar",
				"Shobhabazar Sutanuti", "Girish Park", "Mahatma Gandhi Road", "Central",
				"Chandni Chowk", "Esplanade", "Park Street", "Maidan", "Rabindra Sadan",
				"Netaji Bhavan", "Jatin Das Park", "Kalighat", "Rabindra Sarobar", "Mahanayak Uttam Kumar",
				"Netaji", "Masterda Surya Sen", "Gitanjali", "Kavi Nazrul", "Shahid Khudiram", "Kavi Subhash",
			}},
			{Name: "Green Line", Color: "#43a047", Stations: []string{
				"Howrah Maidan", "Howrah", "Mahakaran", "Esplanade", "Sealdah",
				"Phoolbagan", "Salt Lake Stadium", "Bengal Chemical", "City Centre",
				"Central Park", "Karunamoyee", "Salt Lake Sector V",
			}},
		},
	},
}
