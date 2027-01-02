// Renderowanie filmu bez okna i bez głośników (pomysł autora, 4.12.2026: nagrania na kanał YouTube).
//
//   node tools/render.mjs --psr B0329 --min 1  → folder renders/B0329-marble-<data>/ z plikami:
//     B0329-marble.webm albo .mp4 z systemowym ffmpeg (film do wgrania), B0329-marble.wav (sam dźwięk), opis.txt (tytuł i opis na YouTube),
//     miniatura.jpg (klatka na miniaturkę)
//   opcje: --fps 30  --size 1920x1080  --style marble  --out renders  --thumb 20 (sekunda miniaturki)  --site adres  --cover (okładka: Flight jaśniej)  --jasno 1.6 (film: Flight jaśniej)  --thumb-dane (miniatura z napisami, podgląd)  --cover-text (i z napisem)
//
// Jak to działa:
// 1. Ta sama aplikacja w niewidocznej przeglądarce (Google Chrome bez okna; Chromium z Playwrighta nie dekoduje próbek m4a).
// 2. Dźwięk „bez pośpiechu”: silnik gra do Tone.OfflineContext, więc komputer liczy tyle, ile potrzebuje, i żadne
//    spóźnienie nie zamieni się w trzask. Wynik: WAV 48 kHz.
// 3. Obraz klatka po klatce w sztucznym czasie: zdarzenia, które silnik wysyła do obrazu (Tone.Draw: bit, błysk, nuta,
//    akord), są zapisane w czasie liczenia dźwięku i odtwarzane dokładnie w swoich chwilach, więc obraz idzie równo z muzyką.
// 4. ffmpeg z Playwrighta koduje obraz do VP9. Nie ma w nim kodera dźwięku, więc gotowy dźwięk przechodzi przez
//    MediaRecorder (Opus) w tej samej przeglądarce; samo odtwarzanie gotowego pliku nie obciąża komputera.
// 5. Sklejenie w WebM (VP9 + Opus), który YouTube przyjmuje.
// Dane (autor, 6.12.2026: „nie może być tak, że w kółko gramy to samo”): prawdziwe pomiary NOAA minuta po minucie,
// jak na stronie na żywo. Renderer pobiera ostatnią dobę (wiatr, gęstość, Bz, By, Kp, rozbłyski) i domyślnie nagrywa
// ostatnie N minut, tak że koniec filmu to ostatni pomiar; --from 2026-12-06T13:00 (UTC) wybiera inny początek.
// Pobrane dane zapisują się obok filmu (dane.json); --data ścieżka/dane.json nagrywa z nich jeszcze raz (przeszłe dane).
// Co minutę czasu muzyki aplikacja dostaje kolejny pomiar tak jak przy pobraniu na żywo (melodia z ostatnich 16 minut
// wiatru, gęstość z 30 minut, rozbłysk przy nowej klasie). Bez danych NOAA: zapis z 18.10.
import { chromium } from "playwright";
import http from "http";
import fs from "fs";
import os from "os";
import path from "path";
import { spawn, spawnSync } from "child_process";
import { fileURLToPath } from "url";

const ROOT = process.env.PFM_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const PSR = arg("psr", "B0329"), MIN = parseFloat(arg("min", "1")), FPS = parseInt(arg("fps", "30"), 10), STYLE = arg("style", "marble");
const [VW, VH] = arg("size", "1920x1080").split("x").map(Number);
const OUT = path.resolve(arg("out", path.join(ROOT, "renders")));
const DUR = Math.round(MIN * 60);
const AUDIO_ONLY = process.argv.includes("--audio-only"), MUTE = arg("mute", "").split(",").filter(Boolean); // do szukania stuków: sam WAV, wybrane warstwy wyciszone
// --solo Stopa: gra tylko ta warstwa (lub kilka po przecinku), reszta, także wspólne, wyciszona (intro filmów, 26.12.2026).
const SOLO = arg("solo", "").split(",").filter(Boolean);
// --nuty Bas: nuty tych warstw zapisane w zdarzenia.json jako [czas, "nuta", [warstwa, nazwa]] (nazwy jak w panelu aplikacji, bez
// oktawy), dla napisów Shorta z prawdziwymi nutami (autor, 2.01.2027). Dźwięku nie zmienia.
const NUTY = arg("nuty", "").split(",").filter(Boolean);
const LUFS = arg("lufs", "-14"); // głośność całego nagrania jak w YouTube (−14 LUFS); --lufs off = surowy wynik silnika
const KEEP = parseInt(arg("keep", "0"), 10);
// Dane na ekranie (projekt autora z Figmy, 10.12.2026, docs/research/Youtube _test): pulsar na dole po lewej, pomiary na dole
// po prawej, źródło u góry po prawej, JetBrains Mono 22 px przy 1080. --clean: film bez napisów, jak dawniej.
const GENRE = arg("genre", "").replace(/_/g, " "); // nazwa gatunku na filmie zamiast tej z aplikacji (autor, 10.12.2026: J0437 jako „Experimental Ambient”); podkreślnik = spacja
const TOUR = process.argv.includes("--tour");
const BRIGHT = parseFloat(arg("jasno", "1")) || 1; // Lot: jaśniejsze i grubsze gwiazdy na filmie (autor, 11.12.2026: „za ciemno”) // Lot: kamera zwiedza niebo wokół pulsara (js/visual/flight.js)
const OVERLAY = !process.argv.includes("--clean") && !process.argv.includes("--cover"); // okładka zawsze bez napisów
// --part i/n: tylko i-ty z n kawałków obrazu (chmura liczy kawałki równolegle, potem je skleja). Każdy kawałek liczy cały
// dźwięk z tym samym ziarnem losowania i tymi samymi danymi (--data), więc zdarzenia obrazu są wszędzie te same; obraz przed
// swoim kawałkiem przewija bez rysowania (stan stylu, kolory, bity), żeby na łączeniu nie było skoku.
const [PART, PARTS] = arg("part", "0/1").split("/").map(Number);
// --events plik: zdarzenia obrazu z wcześniej policzonego dźwięku (zdarzenia.json), bez liczenia dźwięku drugi raz.
const EVENTS = arg("events", ""); // co która klatka zapisać jako JPEG do podglądu (0 = żadna)
const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const DIR = path.join(OUT, arg("name", `${PSR}-${STYLE}-${stamp}`)), base = path.join(DIR, `${PSR}-${STYLE}`);
fs.mkdirSync(DIR, { recursive: true });
// Napisy z danymi dopiero od tej sekundy filmu, z wejściem 0,6 s (autor, 26.12.2026: „dane dopiero po zniknięciu #3”, czyli po
// trzecim zdaniu intro, które wpisuje się na obraz; tools/intro.py, #3 znika ok. 4,4 s po pierwszym błysku). 0 = od początku.
const DANE_OD = parseFloat(arg("dane-od", "0")) || 0;
const SITE = arg("site", "dgrochowicki.github.io/PulsarFM"); // po zakupie domeny: psrfm.com
const THUMB = parseFloat(arg("thumb", String(Math.min(20, DUR / 3)))); // od tej sekundy miniaturka czeka na bit albo błysk

