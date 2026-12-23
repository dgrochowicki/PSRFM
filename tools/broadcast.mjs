// Transmisja 24/7 i pomiar wydajności (docs/BROADCAST.md, etapy 1–3).
//
//   node tools/broadcast.mjs --min 5 --out /tmp/test.mp4      → 5 minut do pliku i raport: czy serwer daje radę
//   node tools/broadcast.mjs --rtmp "rtmp://a.rtmp.youtube.com/live2/KLUCZ"  → nadawanie bez końca (klucz najlepiej
//                                                                 w zmiennej PFM_RTMP, nie w linii poleceń ani w repo)
//   ustawienia stacji: plik broadcast.json (sprawdzany co minutę, opis w docs/OBSLUGA-STREAMU.md); bez niego:
//   --shader 960: szerokość, w jakiej liczy się Marmur (domyślnie 960, jak w aplikacji; mniej autor odrzucił)
//   --psr albo --style w poleceniu: plik broadcast.json pominięty (pomiar konkretnego stylu)
//   opcje: --psr B0329  --style ridges  --size 1280x720  --fps 30  --vbit 3000k  --abit 160k  --preset veryfast  --clean
//
// Jak to działa (Linux, serwer bez ekranu i bez karty graficznej):
// 1. Xvfb: wirtualny ekran. PulseAudio: wirtualna karta dźwiękowa (null sink „pfm”), z której ffmpeg nagrywa.
// 2. Google Chrome (nie Chromium: Chromium nie dekoduje próbek m4a) w trybie kiosku otwiera broadcast.html
//    z dysku przez mały serwer HTTP; dźwięk startuje sam (--autoplay-policy).
// 3. ffmpeg nagrywa ekran (x11grab) i dźwięk (pulse), koduje H.264 + AAC i wysyła RTMP albo zapisuje plik.
// 4. Co 10 s pomiar: klatki strony na sekundę (window.__bc), spóźnione kroki dźwięku (perfStat), tempo ffmpeg,
//    zajętość procesora. Na koniec testu ocena. Przy nadawaniu: gdy strona albo ffmpeg stanie, proces kończy się
//    z kodem 1, a systemd (Restart=always) uruchamia wszystko od nowa.
// Wymagania: google-chrome, ffmpeg z libx264, xvfb, pulseaudio, npm i playwright. Na Ubuntu:
//   sudo apt-get install -y ffmpeg xvfb pulseaudio && npm i --no-save playwright (+ Google Chrome z .deb)
import { chromium } from "playwright";
import http from "http";
import fs from "fs";
import path from "path";
import os from "os";
import { spawn, spawnSync } from "child_process";
import { fileURLToPath } from "url";

const ROOT = process.env.PFM_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const PSR = arg("psr", "B0329"), STYLE = arg("style", "ridges"), FPS = parseInt(arg("fps", "30"), 10);
const [VW, VH] = arg("size", "1280x720").split("x").map(Number);
const MIN = parseFloat(arg("min", "0")); // 0 = bez końca (nadawanie)
const OUT = arg("out", ""), RTMP = arg("rtmp", process.env.PFM_RTMP || "");
const VBIT = arg("vbit", "3000k"), ABIT = arg("abit", "160k"), PRESET = arg("preset", "veryfast");
// Stacja albo styl podane wprost wygrywają z broadcast.json: inaczej pomiar „waves” mierzyłby styl z pliku (18.12.2026).
const FIXED = process.argv.includes("--psr") || process.argv.includes("--style");
const CLEAN = process.argv.includes("--clean");
const TONE_LOCAL = process.env.PFM_TONE || ""; // test bez internetu: ścieżka do Tone.js 14.8.49 zamiast jsDelivr
// Bufor dźwięku Chrome w próbkach (21.12.2026). Domyślny to ok. 512 (12 ms), a muzyka zajmuje na serwerze 3/4 rdzenia:
// każdy gęstszy moment robił dziurę i trzask. Na transmisji opóźnienie nie przeszkadza.
const ABUF = parseInt(arg("abuf", process.env.PFM_ABUF || "8192"), 10);
// Próbkowanie dźwięku na stronie (21.12.2026). Wątek muzyki zajmował 70% rdzenia, a rdzeń na VPS chwilami zwalnia o 1/3 (sąsiedzi
// na tej samej maszynie) i były przerwy do 11 s. 32000 to dźwięk do 16 kHz i praca mniejsza o ponad 1/4. B0809 nie ma prawie nic
// ponad 2 kHz, więc nie słychać różnicy; dla jasnych stacji (hi-haty) sprawdzić albo dać 44100 i mocniejszy serwer.
const SR = parseInt(arg("sr", process.env.PFM_SR || "32000"), 10);
const SHADER = arg("shader", process.env.PFM_SHADER || "");
const DISP = process.env.PFM_DISPLAY || ":99";
const log = (...a) => console.log(new Date().toISOString().slice(11, 19), ...a);

