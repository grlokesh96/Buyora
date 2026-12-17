import { useEffect, useRef, useState } from "react";
import { SONGS } from "./songs.js";

function fmt(t) {
    if (!isFinite(t)) return "0:00";
    const m = Math.floor(t / 60);
    const s = Math.floor(t % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
}

export default function App() {
    const audioRef = useRef(null);
    const [index, setIndex] = useState(0);
    const [playing, setPlaying] = useState(false);
    const [progress, setProgress] = useState(0);
    const [duration, setDuration] = useState(0);

    const song = SONGS[index];

    useEffect(() => {
        const audio = audioRef.current;
        if (!audio) return;
        if (playing) audio.play().catch(() => setPlaying(false));
        else audio.pause();
    }, [playing, index]);

    function selectSong(i) {
        setIndex(i);
        setPlaying(true);
    }
    const next = () => { setIndex((i) => (i + 1) % SONGS.length); setPlaying(true); };
    const prev = () => { setIndex((i) => (i - 1 + SONGS.length) % SONGS.length); setPlaying(true); };

    function onTime(e) {
        setProgress(e.target.currentTime);
        setDuration(e.target.duration || 0);
    }
    function seek(e) {
        const audio = audioRef.current;
        if (audio && duration) {
            audio.currentTime = (Number(e.target.value) / 100) * duration;
        }
    }

    return (
        <div className="app">
            <header className="topbar">
                <a href="/" className="brand">
                    <span className="brand-name">Flipkart <span className="brand-icon">F</span></span>
                    <small>Music · Streaming</small>
                </a>
                <a className="home-btn" href="/">Home</a>
            </header>

            <main className="player-wrap">
                <div className="now-playing">
                    <img className="cover" src={song.cover} alt={song.title} />
                    <h2>{song.title}</h2>
                    <p>{song.artist}</p>

                    <div className="seek">
                        <span>{fmt(progress)}</span>
                        <input type="range" min="0" max="100" value={duration ? (progress / duration) * 100 : 0} onChange={seek} />
                        <span>{fmt(duration)}</span>
                    </div>

                    <div className="controls">
                        <button onClick={prev} className="ctrl">⏮</button>
                        <button onClick={() => setPlaying((p) => !p)} className="ctrl play">{playing ? "⏸" : "▶"}</button>
                        <button onClick={next} className="ctrl">⏭</button>
                    </div>
                </div>

                <div className="playlist">
                    <h3>Playlist</h3>
                    {SONGS.map((s, i) => (
                        <button key={i} className={`track ${i === index ? "active" : ""}`} onClick={() => selectSong(i)}>
                            <span className="track-icon">{i === index && playing ? "🔊" : "🎵"}</span>
                            <span className="track-info">
                                <strong>{s.title}</strong>
                                <em>{s.artist}</em>
                            </span>
                            <span className="track-dur">{s.duration}</span>
                        </button>
                    ))}
                </div>
            </main>

            <audio
                ref={audioRef}
                src={song.src}
                onTimeUpdate={onTime}
                onLoadedMetadata={onTime}
                onEnded={next}
            />
        </div>
    );
}