function findFfmpeg() {
  if (process.env.FFMPEG) return process.env.FFMPEG;
  const dir = path.join(os.homedir(), "Library/Caches/ms-playwright");
  const hit = fs.existsSync(dir) && fs.readdirSync(dir).filter((d) => d.startsWith("ffmpeg-")).sort().reverse()
    .map((d) => path.join(dir, d, "ffmpeg-mac")).find((f) => fs.existsSync(f));
  if (!hit) throw new Error("Brak ffmpeg (ustaw FFMPEG=ścieżka albo zainstaluj Playwright).");
  return hit;
}
const FF = findFfmpeg();
// ffmpeg z koderem Opus (systemowy, np. w chmurze GitHuba): dźwięk do filmu wprost z WAV. ffmpeg z Playwrighta go nie ma,
// wtedy Opus przez MediaRecorder w przeglądarce (trwa tyle, ile film).
const ENC = spawnSync(FF, ["-hide_banner", "-encoders"], { encoding: "utf8" }).stdout || "";
const FF_OPUS = /libopus/.test(ENC);
// Z systemowym ffmpeg (chmura): film MP4 w H.264 i AAC, koduje się kilka razy szybciej niż VP9, YouTube przyjmuje najchętniej.
const MP4 = /libx264/.test(ENC) && FF_OPUS;
const CRF = arg("crf", MP4 ? "18" : "20");
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---------- Dane NOAA minuta po minucie ----------
const DATA = arg("data", ""), FROM = arg("from", "");
async function fetchNoaa() {
  const get = async (u) => { try { const r = await fetch("https://services.swpc.noaa.gov" + u); return r.ok ? await r.json() : null; } catch { return null; } };
  const [wind, mag, kp, xr] = await Promise.all(["/json/rtsw/rtsw_wind_1m.json", "/json/rtsw/rtsw_mag_1m.json",
    "/products/noaa-planetary-k-index.json", "/json/goes/primary/xrays-1-day.json"].map(get));
  if (!wind || !mag) return null;
  const tm = (t) => String(t).replace(" ", "T").slice(0, 16);
  return {
    fetched: new Date().toISOString(),
    wind: wind.filter((r) => r.active && r.proton_speed != null).map((r) => ({ t: tm(r.time_tag), wind: +r.proton_speed, dens: r.proton_density == null ? null : +r.proton_density, temp: +r.proton_temperature, src: r.source })),
    mag: mag.filter((r) => r.active && r.bz_gsm != null).map((r) => ({ t: tm(r.time_tag), bz: +r.bz_gsm, by: +r.by_gsm || 0 })),
    kp: (kp || []).filter((r) => !Array.isArray(r) || r[0] !== "time_tag").map((r) => ({ t: tm(r.time_tag ?? r[0]), kp: +(r.Kp ?? r[1]) })),
    xray: (xr || []).filter((r) => r.energy === "0.1-0.8nm" && r.flux > 0).map((r) => ({ t: tm(r.time_tag), flux: +r.flux })),
  };
}
// Oś czasu: 30 minut przed nagraniem (ogon melodii i gęstości) i każda minuta nagrania; brakujący pomiar = poprzedni.
const XCLASS = [1e-8, 1e-7, 1e-6, 1e-5, 1e-4];
const xlevel = (f) => { let l = -1; XCLASS.forEach((v, i) => { if (f >= v) l = i; }); return Math.max(0, l); };
function timeline(raw) {
  const byT = (a) => [...a].sort((x, y) => (x.t < y.t ? -1 : 1));
  const W = byT(raw.wind), M = byT(raw.mag), K = byT(raw.kp), X = byT(raw.xray);
  if (W.length < 40) return null;
  const ms = (t) => Date.parse(t + ":00Z"), iso = (v) => new Date(v).toISOString().slice(0, 16);
  const mins = Math.ceil(DUR / 60) + 1, first = ms(W[0].t) + 30 * 60e3, last = ms(W[W.length - 1].t);
  let start = FROM ? ms(FROM.slice(0, 16)) : last - (mins - 1) * 60e3;
  start = Math.max(first, Math.min(start, last - (mins - 1) * 60e3));
  if (start < first) return null;
  const at = (arr, t) => { let r = null; for (const x of arr) { if (x.t <= t) r = x; else break; } return r; };
  const rows = [];
  for (let k = -30; k < mins; k++) {
    const t = iso(start + k * 60e3), w = at(W, t), m = at(M, t), kp = at(K, t), xs = X.filter((x) => x.t <= t), x = xs[xs.length - 1];
    const prevDens = rows.length ? rows[rows.length - 1].dens : 4;
    const row = { t, wind: w ? w.wind : 420, dens: w && w.dens != null ? w.dens : prevDens, temp: w ? w.temp : NaN, src: w ? w.src : "",
      bz: m ? m.bz : 0, by: m ? m.by : 0, kp: kp ? kp.kp : 2 };
    if (x) {
      // Nowy rozbłysk jak na stronie: od klasy C i wyżej niż wszystko z poprzednich 3 godzin.
      const lv = xlevel(x.flux), from = new Date(ms(x.t) - 3 * 3600e3).toISOString().slice(0, 16);
      row.xray = x.flux; row.xrayTag = x.t; row.flareLevel = lv >= 2 && xs.slice(0, -1).filter((r) => r.t >= from).every((r) => xlevel(r.flux) < lv) ? lv : 0;
    }
    rows.push(row);
  }
  return rows;
}
const RAW = DATA ? JSON.parse(fs.readFileSync(DATA, "utf8")) : await fetchNoaa();
const TL = RAW ? timeline(RAW) : null;
if (RAW) fs.writeFileSync(path.join(DIR, "dane.json"), JSON.stringify(RAW));
if (!TL) console.log("Brak danych NOAA na tyle minut: nagranie gra zapis z 18.10.");

// Serwer plików aplikacji.
const types = { js: "text/javascript", css: "text/css", html: "text/html", json: "application/json", svg: "image/svg+xml", m4a: "audio/mp4", png: "image/png" };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": types[u.split(".").pop()] || "application/octet-stream" }); r.end(d); });
}).listen(0);
const PORT = srv.address().port;