// ---------- Ustawienia streamu: broadcast.json (docs/OBSLUGA-STREAMU.md) ----------
// Operator zmienia plik na GitHubie; serwer co minutę pobiera samą jego wersję z gałęzi (git fetch + git show),
// bez ruszania reszty kodu, który gra. Bez gita (lokalny test): plik z dysku. Brak pliku: --psr i --style.
// Zła zawartość (literówka, nieznana stacja): zostaje ostatnie dobre ustawienie, a powód idzie do logu.
const CFG_FILE = process.env.PFM_CONFIG || "broadcast.json";
const git = (...a) => spawnSync("git", ["-C", ROOT, ...a], { encoding: "utf8", timeout: 30000 });
const BRANCH = process.env.PFM_BRANCH || (git("rev-parse", "--abbrev-ref", "HEAD").stdout || "").trim();
const HAS_REMOTE = !process.env.PFM_CONFIG_LOCAL && BRANCH && BRANCH !== "HEAD" && git("remote").stdout.trim().length > 0;
function readConfig() {
  if (HAS_REMOTE) {
    const f = git("fetch", "-q", "origin", BRANCH);
    if (f.status === 0) { const s = git("show", `origin/${BRANCH}:${CFG_FILE}`); if (s.status === 0) return s.stdout; }
  }
  try { return fs.readFileSync(path.join(ROOT, CFG_FILE), "utf8"); } catch (e) { return null; }
}
var cfgText = null;
async function applyConfig(page, first = false) {
  if (FIXED) return;
  const txt = readConfig();
  if (txt == null || txt === cfgText) return;
  cfgText = txt;
  let raw;
  try { raw = JSON.parse(txt); } catch (e) { log(`ustawienia: błąd w ${CFG_FILE} (${e.message}), zostają poprzednie`); return; }
  const r = await page.evaluate((c) => window.bcConfig(c), raw);
  log(r.ok ? `ustawienia${first ? "" : " zmienione"}: ${r.msg}` : `ustawienia odrzucone: ${r.msg}; zostają poprzednie`);
}
if (!OUT && !RTMP) { console.error("Podaj --out plik.mp4 (test) albo --rtmp adres / zmienną PFM_RTMP (nadawanie)."); process.exit(2); }
const hide = (s) => s.replace(/(live2\/|app\/)[^\s/]+/g, "$1***"); // klucz transmisji nigdy w logach

