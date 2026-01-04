const LYRIC_OFFSET = 0.18; // seconds (try 0.08 – 0.15)
const lyricsCard = document.querySelector(".lyrics-card");
const audio = document.getElementById("audio");
const playBtn = document.getElementById("playBtn");
const lyricsContainer = document.getElementById("lyricsContainer");
const lines = [...document.querySelectorAll(".lyrics p")];
const BPM = 90; // <-- change this to match your song
const SECONDS_PER_BEAT = 60 / BPM;
const BEAT_INTERVAL = 60 / BPM;

let beatTimer = null;


let karaokeListener = null;
let currentIndex = -1;
let recorded = [];

/* ---------- SETUP KARAOKE WORDS ---------- */
lines.forEach(line => {
    const words = line.textContent.trim().split(" ");
    line.innerHTML = words.map(w => `<span>${w}</span>`).join(" ");
});

/* ---------- PLAY / PAUSE ---------- */
playBtn.addEventListener("click", () => {
    if (audio.paused) {
        audio.play();
        playBtn.textContent = "⏸";
    } else {
        audio.pause();
        playBtn.textContent = "▶";
    }
});

audio.addEventListener("seeked", () => {
    if (!audio.paused) {
        startBeatPulse();
    }
});

audio.addEventListener("ended", () => {
    stopBeatPulse();
});

function startBeatPulse() {
    stopBeatPulse();

    beatTimer = setInterval(() => {
        // Sync pulse to actual audio time
        if (!audio.paused) {
            lyricsCard.classList.remove("beat");
            void lyricsCard.offsetWidth; // force reflow
            lyricsCard.classList.add("beat");
        }
    }, BEAT_INTERVAL * 1000);
}

function stopBeatPulse() {
    clearInterval(beatTimer);
    beatTimer = null;
}

function resetWords(line) {
    if (!line) return;
    line.querySelectorAll("span").forEach(word => {
        word.classList.remove("filled");
    });
}

/* ---------- LYRIC SYNC ---------- */
audio.addEventListener("timeupdate", () => {
    const time = audio.currentTime + LYRIC_OFFSET;


    for (let i = 0; i < lines.length; i++) {
        const start = Number(lines[i].dataset.time);
        if (isNaN(start)) continue;

        const next = lines[i + 1]?.dataset.time;
        const end = next ? Number(next) : audio.duration;

        if (time >= start && time < end && i !== currentIndex) {
            activateLine(i, start, end);
            break;
        }
    }
});

/* ---------- ACTIVATE LINE + KARAOKE ---------- */
function activateLine(index, start, end) {
    // Cleanup previous line
    if (currentIndex !== -1) {
        lines[currentIndex].classList.remove("active");
        resetWords(lines[currentIndex]);
    }

    // Stop previous karaoke listener
    if (karaokeListener) {
        audio.removeEventListener("timeupdate", karaokeListener);
        karaokeListener = null;
    }

    const line = lines[index];
    line.classList.add("active");
    currentIndex = index;

    lyricsContainer.scrollTo({
        top:
            line.offsetTop -
            lyricsContainer.clientHeight / 2 +
            line.clientHeight / 2,
        behavior: "smooth"
    });

    startKaraoke(line, start, end);
}


/* ---------- KARAOKE WORD FILL ---------- */
function startKaraoke(line, start, end) {
    const spans = [...line.querySelectorAll("span")];
    if (!spans.length) return;

    const duration = Math.max(end - start, 1.0);

    // Remove old listener if any
    if (karaokeListener) {
        audio.removeEventListener("timeupdate", karaokeListener);
        karaokeListener = null;
    }

    karaokeListener = () => {
        const t = audio.currentTime + LYRIC_OFFSET;
        if (t < start) return;

        const progress = Math.min(Math.max((t - start) / duration, 1), 3);
        const filledCount = Math.ceil(progress * spans.length);

        spans.forEach((span, i) => {
            span.classList.toggle("filled", i < filledCount);
        });

        if (progress >= 1) {
            spans.forEach(span => span.classList.add("filled"));
            audio.removeEventListener("timeupdate", karaokeListener);
            karaokeListener = null;
        }
    };

    audio.addEventListener("timeupdate", karaokeListener);
}



function countSyllables(word) {
    word = word.toLowerCase();
    const matches = word.match(/[aeiou]+/g);
    return matches ? matches.length : 1;
}

/* ---------- CLICK LYRIC → SEEK ---------- */
lines.forEach((line, index) => {
    line.addEventListener("click", () => {
        const start = Number(line.dataset.time);
        if (isNaN(start)) return;

        const next = lines[index + 1]?.dataset.time;
        const end = next ? Number(next) : audio.duration;

        audio.currentTime = start;
        activateLine(index, start, end);
    });
});

/* ---------- ONE-PASS TIMESTAMP RECORDER ---------- */
document.addEventListener("keydown", e => {
    if (e.key.toLowerCase() === "t") {
        const time = audio.currentTime.toFixed(2);
        const text = lines[recorded.length]?.innerText.trim();
        if (!text) return;

        recorded.push({ time, text });
        console.log(`Captured: ${time} → ${text}`);
    }

    if (e.key.toLowerCase() === "e") {
        console.log("=== FINAL TIMESTAMPED HTML ===");
        recorded.forEach(l =>
            console.log(`<p data-time="${l.time}">${l.text}</p>`)
        );
    }
});

/* ---------- RESET ---------- */
audio.addEventListener("ended", () => {
    playBtn.textContent = "▶";
    if (currentIndex !== -1) {
        lines[currentIndex].classList.remove("active");
        resetWords(lines[currentIndex]);
        currentIndex = -1;
    }
});