// --cpu: WebGL liczony na procesorze (SwiftShader): wolniej, ale bez błędów karty graficznej.
const gpuArgs = process.argv.includes("--cpu") || process.platform === "linux" ? ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] : [];
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio", ...gpuArgs] });
const page = await browser.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
page.on("pageerror", (e) => console.log("BŁĄD STRONY:", e.message));
// --seed N: powtarzalne losowanie (ten sam utwór przy tych samych danych), np. do porównań.
const SEED = parseInt(arg("seed", PARTS > 1 ? "1" : "0"), 10);
await page.addInitScript((seed) => {
  window.__reseed = (sd) => { let x = sd >>> 0; Math.random = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); };
  if (seed) window.__reseed(seed);
  // Przewijanie obrazu bez rysowania (--part): rysowanie pominięte, cała reszta stylu liczy się normalnie.
  window.__nodraw = false;
  const skip = (proto, names) => names.forEach((n) => { const f = proto && proto[n]; if (f) proto[n] = function (...a) { if (window.__nodraw) return; return f.apply(this, a); }; });
  skip(window.WebGLRenderingContext && WebGLRenderingContext.prototype, ["drawArrays", "drawElements", "clear"]);
  skip(window.WebGL2RenderingContext && WebGL2RenderingContext.prototype, ["drawArrays", "drawElements", "clear"]);
  skip(CanvasRenderingContext2D.prototype, ["drawImage", "fillRect", "fill", "stroke", "fillText", "strokeText", "putImageData", "clearRect", "strokeRect"]);
}, SEED);
await page.addInitScript(() => {
  localStorage.setItem("pfm.seen", "1");
  // Tone.Transport, Tone.Draw i Tone.Destination są w Tone 14 przypięte do pierwszego kontekstu. Pośrednik podaje te
  // z bieżącego kontekstu (offline), a Tone.Draw w czasie nagrania zapisuje zdarzenia obrazu zamiast je wykonywać.
  window.__events = []; window.__rec = false;
  const recDraw = { schedule(fn, t) { window.__events.push([t, fn]); return this; }, cancel() { return this; } };
  let real = null, proxy = null;
  Object.defineProperty(window, "Tone", {
    configurable: true,
    get: () => proxy,
    set(v) {
      real = v;
      proxy = new Proxy(v, { get(t, k) {
        if (k === "Transport") return t.getContext().transport;
        if (k === "Draw") return window.__rec ? recDraw : t.getContext().draw;
        if (k === "Destination") return t.getContext().destination;
        if (k === "context") return t.getContext();
        if (k === "start" && window.__rec) return async () => {};
        return Reflect.get(t, k);
      } });
    },
  });
});
await page.route(/noaa\.gov/, (r) => r.abort()); // dane podaje renderer
// PFM_QUERY (np. "?dev"): render wersji pod ?dev, do sprawdzenia szkicu w chmurze (13.12.2026, Cymatyka 2).
await page.goto(`http://localhost:${PORT}/${process.env.PFM_QUERY || ""}`);
await page.waitForFunction(() => typeof mode !== "undefined" && onRecording(), null, { timeout: 20000 }).catch(() => {});
const info = await page.evaluate(([id, style, genre]) => {
  window.__applyLive = applyLive; clearInterval(liveTimer);
  window.applyLive = () => {}; // dane podaje renderer, minuta po minucie
  window.frame = () => {};     // pętla klatek aplikacji stoi, klatki rysuje render
  const p = PULSARS.find((x) => x.id === id);
  if (!p) throw new Error("Nie ma pulsara " + id);
  selectPulsar(p);
  vis.style = style;
  const live = mode === "live" && liveOK && lastLive, g = GENRES[p.genre], f = psrFacts(p);
  return {
    name: p.name, title: psrTitle(p), aka: p.name.includes(p.short) ? "" : p.name, desc: p.desc, genre: genre || g.label,
    tempo: g.flashes ? `flashes ${fmt(1 / p.P, 1)} times a second` : `${f.bpm} BPM, one beat per flash`,
    flashes: !!g.flashes, rate: fmt(1 / p.P, 1), bpm: f.bpm,
    per: f.per, dist: lightYears(p.dist), live: !!live, mode,
    time: live ? lastLive.time.toISOString() : null, craft: live ? lastLive.src : "",
    wind: target.wind, dens: target.dens, bz: target.bz, kp: target.kp, xray: live && target.xray ? xrayClass(target.xray).letter : "",
  };
}, [PSR, STYLE, GENRE]);
if (TL) {
  const rec = TL.slice(30), v = (k) => rec.map((r) => r[k]).filter(Number.isFinite), lo = (k) => Math.min(...v(k)), hi = (k) => Math.max(...v(k));
  const flares = rec.filter((r) => r.flareLevel >= 2);
  Object.assign(info, { live: true, time: rec[0].t, end: rec[rec.length - 1].t, craft: ({ SOLAR1: "SOLAR-1" })[rec[rec.length - 1].src] || rec[rec.length - 1].src,
    wind: [lo("wind"), hi("wind")], dens: [lo("dens"), hi("dens")], bz: [lo("bz"), hi("bz")], kp: hi("kp"),
    xray: flares.map((r) => `${"ABCMX"[r.flareLevel]} at ${r.t.slice(11)} UTC`).join(", ") });
}
log(`${info.name}, ${STYLE}, ${DUR} s, ${VW}×${VH} ${FPS} kl./s; dane: ${TL ? `NOAA ${info.time}–${info.end} UTC, wiatr ${Math.round(info.wind[0])}–${Math.round(info.wind[1])} km/s` : "zapis z 18.10"}`);

// Opis na YouTube: tylko to, co naprawdę zmierzono w chwili nagrania (dane stoją przez całe nagranie).
function description(i) {
  // Schemat opisu od autora (9.12.2026, film B0809+74): bez linku i tagów, myślnik półpauza, godziny z kropką (10.26–11.26).
  const n = (v, d = 0) => v.toFixed(d).replace("-", "−");
  const hm = (t) => t.slice(11, 16).replace(":", ".");
  const when = i.live ? `${i.time.slice(0, 10)}, ${hm(i.time)}–${hm(i.end)} UTC` : "";
  const r = (a, d = 0) => a[0].toFixed(d) === a[1].toFixed(d) ? n(a[0], d) : a[0] < 0 ? `${n(a[0], d)} to ${n(a[1], d)}` : `${n(a[0], d)}–${n(a[1], d)}`;
  const bz = i.live && i.bz[0] < -2 ? " – when it turned south, the music turned darker" : "";
  const tags = ["#pulsar", "#spaceweather", "#" + i.genre.toLowerCase().replace(/[^a-z]/g, ""), "#generativemusic", "#spacemusic"];
  const pulse = i.flashes ? `${i.title} sets the tone: ${i.rate} flashes a second, one turn every ${i.per}.` : `${i.title} sets the pulse: ${i.bpm} BPM, one beat per flash, one turn every ${i.per}.`;
  return [
    `${i.title} · ${i.genre} · music played by the Sun and the pulsar`,
    "",
    "----- opis -----",
    "",
    `Music written live by the solar wind and a pulsar ${i.dist.replace(/^about /, "")} away. No AI, nothing pre-composed – only real data.`,
    "",
    pulse,
    // Obrót jest już w zdaniu wyżej (jak w opisie autora). Zdanie kończy kropka przed spacją: „3.8 million” to nie koniec
    // (26.12.2026, B0626: wychodziło „Geminga.8 million years old”). Gdy dalej jest wiek albo inny fakt („, and is…”), zostaje.
    i.desc.replace(/\s*It turns .*?, and (is|has)\b/, " It $1").replace(/\s*It turns .*?\.(?=\s|$)/, ""),
    "",
    "Space weather during this recording",
    ...(i.live ? [
      `${when}, measured by ${i.craft || "the NOAA spacecraft"} at L1, 1.5 million km towards the Sun:`,
      `• Solar wind: ${r(i.wind)} km/s, ${r(i.dens, 1)} protons/cm³`,
      `• Magnetic field Bz: ${r(i.bz, 1)} nT${bz}`,
      `• Kp index: up to ${n(i.kp, 1)}`,
      ...(i.xray ? [`• Solar flares: ${i.xray}`] : []),
    ] : ["NOAA measurements recorded on 18 October 2026:", `• Solar wind: ${n(i.wind)} km/s, ${n(i.dens, 1)} protons/cm³`, `• Magnetic field Bz: ${n(i.bz, 1)} nT`, `• Kp index: ${n(i.kp, 1)}`]),
    "",
    "How it works",
    "Changes in solar wind speed write the melody, its density sets how much is going on, and the magnetic field sets the mood. The music follows every new measurement, minute by minute. Nothing is composed in advance and nothing is AI-generated: the music follows fixed rules, and the data comes from NOAA and the ATNF Pulsar Catalogue.",
    "",
    "Support the project: https://buymeacoffee.com/deque", // autor, 24.12.2026
    "",
    tags.join(" "), // hasztagi zostają (autor, 9.12.2026: „ułatwią mi pracę”); link do strony jeszcze nie
    "",
  ].join("\n");
}
fs.writeFileSync(path.join(DIR, "opis.txt"), description(info));