// ---------- Serwer plików aplikacji ----------
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".m4a": "audio/mp4", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };
const srv = http.createServer((q, r) => {
  const p = path.join(ROOT, decodeURIComponent(q.url.split("?")[0]));
  if (!p.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
  fs.readFile(p, (e, d) => {
    if (e) { r.writeHead(404); r.end(); return; }
    r.writeHead(200, { "content-type": TYPES[path.extname(p)] || "application/octet-stream" }); r.end(d);
  });
});
await new Promise((ok) => srv.listen(0, "127.0.0.1", ok));
const PORT = srv.address().port;

// ---------- Wirtualny ekran i dźwięk ----------
const kids = [];
let ff = null, timer = null;
const bg = (cmd, args, env) => { const p = spawn(cmd, args, { stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, ...env } }); kids.push(p); return p; };
// Ekran o 2 px większy niż film: pełny ekran Chrome bez menedżera okien ma 1 px mniej i zostawiał ciemną krawędź.
bg("Xvfb", [DISP, "-screen", "0", `${VW + 2}x${VH + 2}x24`, "-nolisten", "tcp"]);
spawnSync("pulseaudio", ["--start", "--exit-idle-time=-1"], { stdio: "ignore" });
const sinks = spawnSync("pactl", ["list", "short", "sinks"], { encoding: "utf8" }).stdout || "";
if (!/\bpfm\b/.test(sinks)) spawnSync("pactl", ["load-module", "module-null-sink", "sink_name=pfm", "rate=48000", "format=float32le"], { stdio: "ignore" });
await new Promise((ok) => setTimeout(ok, 1000));

// ---------- Chrome z broadcast.html ----------
const q = new URLSearchParams({ psr: PSR, style: STYLE, sr: SR });
if (process.env.PFM_LAG) q.set("lag", process.env.PFM_LAG);
if (process.env.PFM_SYNC) q.set("sync", "1");
// PFM_EXTRA: dodatkowe przełączniki strony do prób, np. „novis” albo „nomusic” (pomiar pamięci, broadcast-pamiec.yml).
for (const x of (process.env.PFM_EXTRA || "").split(/[,&]/).filter(Boolean)) { const [k, v = ""] = x.split("="); q.set(k, v); } // test zgrania obrazu z dźwiękiem (js/broadcast.js)
const url = `http://127.0.0.1:${PORT}/broadcast.html?${q}${CLEAN ? "&clean" : ""}${SHADER ? "&shader=" + SHADER : ""}`; // start niżej, po wczytaniu ustawień
const browser = await chromium.launch({
  channel: "chrome", headless: false,
  env: { ...process.env, DISPLAY: DISP, PULSE_SINK: "pfm" },
  ignoreDefaultArgs: ["--mute-audio", "--enable-automation"],
  args: ["--kiosk", `--window-size=${VW + 2},${VH + 2}`, "--window-position=0,0", "--autoplay-policy=no-user-gesture-required",
    `--audio-buffer-size=${ABUF}`,
    // Chrome bez karty graficznej nie daje sam WebGL: bez tej flagi Marmur zamienia się w Grzbiety.
    "--enable-unsafe-swiftshader",
    "--no-first-run", "--hide-scrollbars", "--disable-infobars", "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows",
    ...(process.getuid && process.getuid() === 0 ? ["--no-sandbox"] : [])], // jako root (kontener testowy); na serwerze uruchamiać jako zwykły użytkownik
});
// Strona w osobnym kontekście: świeży kontekst to nowy proces strony w Chrome, z czystą pamięcią (odświeżanie niżej).
async function openPage(back = false) {
  const ctx = await browser.newContext({ viewport: null });
  const pg = await ctx.newPage();
  pg.on("console", (m) => { if (["warning", "error"].includes(m.type())) log("strona:", m.text().slice(0, 300)); });
  pg.on("pageerror", (e) => log("błąd strony:", e.message));
  if (TONE_LOCAL) await pg.route(/cdn\.jsdelivr\.net.*Tone\.js/, (r) => r.fulfill({ path: TONE_LOCAL, contentType: "text/javascript" }));
  await pg.goto(url + (back ? "&back" : ""));
  // --kiosk z Playwrighta nie zawsze chowa pasek kart i adresu, więc okno przechodzi w pełny ekran przez DevTools.
  try {
    const cdp = await ctx.newCDPSession(pg);
    const { windowId } = await cdp.send("Browser.getWindowForTarget");
    await cdp.send("Browser.setWindowBounds", { windowId, bounds: { windowState: "fullscreen" } });
  } catch (e) { log("pełny ekran:", e.message); }
  await pg.waitForTimeout(500);
  await pg.waitForFunction(() => window.bcConfig && window.bcStart, null, { timeout: 60000 });
  cfgText = null;
  await applyConfig(pg, true); // stacja z ustawień od pierwszej sekundy, bez przełączania po starcie
  await pg.evaluate(() => window.bcStart());
  await pg.waitForFunction(() => window.__bc && (window.__bc.started || window.__bc.err), null, { timeout: 60000 });
  return pg;
}
let page = await openPage();
const st0 = await page.evaluate(() => ({ ...window.__bc, psr: psr.id, style: vis.style, view: `${innerWidth}x${innerHeight}` }));
if (!st0.started) { log("dźwięk nie ruszył:", st0.err); await stop(1); }
log(`okno strony: ${st0.view}`);
log(`dźwięk: bufor ${ABUF} próbek, lżejsze filtry: ${await page.evaluate(() => window.__bcFilters || 0)}, próbkowanie ${await page.evaluate(() => Tone.getContext().sampleRate)} Hz`);
log(`WebGL: ${st0.webgl ? "jest" : "BRAK, Marmur rysuje Grzbiety"}`);
log(`gra ${st0.psr}, styl ${st0.style}${SHADER ? ` (shader ${SHADER} px)` : ""}, ${VW}x${VH} @ ${FPS} kl./s`);
const cfgTimer = setInterval(() => !swapping && applyConfig(page).catch((e) => log("ustawienia:", e.message)), 60000);
await page.waitForTimeout(3000); // pogłos i próbki dochodzą w pierwszych sekundach

