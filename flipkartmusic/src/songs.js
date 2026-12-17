// Self-contained inline-SVG album cover (no external image dependency).
const cover =
    "data:image/svg+xml," +
    encodeURIComponent(
        "<svg xmlns='http://www.w3.org/2000/svg' width='520' height='520'>" +
        "<rect width='520' height='520' rx='20' fill='#1c5cd6'/>" +
        "<circle cx='260' cy='260' r='150' fill='#2874f0'/>" +
        "<circle cx='260' cy='260' r='42' fill='#ffe500'/>" +
        "<text x='260' y='430' font-size='60' text-anchor='middle'>🎵</text>" +
        "</svg>"
    );

// Real MP3 stream URLs (audio media), self-contained SVG covers.
export const SONGS = [
    { title: "Love Story x Golden Brown", artist: "ilblu", src: "https://condemned-beige-te8zfwksnl.edgeone.app/love%20story%20x%20golden%20brown%20-%20cover%20(ilblu).mp3", cover, duration: "3:20" },
    { title: "Die With A Smile", artist: "Lady Gaga, Bruno Mars", src: "https://influential-white-utj3j0xj3z.edgeone.app/Lady%20Gaga,%20Bruno%20Mars%20-%20Die%20With%20A%20Smile%20(Official%20Music%20Video).mp3", cover, duration: "3:35" },
    { title: "Cheri Cheri Lady", artist: "Modern Talking", src: "https://moaning-indigo-a1f05wrd8c.edgeone.app/Cheri_Cheri_Lady.mp3", cover, duration: "3:23" },
    { title: "Shape of You", artist: "Ed Sheeran", src: "https://patient-red-nlbn3jtrtu.edgeone.app/Ed%20Sheeran%20-%20Shape%20of%20You%20(Official%20Music%20Video).mp3", cover, duration: "2:21" },
    { title: "Let Me Down Slowly (Mashup)", artist: "Gravero", src: "https://intact-fuchsia-tanizit5ua.edgeone.app/Let%20Me%20Down%20Slowly%20x%20Main%20Dhoondne%20Ko%20Zamaane%20Mein%20(Gravero%20Mashup)%20_%20Full%20Version.mp3", cover, duration: "3:46" },
    { title: "Sahiba", artist: "Aditya Rikhari", src: "https://smooth-coral-mwcsw6ex3k.edgeone.app/Sahiba_Official_Music_Video_Aditya_Rikhari,_Ankita_Chhetri.mp3", cover, duration: "3:46" },
    { title: "Ranjheya Ve", artist: "Zain Zohaib", src: "https://secret-amber-2uyqkkfbec.edgeone.app/Ranjheya%20Ve%20%20%20Zain%20Zohaib%20%20%20Yratta%20media.mp3", cover, duration: "3:46" },
];