// ---------- 1. Dźwięk offline ----------
let audio = null;
if (!EVENTS) {
log("dźwięk: liczenie…");
audio = await page.evaluate(async ([dur, mute, lufs, tl, seed, nuty]) => {
  window.__rec = true;
  if (seed) window.__reseed(seed); // to samo losowanie w każdym kawałku
  // Kontekst przeglądarki bez pośrednika (standardized-audio-context): tylko on ma suspend(), potrzebne do liczenia po kawałku.
  const native = new OfflineAudioContext(2, Math.ceil(dur * 48000), 48000);
  const ctx = new Tone.OfflineContext(native);
  Tone.setContext(ctx);
  // Zegar ścienny silnika (np. odstęp dropów z Bz) idzie czasem muzyki, nie czasem liczenia.
  const realNow = Date.now, t0ms = tl ? Date.parse(tl[30].t + ":00Z") : realNow();
  Date.now = () => t0ms + ctx.currentTime * 1000;
  // Minuta k nagrania: to samo, co robi strona po pobraniu nowego pomiaru (fetchLive + applyLive).
  window.__fed = 0;
  const feed = (k, time) => {
    if (!tl) return;
    window.__fed++;
    const i = 30 + Math.min(k, tl.length - 31), row = tl[i];
    windTail = tl.slice(i - 16, i + 1).map((r) => r.wind);
    densTail = tl.slice(i - 30, i + 1).map((r) => r.dens);
    mode = "live"; liveOK = true; lastOkAt = Date.now();
    lastLive = { ...row, time: new Date(row.t + ":00Z"), src: row.src };
    if (time != null) { const f = () => {}; f.data = { wind: row.wind, dens: row.dens, bz: row.bz, by: row.by, kp: row.kp, xray: row.xray ?? null }; window.__events.push([time, f]); }
    window.__applyLive(row);
    // Nazwy nut melodii z tego pomiaru (te same co w panelu aplikacji) dla napisów na filmie.
    const mel = windMelody();
    window.__events.push([time ?? 0, Object.assign(() => {}, { ov: { mel: mel ? mel.map((d) => (d == null ? null : melNoteName(d))) : null } })]);
  };
  // Rozbłysk: dźwięk od razu, obraz w swojej chwili.
  const realFlare = vis.flare.bind(vis);
  vis.flare = (lv) => window.__events.push([Tone.now(), () => vis.flare(lv)]);
  feed(0, 0);
  Object.assign(cur, { wind: target.wind, dens: target.dens, bz: target.bz, by: target.by, kp: target.kp });
  await initAudio();
  await Tone.loaded();
  stepCount = 0; schedulePulse(); A.master.volume.value = 0; playing = true;
  if (tl) {
    let k = 0;
    Tone.Transport.scheduleRepeat((time) => feed(++k, time), 60, 60);
    // Wartości dochodzą płynnie jak na stronie (stepData: 1,2 na sekundę), co ćwierć sekundy.
    Tone.Transport.scheduleRepeat(() => { for (const key of ["wind", "dens", "bz", "by", "kp"]) cur[key] = lerp(cur[key], target[key], 0.26); }, 0.25, 0);
  }
  const solo = mute[0] === "__solo__";
  for (const [key, name, node] of layerEntries()) if (solo ? !mute.includes(name) : mute.includes(name)) node.output.volume.value = -Infinity;
  for (const [, name, node] of layerEntries()) {
    if (!nuty.includes(name) || typeof node.triggerAttackRelease !== "function") continue;
    const orig = node.triggerAttackRelease.bind(node);
    node.triggerAttackRelease = (n, d, t, v) => {
      for (const x of [].concat(n)) {
        const midi = Math.round(Tone.Frequency(x).toMidi());
        window.__events.push([t ?? Tone.now(), Object.assign(() => {}, { lay: [name, FLAT_NAMES[((midi % 12) + 12) % 12]] })]);
      }
      return orig(n, d, t, v);
    };
  }
  Tone.Transport.start(0);
  const t0 = performance.now();
  // Liczenie po kawałku (7.12.2026). ctx.render() Tone najpierw planuje nuty całego nagrania, a dopiero potem przeglądarka liczy
  // dźwięk; wszystkie przyszłe nuty (tysiące węzłów) wiszą wtedy w grafie i każdy ułamek sekundy przegląda je wszystkie, więc czas
  // rośnie z kwadratem długości (pomiar: 2 min dźwięku = 15 min liczenia, godzina nie skończyła się w 5 h). Tu zegar Tone idzie
  // tylko o pół sekundy przed liczeniem: przeglądarka zatrzymuje się co sekundę (suspend), zegar planuje następną, liczenie rusza dalej.
  await ctx.workletsAreReady();
  const Q = 128 / 48000, LEAD = 0.5;
  let clockMs = 0;
  const advance = (until) => {
    const a = performance.now();
    while (ctx._currentTime < until && ctx._duration - ctx._currentTime >= 0) { ctx.emit("tick"); ctx._currentTime += Q; }
    clockMs += performance.now() - a;
  };
  advance(1 + LEAD);
  for (let s = 1; s < dur; s++) native.suspend(s).then(() => { advance(s + 1 + LEAD); native.resume(); });
  const buf = await native.startRendering();
  const t2 = performance.now();
  window.__phases = { clock: clockMs / 1000, native: (t2 - t0 - clockMs) / 1000, vis: document.visibilityState };
  window.__rec = false; Date.now = realNow; vis.flare = realFlare;
  // Obraz zaczyna od pierwszej minuty (po liczeniu dźwięku w target została ostatnia).
  if (tl) { const r0 = tl[30], v0 = { wind: r0.wind, dens: r0.dens, bz: r0.bz, by: r0.by, kp: r0.kp }; Object.assign(target, v0, { xray: r0.xray ?? null }); Object.assign(cur, v0); }
  window.__events.sort((a, b) => a[0] - b[0]);
  // Zdarzenia obrazu jako dane (do pliku i dla kawałków obrazu): które wywołanie vis, z czym, kiedy; nowe dane jako „data”.
  const names = ["beat", "cut", "mel", "pulse", "note", "chord", "flare"], keep = {}, list = [];
  let at = 0;
  for (const n of names) { keep[n] = vis[n]; vis[n] = (...a) => list.push([at, n, a]); }
  const uiMel = UI.mel; UI.mel = (i, name) => list.push([at, "uimel", [i, name]]); // zapalenie nuty melodii (napisy na filmie)
  for (const [t, fn] of window.__events) { at = t; if (fn.data) list.push([t, "data", [fn.data]]); else if (fn.ov) list.push([t, "ov", [fn.ov]]); else if (fn.lay) list.push([t, "nuta", fn.lay]); else try { fn(); } catch (e) {} }
  Object.assign(vis, keep); UI.mel = uiMel;
  window.__ev = list;
  // Przeplecione próbki 16-bit do pobrania kawałkami (WAV) i do odtworzenia przez MediaRecorder (Opus).
  window.__buf = buf;
  const L = buf.getChannelData(0), R = buf.getChannelData(1), pcm = new Int16Array(L.length * 2);
  const loud = { before: loudness(L, R) };
  if (lufs !== "off" && Number.isFinite(loud.before)) { gainLimit(L, R, Math.pow(10, (parseFloat(lufs) - loud.before) / 20)); loud.after = loudness(L, R); }
  let peak = 0;
  for (let i = 0; i < L.length; i++) {
    const l = Math.max(-1, Math.min(1, L[i])), r = Math.max(-1, Math.min(1, R[i]));
    peak = Math.max(peak, Math.abs(l), Math.abs(r));
    pcm[2 * i] = l * 32767; pcm[2 * i + 1] = r * 32767;
  }
  window.__pcm = new Uint8Array(pcm.buffer);
  return { fed: window.__fed, bytes: window.__pcm.length, secs: (performance.now() - t0) / 1000, events: window.__events.length, peak, loud, phases: { ...window.__phases, post: (performance.now() - t2) / 1000 } };

  // Głośność wg ITU-R BS.1770 (LUFS): filtr K (półka + górnoprzepustowy, współczynniki dla 48 kHz), bloki 400 ms co 100 ms, bramki −70 i −10 LU.
  function loudness(L, R) {
    const ms = [L, R].map((x) => {
      const y = new Float32Array(x.length); let a1 = 0, a2 = 0, b1 = 0, b2 = 0, c1 = 0, c2 = 0, d1 = 0, d2 = 0;
      for (let i = 0; i < x.length; i++) {
        const v = 1.53512485958697 * x[i] - 2.69169618940638 * a1 + 1.19839281085285 * a2 + 1.69065929318241 * b1 - 0.73248077421585 * b2;
        a2 = a1; a1 = x[i]; b2 = b1; b1 = v;
        const w = v - 2 * c1 + c2 + 1.99004745483398 * d1 - 0.99007225036621 * d2;
        c2 = c1; c1 = v; d2 = d1; d1 = w; y[i] = w * w;
      }
      return y;
    });
    const blk = 19200, hop = 4800, z = [];
    for (let s = 0; s + blk <= L.length; s += hop) { let e = 0; for (let i = s; i < s + blk; i++) e += ms[0][i] + ms[1][i]; z.push(e / blk); }
    const lk = (e) => -0.691 + 10 * Math.log10(e), mean = (a) => a.reduce((p, q) => p + q, 0) / a.length;
    const g1 = z.filter((e) => lk(e) > -70); if (!g1.length) return -Infinity;
    const g2 = g1.filter((e) => lk(e) > lk(mean(g1)) - 10);
    return lk(mean(g2));
  }
  // Wzmocnienie i ogranicznik z wyprzedzeniem 5 ms (szczyt −1 dBFS), wspólny dla obu kanałów, powrót 150 ms.
  function gainLimit(L, R, gain) {
    const n = L.length, W = 240, ceil = Math.pow(10, -1 / 20), need = new Float32Array(n);
    for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(L[i]), Math.abs(R[i])) * gain; need[i] = p > ceil ? ceil / p : 1; }
    const mn = new Float32Array(n), q = []; // minimum z okna [i, i+W) (kolejka monotoniczna)
    for (let i = n - 1; i >= 0; i--) {
      while (q.length && need[q[q.length - 1]] >= need[i]) q.pop();
      q.push(i); if (q[0] >= i + W) q.shift();
      mn[i] = need[q[0]];
    }
    const rel = Math.exp(-1 / (0.15 * 48000)); let sum = 0, g = 1;
    for (let i = 0; i < n; i++) {
      sum += mn[i] - (i >= W ? mn[i - W] : 1); // średnia krocząca minimum: obwiednia schodzi płynnie przed szczytem
      const target = Math.min(mn[i], (sum + W) / W);
      g = target < g ? target : target + (g - target) * rel;
      L[i] *= gain * g; R[i] *= gain * g;
    }
  }
}, [DUR, SOLO.length ? ["__solo__", ...SOLO] : MUTE, LUFS, TL, SEED, NUTY]);
}
if (audio) log(`etapy dźwięku: zegar Tone ${audio.phases.clock.toFixed(1)} s, liczenie przeglądarki ${audio.phases.native.toFixed(1)} s, po liczeniu ${audio.phases.post.toFixed(1)} s (strona: ${audio.phases.vis})`);
if (audio) log(`dźwięk: ${audio.secs.toFixed(1)} s liczenia, szczyt ${(20 * Math.log10(audio.peak || 1e-9)).toFixed(1)} dBFS, głośność ${audio.loud.before.toFixed(1)}${audio.loud.after != null ? " → " + audio.loud.after.toFixed(1) : ""} LUFS, ${audio.events} zdarzeń obrazu, ${audio.fed} pomiarów NOAA`);