// ---------- ffmpeg: ekran + dźwięk → H.264/AAC ----------
const ffArgs = ["-hide_banner", "-loglevel", "warning", "-stats_period", "5", "-progress", "pipe:1",
  "-thread_queue_size", "512", "-f", "x11grab", "-framerate", String(FPS), "-video_size", `${VW}x${VH}`, "-draw_mouse", "0", "-i", `${DISP}.0+0,0`,
  "-thread_queue_size", "512", "-f", "pulse", "-ac", "2", "-ar", "48000",
  "-isync", "0", // dźwięk otwiera się chwilę po obrazie; bez tego ffmpeg zaczyna oba od zera i dźwięk wyprzedza obraz
  "-i", "pfm.monitor",
  "-c:v", "libx264", "-preset", PRESET, "-tune", "zerolatency", "-pix_fmt", "yuv420p",
  "-b:v", VBIT, "-maxrate", VBIT, "-bufsize", `${parseInt(VBIT, 10) * 2}k`, "-g", String(FPS * 2), "-keyint_min", String(FPS * 2), "-sc_threshold", "0",
  // Strona gra o 6 dB ciszej i bez ogranicznika (js/broadcast.js, masterLimiter): tu wraca poziom i sufit −1 dBFS.
  "-af", "volume=6.0206dB,alimiter=limit=0.891:attack=5:release=150:level=false",
  "-c:a", "aac", "-b:a", ABIT, "-ar", "48000"];