async function pull(name, total) {
  const parts = [];
  for (let off = 0; off < total; off += 4 << 20) {
    const b64 = await page.evaluate(([n, o]) => {
      const a = window[n].subarray(o, o + (4 << 20)); let s = "";
      for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000));
      return btoa(s);
    }, [name, off]);
    parts.push(Buffer.from(b64, "base64"));
  }
  return Buffer.concat(parts);
}
if (audio) {
fs.writeFileSync(path.join(DIR, "zdarzenia.json"), await page.evaluate(() => JSON.stringify(window.__ev)));
const pcm = await pull("__pcm", audio.bytes);
const hdr = Buffer.alloc(44);
hdr.write("RIFF", 0); hdr.writeUInt32LE(36 + pcm.length, 4); hdr.write("WAVEfmt ", 8); hdr.writeUInt32LE(16, 16);
hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(2, 22); hdr.writeUInt32LE(48000, 24); hdr.writeUInt32LE(48000 * 4, 28);
hdr.writeUInt16LE(4, 32); hdr.writeUInt16LE(16, 34); hdr.write("data", 36); hdr.writeUInt32LE(pcm.length, 40);
fs.writeFileSync(base + ".wav", Buffer.concat([hdr, pcm]));
log("dźwięk: zapisany", path.basename(base + ".wav"), "i zdarzenia obrazu");
} else {
  // Kawałek obrazu: zdarzenia z pliku, obraz zaczyna od pierwszej minuty danych.
  const ev = JSON.parse(fs.readFileSync(EVENTS, "utf8"));
  await page.evaluate((ev) => { window.__ev = ev; const d = ev.find((e) => e[1] === "data"); if (d) { Object.assign(target, d[2][0]); Object.assign(cur, d[2][0]); } }, ev);
  log(`obraz: ${ev.length} zdarzeń z ${path.basename(EVENTS)}`);
}
if (AUDIO_ONLY) { await browser.close(); srv.close(); process.exit(0); }
// --skret-z <psr> --skret-do <psr> --skret-po <s> [--skret-pierwsza]: Short z kilku stacji w Locie (tools/short_intro.py).
// Odcinek tej stacji liczony tak jak w short_intro.py (od pierwszego błysku po 1 s, u pierwszej od pierwszego błysku, do pierwszego
// błysku po <s>), a na jego brzegach kamera skręca do poprzedniego i następnego pulsara (js/visual/flight.js, fltWhip). Odcinek idzie
// do ciecie.json, short_intro.py tnie dokładnie tam.
// --skret-od <s>: odcinek od pierwszego błysku po tej chwili (domyślnie 1 s; szybkie stacje później, bo dźwięk narasta),
// --skret-przed <s>: odcinek zaczyna się tyle przed tym błyskiem (J2144: chwila ciszy i uderzenie), --skret-czas <s>: długość skrętu.
const WHIP_Z = arg("skret-z", ""), WHIP_DO = arg("skret-do", ""), WHIP_PO = parseFloat(arg("skret-po", "0")) || 0;
const WHIP_OD = parseFloat(arg("skret-od", "1")), WHIP_PRZED = parseFloat(arg("skret-przed", "0")) || 0, WHIP_D = parseFloat(arg("skret-czas", "0.8")) || 0.8;
if (WHIP_Z || WHIP_DO) {
  const cut = await page.evaluate(([z, nx, po, first, od, przed, dd]) => {
    const dir = (id) => { if (!id) return null; const p = PULSARS.find((x) => x.id === id); if (!p) throw new Error("Nie ma pulsara " + id); return [p.ra, p.dec]; };
    let fl = window.__ev.filter((e) => e[1] === "pulse").map((e) => e[0]).sort((x, y) => x - y);
    if (!fl.length) fl = window.__ev.filter((e) => e[1] === "beat" || e[1] === "cut").map((e) => e[0]).sort((x, y) => x - y);
    const a = Math.max(0, (first && fl.length ? fl[0] : (fl.find((x) => x >= od) ?? od)) - przed);
    let b = fl.find((x) => x >= a + po) ?? a + po;
    if (b - (a + po) > 1.0) b = a + po;
    window.__fltWhip = { z: dir(z), do: dir(nx), zid: z, doid: nx, a, b, d: dd };
    return { a, b };
  }, [WHIP_Z, WHIP_DO, WHIP_PO, process.argv.includes("--skret-pierwsza"), WHIP_OD, WHIP_PRZED, WHIP_D]);
  fs.writeFileSync(path.join(DIR, "ciecie.json"), JSON.stringify(cut));
  log(`skręt kamery: odcinek ${cut.a.toFixed(3)}–${cut.b.toFixed(3)} s, z ${WHIP_Z || "-"} do ${WHIP_DO || "-"}`);
}
// --pulsar: w Locie pulsar na środku, błyska w swoim rytmie (Short „odległość”, autor 30.12.2026); js/visual/flight.js, fltPulsars.
if (process.argv.includes("--pulsar")) await page.evaluate(() => { window.__fltPsr = true; window.__fltCyOff = innerHeight > innerWidth ? 100 / 1920 : 0; });
const GLOW_MAG = parseFloat(arg("poswiata", "0")) || 0; // Lot: poświata tylko na gwiazdach jaśniejszych niż ta wielkość
if (GLOW_MAG) await page.evaluate((m) => { window.__fltGlowMag = m; }, GLOW_MAG);