if (MIN > 0) ffArgs.push("-t", String(Math.round(MIN * 60)));
if (RTMP && OUT) ffArgs.push("-f", "tee", "-map", "0:v", "-map", "1:a", `[f=flv:onfail=ignore]${RTMP}|${OUT}`);
else if (RTMP) ffArgs.push("-f", "flv", RTMP);
else ffArgs.push("-y", OUT);
log("ffmpeg →", hide(RTMP || OUT));
ff = spawn(process.env.FFMPEG || "ffmpeg", ffArgs, { stdio: ["ignore", "pipe", "pipe"] });
try { os.setPriority(ff.pid, 5); } catch (e) { log("priorytet ffmpeg:", e.message); } // muzyka ma pierwszeństwo przed kodowaniem
const ffStat = {};
ff.stdout.on("data", (b) => { for (const l of String(b).split("\n")) { const [k, v] = l.split("="); if (v !== undefined) ffStat[k.trim()] = v.trim(); } });
ff.stderr.on("data", (b) => { const s = hide(String(b).trim()); if (s) log("ffmpeg:", s.slice(0, 300)); });

// ---------- Pomiar ----------
// Zajętość tylko tych rdzeni, na których wolno nam działać (taskset w workflow udaje tańszy serwer).
const allowed = (() => {
  const m = fs.readFileSync("/proc/self/status", "utf8").match(/Cpus_allowed_list:\s*(\S+)/);
  const set = new Set();
  for (const part of (m ? m[1] : "").split(",")) { const [a, b] = part.split("-").map(Number); if (Number.isFinite(a)) for (let i = a; i <= (Number.isFinite(b) ? b : a); i++) set.add(i); }
  return set;
})();
const cpuNow = () => {
  let idle = 0, all = 0;
  for (const l of fs.readFileSync("/proc/stat", "utf8").split("\n")) {
    const m = l.match(/^cpu(\d+)\s/); if (!m || (allowed.size && !allowed.has(+m[1]))) continue;
    const f = l.split(/\s+/).slice(1).map(Number); idle += f[3] + f[4]; all += f.reduce((a, b) => a + b, 0);
  }
  return { idle, all };
};
log(`rdzenie do dyspozycji: ${allowed.size || "wszystkie"}`);
const samples = [];
var prev = { t: Date.now(), frames: (await page.evaluate(() => window.__bc.frames)), cpu: cpuNow(), late: 0 };
let lost = false, stuck = 0, ffStuck = 0, ffFrame = -1;
// Strona, która padła albo zawisła, nie odpowiada na evaluate: bez limitu czasu nadawałby się zamrożony obraz bez restartu.
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("strona nie odpowiada")), ms))]);
// Pamięć wszystkich procesów Chrome (RSS z /proc, tylko Linux). 22.12.2026: przez noc rosła o ok. 300 MB na godzinę,
// ten zapis pokazuje, czy rośnie sterta JS strony, czy reszta Chrome.
// Prywatna pamięć procesów strony (RssAnon, bez wspólnych bibliotek): tu widać przyrost.
function rendererMB() {
  if (process.platform !== "linux") return 0;
  let kb = 0;
  for (const d of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(d)) continue;
    try { if (!fs.readFileSync(`/proc/${d}/cmdline`, "utf8").includes("--type=renderer")) continue;
      kb = Math.max(kb, parseInt(/RssAnon:\s+(\d+)/.exec(fs.readFileSync(`/proc/${d}/status`, "utf8"))?.[1] || 0, 10)); } catch {}
  }
  return Math.round(kb / 1024);
}
function chromeMB() {
  if (process.platform !== "linux") return "–";
  let kb = 0;
  for (const d of fs.readdirSync("/proc")) {
    if (!/^\d+$/.test(d)) continue;
    try { if (!/chrom/.test(fs.readFileSync(`/proc/${d}/comm`, "utf8"))) continue;
      kb += parseInt(/VmRSS:\s+(\d+)/.exec(fs.readFileSync(`/proc/${d}/status`, "utf8"))?.[1] || 0, 10); } catch {}
  }
  return Math.round(kb / 1024);
}
timer = setInterval(async () => {
  if (swapping) return;
  // ffmpeg żyje, ale nie koduje nowych klatek (np. zerwane połączenie z YouTube bez błędu).
  const fr = parseInt(ffStat.frame, 10) || 0;
  ffStuck = fr === ffFrame ? ffStuck + 1 : 0; ffFrame = fr;
  if (ffStuck >= 3 && !MIN) { log("ffmpeg stoi od 30 s: koniec, systemd uruchomi od nowa"); await stop(1); }
  try {
    const s = await within(page.evaluate(() => ({ psr: psr.id, frames: window.__bc.frames, lost: window.__bc.lost, late: perfStat.late, dl: window.__bc.drawLate || 0, dn: window.__bc.draw || 0, stall: perfStat.stall, ctx: Tone.getContext().rawContext.state, data: window.__bc.status?.text, heap: performance.memory?.usedJSHeapSize || 0 })), 8000);
    const now = Date.now(), c = cpuNow(), dt = (now - prev.t) / 1000;
    const pageFps = (s.frames - prev.frames) / dt;
    const cpu = 100 * (1 - (c.idle - prev.cpu.idle) / Math.max(1, c.all - prev.cpu.all));
    const smp = { pageFps, ffFps: parseFloat(ffStat.fps) || 0, speed: parseFloat(ffStat.speed) || 0, drop: parseInt(ffStat.drop_frames, 10) || 0, dup: parseInt(ffStat.dup_frames, 10) || 0, late: s.late - prev.late, cpu, rend: rendererMB(), t: now };
    samples.push(smp);
    log(`${s.psr} · strona ${pageFps.toFixed(1)} kl./s · ffmpeg ${smp.ffFps.toFixed(1)} kl./s, tempo ${ffStat.speed || "–"} · spóźnione kroki ${smp.late} · spóźniony obraz ${s.dl}/${s.dn} · CPU ${cpu.toFixed(0)}% · pamięć JS ${(s.heap / 1e6).toFixed(0)} MB, Chrome ${chromeMB()} MB, strona ${smp.rend} MB · dane: ${s.data || "–"}`);
    if (s.lost && !lost) log("utracony kontekst WebGL: Marmur jest pusty");
    lost = lost || !!s.lost;
    stuck = pageFps < 1 || s.lost || s.ctx !== "running" ? stuck + 1 : 0;
    if (stuck >= 3 && !MIN) { log("strona stoi od 30 s: koniec, systemd uruchomi od nowa"); await stop(1); }
    prev = { t: now, frames: s.frames, cpu: c, late: s.late };
  } catch (e) {
    log("pomiar:", e.message);
    if (++stuck >= 3 && !MIN) { log("strona nie odpowiada od 30 s: koniec, systemd uruchomi od nowa"); await stop(1); }
  }
}, 10000);

// ---------- Próby pamięci (broadcast-pamiec.yml) ----------
// PFM_GC=N: co N s pełne sprzątanie pamięci strony (czy przyrost to śmieci, których Chrome nie sprząta sam).
if (process.env.PFM_GC) setInterval(async () => {
  try { const c = await page.context().newCDPSession(page); await c.send("HeapProfiler.collectGarbage"); await c.detach(); } catch (e) { log("gc:", e.message); }
}, Number(process.env.PFM_GC) * 1000);
// PFM_DUMP=1: zrzut pamięci Chrome z podziałem na części (memory-infra) po 3 min i pod koniec, największe części procesu strony.
async function memDump(tag) {
  const b = await browser.newBrowserCDPSession(), ev = [];
  b.on("Tracing.dataCollected", (d) => ev.push(...d.value));
  const done = new Promise((ok) => b.once("Tracing.tracingComplete", ok));
  await b.send("Tracing.start", { traceConfig: { includedCategories: ["disabled-by-default-memory-infra"], memoryDumpConfig: { triggers: [] } }, transferMode: "ReportEvents" });
  await b.send("Tracing.requestMemoryDump", { deterministic: true, levelOfDetail: "detailed" });
  await b.send("Tracing.end"); await done; await b.detach();
  const sizes = {};
  for (const e of ev) {
    const al = e.args?.dumps?.allocators; if (!al) continue;
    for (const [name, v] of Object.entries(al)) {
      const sz = v.attrs?.size?.value, d = name.split("/").length;
      if (!sz || (d > 2 && !(name.startsWith("partition_alloc/partitions/") && d === 3))) continue;
      (sizes[e.pid] ||= {})[name] = parseInt(sz, 16) / 1048576;
    }
  }
  for (const [pid, m] of Object.entries(sizes)) {
    const tot = (m.malloc || 0) + (m.partition_alloc || 0) + (m.v8 || 0);
    if (tot < 50) continue;
    const top = Object.entries(m).filter(([n]) => !/^(tracing|system_memory|sqlite|leveldb)/.test(n)).sort((a, b) => b[1] - a[1]).slice(0, 14);
    log(`ZRZUT ${tag} pid ${pid}: ` + top.map(([n, v]) => `${n}=${v.toFixed(1)}`).join(" "));
  }
}
if (process.env.PFM_DUMP && MIN > 0) {
  setTimeout(() => memDump("3min").catch((e) => log("zrzut:", e.message)), 180000);
  setTimeout(() => memDump("koniec").catch((e) => log("zrzut:", e.message)), (MIN * 60 - 40) * 1000);
}