// ---------- 2. Opus przez MediaRecorder (w tle, równolegle z obrazem), gdy ffmpeg nie ma kodera Opus ----------
if (!FF_OPUS && !EVENTS) await page.evaluate(() => {
  const buf = window.__buf, ac = new AudioContext({ sampleRate: 48000 });
  const b = ac.createBuffer(2, buf.length, 48000);
  b.copyToChannel(buf.getChannelData(0), 0); b.copyToChannel(buf.getChannelData(1), 1);
  const src = ac.createBufferSource(); src.buffer = b;
  const dest = ac.createMediaStreamDestination(); src.connect(dest);
  const rec = new MediaRecorder(dest.stream, { mimeType: "audio/webm;codecs=opus", audioBitsPerSecond: 256000 });
  const chunks = [];
  rec.ondataavailable = (e) => chunks.push(e.data);
  window.__opusDone = new Promise((res) => { rec.onstop = async () => { window.__opus = new Uint8Array(await new Blob(chunks).arrayBuffer()); res(window.__opus.length); }; });
  src.onended = () => setTimeout(() => rec.stop(), 300);
  ac.resume().then(() => { rec.start(1000); src.start(); });
});

log(FF_OPUS ? "opus: ffmpeg przy sklejaniu" : "opus: nagrywanie w tle");
// ---------- 3. Obraz klatka po klatce ----------
const vidPath = base + (MP4 ? ".video.mp4" : ".video.webm");
const ff = spawn(FF, ["-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "pipe:0",
  ...(MP4 ? ["-c:v", "libx264", "-preset", "medium", "-crf", CRF, "-profile:v", "high", "-g", String(FPS * 2), "-bf", "2", "-movflags", "+faststart"]
    : ["-c:v", "libvpx-vp9", "-crf", CRF, "-b:v", "0", "-row-mt", "1", "-deadline", "good", "-cpu-used", "4"]),
  "-pix_fmt", "yuv420p", vidPath], { stdio: ["pipe", "inherit", "inherit"] });
let ffDead = false;
const ffDone = new Promise((res) => ff.on("close", (c) => { ffDead = true; res(c); }));
await page.evaluate(([full, th, raw, cover, coverText, ov, genre, tour, bright, thumbOv, daneOd]) => { window.__full = full; window.__thumbAt = th; window.__raw = raw; window.__cover = cover; window.__coverText = coverText; window.__overlay = ov; window.__genre = genre; window.__fltTour = tour; window.__fltBoost = bright; window.__thumbOv = thumbOv; window.__daneOd = daneOd; window.__marbleMin = innerHeight > innerWidth; }, [process.argv.includes("--full"), THUMB, gpuArgs.length > 0, process.argv.includes("--cover"), process.argv.includes("--cover-text"), OVERLAY, GENRE, TOUR ? DUR : 0, BRIGHT, process.argv.includes("--thumb-dane"), DANE_OD]);
if (OVERLAY) await page.evaluate(() => document.fonts.load('22px "JetBrains Mono"')).catch(() => {});
await page.evaluate(() => {
  // Karta graficzna w Chrome bez okna rysuje czasem w losowym miejscu kropkę ok. 4×2 px prawie czarną (nie NaN z shadera:
  // strażnik w shaderze jej nie łapie), także przy samym odczycie płótna. Dlatego klatka idzie przez płótno liczone na procesorze
  // (willReadFrequently). Usterka to ciemny obrys prostokąta ok. 6×4 px: piksel dużo ciemniejszy od sąsiadów 9 px w bok
  // i 6 px w pionie (wszystkich czterech) dostaje ich średnią.
  const c2d = document.getElementById("c").getContext("2d");
  const oc = document.createElement("canvas"), o2d = oc.getContext("2d", { willReadFrequently: true });
  window.patchDots = () => {
    const cv = c2d.canvas, w = cv.width, h = cv.height, img = c2d.getImageData(0, 0, w, h), d = img.data, DX = 9, DY = 6;
    if (oc.width !== w || oc.height !== h) { oc.width = w; oc.height = h; }
    const lum = (i) => d[i] + d[i + 1] + d[i + 2];
    let fixed = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const v = lum(i);
      if (v > 90) continue;
      const l = x >= DX ? x - DX : x + DX, r = x < w - DX ? x + DX : x - DX, u = y >= DY ? y - DY : y + DY, b = y < h - DY ? y + DY : y - DY; // przy brzegu sąsiad z drugiej strony
      const nb = [(y * w + l) * 4, (y * w + r) * 4, (u * w + x) * 4, (b * w + x) * 4];
      if (nb.some((j) => lum(j) < v * 2.5 + 60)) continue;
      for (let k = 0; k < 3; k++) d[i + k] = (d[nb[0] + k] + d[nb[1] + k] + d[nb[2] + k] + d[nb[3] + k]) >> 2;
      fixed++;
    }
    o2d.putImageData(img, 0, 0);
    return oc;
  };
  // Napisy z danymi (projekt autora, 10.12.2026). Wartości płyną jak w aplikacji (cur), nuta melodii rozbłyska bielą, gdy zabrzmi.
  const OV = { mel: null, lit: -1, litT: -9 };
  const g = GENRES[psr.genre], f = psrFacts(psr);
  const left = [psrTitle(), (window.__genre || g.label).toUpperCase(), g.flashes ? `${fmt(1 / psr.P, 1)} FLASHES/s` : `${f.bpm} BPM`, `PSR rotation ${f.per}`];
  // Grająca nuta jak w transmisji (js/broadcast.js, autor 21.12.2026: żółtej nie było widać): pełna biel z lekką poświatą,
  // potem łagodnie gaśnie; na stacjach z wolno narastającą nutą (melGlow) dłużej. Pozostałe nuty jak reszta napisów.
  const hold = 0.8, fade = 1.2 + (g.melGlow || 0);
  const litQ = (dt) => Math.max(0, Math.min(1, 1 - (dt - hold) / fade));
  window.drawOverlay = (t, c2d) => {
    const k = c2d.canvas.height / 1080, w = c2d.canvas.width, M = 40 * k, LH = 29 * k, GREY = "rgba(255,255,255,0.72)", WHITE = "#fff";
    const ova = window.__daneOd ? Math.max(0, Math.min(1, (t - window.__daneOd) / 0.6)) : 1;
    if (ova <= 0) return;
    c2d.save();
    c2d.globalAlpha = ova;
    c2d.font = `${22 * k}px "JetBrains Mono", ui-monospace, monospace`;
    c2d.textBaseline = "middle"; c2d.textAlign = "left";
    c2d.shadowColor = "rgba(0,0,0,0.55)"; c2d.shadowBlur = 6 * k;
    const line = (x, y, parts) => {
      for (const [txt, col, q] of parts) {
        c2d.fillStyle = col; c2d.fillText(txt, x, y);
        if (q > 0) { // poświata nuty: to samo słowo jeszcze raz, z białym rozmyciem (jak w transmisji)
          c2d.save(); c2d.shadowColor = `rgba(255,255,255,${(0.9 * q).toFixed(3)})`; c2d.shadowBlur = 14 * k; c2d.fillText(txt, x, y); c2d.restore();
        }
        x += c2d.measureText(txt).width;
      }
    };
    // U góry po prawej: źródło. Prawa kolumna zaczyna się tam, gdzie ten napis (do prawego marginesu); w lewo tylko,
    // gdy melodia się nie mieści (przy gęstym wietrze do 10 nut), jak w transmisji.
    const top = "RECORDED DATA · NOAA, L1";
    const melTxt = "MELODY" + (OV.mel ? OV.mel.filter(Boolean).map((n) => " " + n).join("") : " –");
    const rx = w - M - Math.max(c2d.measureText(top).width, c2d.measureText(melTxt).width);
    line(rx, 54 * k, [[top, GREY]]); line(rx, 91 * k, [["_", GREY]]);
    // Na dole po lewej: pulsar. Ostatnia linia obu bloków na 816, kursor na 852 (nad paskiem YouTube i znakiem wodnym).
    const yl = 816 * k - (left.length - 1) * LH;
    left.forEach((txt, i) => line(M, yl + i * LH, [[txt, i ? GREY : WHITE]]));
    line(M, 852 * k, [["_", GREY]]);
    // Na dole po prawej: pomiary. Melodia: nuty z tego pomiaru, ta, która właśnie gra, w pełnej bieli z poświatą.
    const mel = [["MELODY", GREY]];
    if (OV.mel) OV.mel.forEach((n, i) => { if (!n) return; const q = i === OV.lit ? litQ(t - OV.litT) : 0; mel.push([" " + n, `rgba(255,255,255,${(0.72 + 0.28 * q).toFixed(3)})`, q]); });
    else mel.push([" –", GREY]);
    const bzSouth = cur.bz < -2;
    const right = [
      [[`SOLAR WIND ${fmt(cur.wind, 1)} km/s`, GREY]],
      mel,
      [[`DENSITY ${fmt(cur.dens, 1)} p/cm³`, GREY]],
      [["MAGNETIC FIELD", GREY]],
      [[`By ${fmt(cur.by, 1)} nT Bz ${fmt(cur.bz, 1)} nT`, bzSouth ? WHITE : GREY]], // Bz na południe: jaśniej, jak na makiecie
      [[`KP ${fmt(cur.kp, 1)}`, GREY]],
      [[`SOLAR FLARE ${xrayClass(target.xray).letter}`, GREY]],
    ];
    const yr = 816 * k - (right.length - 1) * LH;
    right.forEach((parts, i) => line(rx, yr + i * LH, parts));
    line(rx, 852 * k, [["_", GREY]]);
    c2d.restore();
  };
  const ovC = document.createElement("canvas");
  window.__fake = 0; window.__thumb = null;
  performance.now = () => window.__fake;
  window.__frames = (from, n, fps, draw = true) => {
    const out = [], dt = 1 / fps, ev = window.__ev;
    window.__nodraw = !draw;
    for (let i = from; i < from + n; i++) {
      const t = i / fps;
      window.__fake = t * 1000;
      while (ev.length && ev[0][0] <= t) {
        const [, n, a] = ev.shift();
        try {
          if (n === "data") Object.assign(target, a[0]);
          else if (n === "ov") { OV.mel = a[0].mel ? a[0].mel.slice() : null; }
          else if (n === "uimel") { OV.lit = a[0]; OV.litT = t; if (a[1] && OV.mel && OV.mel[a[0]]) OV.mel[a[0]] = a[1]; }
          else vis[n](...a);
        } catch (e) {}
      }
      stepData();
      vis.hue = lerp(vis.hue, vis.hueTarget, 1 - Math.exp(-dt * 0.6));
      vis.beatT *= Math.exp(-dt * 7);
      vis.pulseT *= Math.exp(-dt * 6);
      vis.flareT *= Math.exp(-dt * (vis.flareLevel >= 4 ? 0.7 : 1.4));
      STYLES[vis.style](dt, t);
      if (!draw) continue;
      // Na procesorze (SwiftShader) kropek z karty graficznej nie ma, więc bez kosztownej naprawy piksel po pikselu.
      let outC = window.__raw ? document.getElementById("c") : patchDots();
      // Napisy na osobnej kopii klatki: style z „pamięcią” (smugi Lotu) czytają poprzednią klatkę z płótna c.
      // Miniaturka: pierwsza klatka po sekundzie THUMB tuż po bicie albo błysku (żyłki rozjaśnione), najpóźniej 4 s później.
      // Bez napisów z danymi (autor, 11.12.2026: na miniaturę daje własny napis z nazwą pulsara).
      const wantThumb = !window.__thumb && t >= window.__thumbAt && (vis.beatT > 0.5 || vis.pulseT > 0.5 || t >= window.__thumbAt + 4);
      if (wantThumb && !window.__thumbOv) window.__thumb = outC.toDataURL("image/jpeg", 0.95).slice(23);
      if (window.__overlay) {
        if (outC.id === "c") { if (ovC.width !== outC.width || ovC.height !== outC.height) { ovC.width = outC.width; ovC.height = outC.height; } ovC.getContext("2d").drawImage(outC, 0, 0); outC = ovC; }
        drawOverlay(t, outC.getContext("2d"));
      }
      const jpg = outC.toDataURL("image/jpeg", 0.95);
      if (wantThumb && window.__thumbOv) window.__thumb = jpg.slice(23); // podgląd napisów (klatka.yml, "dane": true)
      out.push(jpg.slice(23));
    }
    window.__nodraw = false;
    return out;
  };
  // --full: pełna rozdzielczość shadera (w aplikacji ok. 960 px dla oszczędności, obraz miękki).
  if (window.__full) window.runShader = (S, dt, speed, set) => { shaderFrame(S, W, H, dt, speed, set); ctx.drawImage(S.c, 0, 0, W, H); };
});
const ALL = DUR * FPS, FA = Math.floor((ALL * PART) / PARTS), total = Math.floor((ALL * (PART + 1)) / PARTS), BATCH = 8;
if (FA) {
  log(`obraz: przewijanie do klatki ${FA} (kawałek ${PART + 1} z ${PARTS})`);
  for (let i = 0; i < FA; i += 1000) await page.evaluate(([a, n, f]) => window.__frames(a, n, f, false), [i, Math.min(1000, FA - i), FPS]);
}
log("obraz: start");
let t0 = Date.now();
for (let i = FA; i < total; i += BATCH) {
  const frames = await page.evaluate(([a, n, f]) => window.__frames(a, n, f), [i, Math.min(BATCH, total - i), FPS]);
  if (ffDead) throw new Error("ffmpeg przerwał kodowanie obrazu");
  if (KEEP) frames.forEach((f, j) => { if ((i + j) % KEEP === 0) fs.writeFileSync(`${base}-k${String(i + j).padStart(5, "0")}.jpg`, Buffer.from(f, "base64")); });
  for (const f of frames) if (!ff.stdin.write(Buffer.from(f, "base64"))) await new Promise((r) => ff.stdin.once("drain", r));
  if (((i - FA) / BATCH) % 60 === 0) { const done = i - FA + frames.length, rate = done / ((Date.now() - t0) / 1000); log(`obraz: ${done}/${total - FA} klatek, ${rate.toFixed(1)} kl./s, zostało ok. ${Math.round((total - FA - done) / rate)} s`); }
}
ff.stdin.end();
await ffDone;
log("obraz: gotowy");
const thumb = await page.evaluate(() => window.__thumb);
if (thumb) fs.writeFileSync(path.join(DIR, "miniatura.jpg"), Buffer.from(thumb, "base64"));