// ---------- Odświeżanie strony (22.12.2026) ----------
// Proces strony w Chrome rośnie o ok. 300 MB na godzinę (pamięć JS stoi), więc o podanych godzinach czasu polskiego
// (PFM_ODSWIEZ, domyślnie co 6 h: 4:00, 10:00, 16:00, 22:00, od 23.12.2026, Dom; wcześniej 4, 12, 20; „off” wyłącza) strona wymienia się na świeżą, a ffmpeg nadaje dalej:
// stara ścisza się i pokazuje planszę „back in a moment”, nowa wczytuje się nad nią z tą samą planszą i zdejmuje ją po starcie.
// YouTube nie widzi przerwy w sygnale, słychać kilka sekund ciszy.
const SWAP_AT = (process.env.PFM_ODSWIEZ || "04:00,10:00,16:00,22:00").split(",").map((x) => x.trim()).filter((x) => /^\d{1,2}:\d{2}$/.test(x));
let swapping = false, swapDone = "";
async function swapPage() {
  swapping = true;
  const t0 = Date.now(), old = page, mb = chromeMB();
  try {
    await old.evaluate(() => window.bcBoard(true));
    await old.waitForTimeout(1600);
    const pg = await openPage(true);
    const ok = await pg.evaluate(() => !!window.__bc.started);
    if (!ok) { log("odświeżanie: nowa strona nie ruszyła, zostaje stara"); await pg.context().close(); await old.evaluate(() => { window.bcBoard(false); A.master.volume.rampTo(0, 1); }); return; }
    await pg.waitForTimeout(3000); // pogłos i próbki dochodzą w pierwszych sekundach
    page = pg;
    prev = { t: Date.now(), frames: await pg.evaluate(() => window.__bc.frames), cpu: cpuNow(), late: await pg.evaluate(() => perfStat.late) };
    await old.context().close();
    await pg.evaluate(() => window.bcBoard(false));
    log(`odświeżanie: nowa strona po ${((Date.now() - t0) / 1000).toFixed(1)} s, Chrome ${mb} → ${chromeMB()} MB`);
  } catch (e) {
    log("odświeżanie nie wyszło:", e.message, "— systemd uruchomi od nowa"); await stop(1);
  } finally { swapping = false; }
}
const swapTimer = setInterval(() => {
  if (MIN || swapping || !SWAP_AT.length) return;
  const hm = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Warsaw", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date());
  if (SWAP_AT.some((x) => x.padStart(5, "0") === hm) && swapDone !== hm) { swapDone = hm; swapPage(); }
}, 15000);
if (process.env.PFM_ODSWIEZ_TEST) setTimeout(swapPage, Number(process.env.PFM_ODSWIEZ_TEST) * 1000); // próba: odświeżenie po N s