// Kawałek: sam obraz, sklejanie w chmurze (dźwięk WAV zostaje tylko w pierwszym).
if (PARTS > 1) {
  fs.renameSync(vidPath, `${base}.part${String(PART).padStart(2, "0")}${path.extname(vidPath)}`);
  log("gotowe (kawałek):", DIR);
  await browser.close(); srv.close(); process.exit(0);
}

// ---------- 4. Sklejenie ----------
const mux = (args) => new Promise((res) => spawn(FF, ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: "inherit" }).on("close", res));
if (FF_OPUS) {
  await mux(["-i", vidPath, "-i", base + ".wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy", ...(MP4 ? ["-c:a", "aac", "-b:a", "320k", "-movflags", "+faststart", "-shortest", base + ".mp4"] : ["-c:a", "libopus", "-b:a", "256k", "-shortest", base + ".webm"])]);
  fs.rmSync(vidPath);
} else {
  const opusLen = await page.evaluate(() => window.__opusDone);
  const opus = await pull("__opus", opusLen);
  const audPath = base + ".audio.webm";
  fs.writeFileSync(audPath, opus);
  await mux(["-i", vidPath, "-i", audPath, "-map", "0:v", "-map", "1:a", "-c", "copy", "-shortest", base + ".webm"]);
  fs.rmSync(vidPath); fs.rmSync(audPath);
}
log("gotowe:", DIR);
await browser.close(); srv.close();