ff.on("exit", async (code) => {
  if (MIN > 0 && code === 0) { report(); await stop(0); }
  log("ffmpeg zakończył się, kod", code); await stop(1);
});
process.on("SIGTERM", () => stop(0));
process.on("SIGINT", () => stop(0));

// ---------- Ocena testu ----------
function report() {
  const use = samples.slice(1); // pierwsze 10 s to rozbieg
  if (!use.length) { log("za krótki test"); return; }
  const avg = (k) => use.reduce((a, s) => a + s[k], 0) / use.length;
  const min = (k) => Math.min(...use.map((s) => s[k]));
  const last = use[use.length - 1];
  const r = {
    stacja: st0.psr, styl: st0.style, shader: SHADER || "960", okno: st0.view, webgl: st0.webgl, utracony_webgl: lost, rdzenie: allowed.size,
    strona_fps_sr: +avg("pageFps").toFixed(1), strona_fps_min: +min("pageFps").toFixed(1),
    ffmpeg_tempo_sr: +avg("speed").toFixed(3), ffmpeg_tempo_min: +min("speed").toFixed(3),
    zgubione_klatki: last.drop, powielone_klatki: last.dup, spoznione_kroki: use.reduce((a, s) => a + s.late, 0),
    cpu_sr: +avg("cpu").toFixed(0), cpu_max: +Math.max(...use.map((s) => s.cpu)).toFixed(0),
  };
  // Przyrost pamięci strony w MB na godzinę: prosta przez próbki od 3. minuty (wcześniej dochodzą próbki i pogłos).
  const mem = use.filter((x) => x.t - use[0].t > 120000 && x.rend > 0);
  if (mem.length > 10) {
    const mx = mem.reduce((a, x) => a + x.t, 0) / mem.length, my = mem.reduce((a, x) => a + x.rend, 0) / mem.length;
    const k = mem.reduce((a, x) => a + (x.t - mx) * (x.rend - my), 0) / mem.reduce((a, x) => a + (x.t - mx) ** 2, 0);
    r.strona_mb_start = mem[0].rend; r.strona_mb_koniec = mem[mem.length - 1].rend; r.strona_mb_na_h = Math.round(k * 3600000);
  }
  // Próg: strona ≥ 90% docelowych klatek (pętla obrazu ma sufit 30), ffmpeg nadąża (tempo ≥ 0,98),
  // procesor z zapasem (średnio ≤ 85%), dźwięk bez spóźnionych kroków.
  const ok = r.strona_fps_sr >= Math.min(FPS, 30) * 0.9 && r.ffmpeg_tempo_min >= 0.98 && r.cpu_sr <= 85 && r.spoznione_kroki === 0;
  r.werdykt = ok ? "OK: ten serwer wystarczy" : "ZA SŁABO: lżejszy styl, mniejsza rozdzielczość albo mocniejszy serwer";
  console.log("WYNIK " + JSON.stringify(r));
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### ${st0.psr} · ${st0.style} · ${allowed.size} rdz. · ${VW}x${VH}@${FPS}\n\`\`\`\n${JSON.stringify(r, null, 2)}\n\`\`\`\n`);
}

let stopping = false;
async function stop(code) {
  if (stopping) return new Promise(() => {}); // zabity ffmpeg woła stop() drugi raz: liczy się pierwszy kod wyjścia
  stopping = true;
  clearInterval(timer);
  try { ff && ff.kill("SIGINT"); } catch (e) {}
  // Zawieszona przeglądarka może się nie zamknąć: najwyżej 5 s, resztę sprząta systemd.
  try { await Promise.race([browser.close(), new Promise((ok) => setTimeout(ok, 5000))]); } catch (e) {}
  for (const k of kids) try { k.kill(); } catch (e) {}
  srv.close();
  process.exit(code);
}
