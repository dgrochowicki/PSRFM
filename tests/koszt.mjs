// Koszt liczenia dźwięku stacji (24.12.2026, przerwy w dźwięku transmisji przy szybkim wietrze).
// Liczy się w chmurze (.github/workflows/koszt.yml), nie na komputerze autora.
//
//   node tests/koszt.mjs                       → B0809, wiatr 350 i 650 km/s, gęsto; warstwy przy 650
//   node tests/koszt.mjs --psr B0329 --sec 30
//
// Jak: dźwięk liczony offline (Tone.OfflineContext, jak w tests/loudness.mjs) w 32 kHz i z lżejszymi filtrami, jak
// w transmisji (js/broadcast.js). Czas liczenia / długość dźwięku = jaka część rdzenia potrzebna do grania na żywo.
// Warstwa „bez X”: jej głos odłączony (reszta drogi, filtry i pogłosy, liczy się dalej). „Pusto”: wszystkie głosy odłączone,
// czyli koszt wspólnych efektów. Każdy przypadek dwa razy, na zmianę, jeden przebieg naraz (żeby nie przeszkadzały sobie).
import { chromium } from "playwright";
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const PSR = arg("psr", "B0809"), SEC = parseFloat(arg("sec", "40")), SR = 32000, REP = 2;
const CONDS = {
  wolno: { dens: 5, bz: 3, by: 0, wind: 350 },
  szybko: { dens: 5, bz: 3, by: 0, wind: 650 },
  gęsto: { dens: 15, bz: 3, by: 0, wind: 650 },
};

const types = { js: "text/javascript", css: "text/css", html: "text/html", json: "application/json", svg: "image/svg+xml", m4a: "audio/mp4", png: "image/png" };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": types[u.split(".").pop()] || "application/octet-stream" }); r.end(d); });
}).listen(0);
const URL0 = `http://localhost:${srv.address().port}/`;
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] });

async function newPage() {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on("pageerror", (e) => console.log("BŁĄD STRONY:", e.message));
  await page.route(/noaa\.gov/, (r) => r.abort());
  await page.addInitScript(() => {
    let x = 12345; Math.random = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
    localStorage.setItem("pfm.seen", "1");
    // Jak w transmisji: filtry liczą współczynniki raz na 128 próbek.
    const make = BaseAudioContext.prototype.createBiquadFilter;
    BaseAudioContext.prototype.createBiquadFilter = function () { const f = make.call(this); for (const p of [f.frequency, f.detune, f.Q, f.gain]) p.automationRate = "k-rate"; return f; };
    const noDraw = { schedule() { return this; }, cancel() { return this; } };
    let proxy = null;
    Object.defineProperty(window, "Tone", {
      configurable: true, get: () => proxy,
      set(v) {
        proxy = new Proxy(v, { get(t, k) {
          if (k === "Transport") return t.getContext().transport;
          if (k === "Draw") return window.__off ? noDraw : t.getContext().draw;
          if (k === "Destination") return t.getContext().destination;
          if (k === "context") return t.getContext();
          if (k === "start" && window.__off) return async () => {};
          return Reflect.get(t, k);
        } });
      },
    });
  });
  await page.goto(URL0);
  await page.waitForFunction(() => typeof onRecording === "function" && onRecording(), null, { timeout: 20000 });
  return page;
}

async function run(cond, off) {
  const page = await newPage();
  const r = await page.evaluate(async ([id, set, sec, sr, off]) => {
    for (const [k, v] of Object.entries(set)) for (const o of [target, cur]) Object.defineProperty(o, k, { get: () => v, set() {}, configurable: true });
    window.applyLive = () => {}; window.frame = () => {};
    selectPulsar(PULSARS.find((p) => p.id === id));
    window.__off = true;
    const ctx = new Tone.OfflineContext(2, sec, sr);
    Tone.setContext(ctx);
    await initAudio(); await Tone.loaded();
    const names = Object.keys(G.inst.mix);
    for (const k of names) if (off === "*" || off === k) { const n = G.inst.mix[k]; (n.disconnect ? n : n.output).disconnect(); }
    stepCount = 0; schedulePulse(); A.master.volume.value = 0; playing = true;
    Tone.Transport.start(0);
    const t0 = performance.now();
    await ctx.render();
    return { secs: (performance.now() - t0) / 1000, names };
  }, [PSR, CONDS[cond], SEC, SR, off]);
  await page.close();
  return r;
}

const first = await run("szybko", null);
const names = first.names;
const cases = [["wolno", null], ["szybko", null], ["gęsto", null], ["szybko", "*"], ...names.map((n) => ["szybko", n])];
const res = {};
for (let rep = 0; rep < REP; rep++) for (const [cond, off] of rep % 2 ? [...cases].reverse() : cases) {
  const r = await run(cond, off), key = `${cond}|${off ?? ""}`;
  (res[key] ||= []).push(r.secs);
  console.log(`${cond.padEnd(7)} ${(off === "*" ? "pusto" : off ? "bez " + off : "całość").padEnd(16)} ${r.secs.toFixed(2)} s`);
}
const pct = (key) => { const v = res[key]; return (Math.min(...v) / SEC) * 100; }; // najszybszy z powtórzeń: najmniej zakłóceń
const full = pct("szybko|");
const lines = ["", `${PSR}, ${SEC} s dźwięku w ${SR / 1000} kHz, lżejsze filtry; część rdzenia potrzebna do grania na żywo (mniej = lżej):`,
  `  wiatr 350 km/s, gęstość 5:  ${pct("wolno|").toFixed(1)}%`,
  `  wiatr 650 km/s, gęstość 5:  ${full.toFixed(1)}%`,
  `  wiatr 650 km/s, gęstość 15: ${pct("gęsto|").toFixed(1)}%`,
  `  wspólne efekty (wszystkie głosy odłączone): ${pct("szybko|*").toFixed(1)}%`,
  "", "Warstwy (wiatr 650, gęstość 5): ile oszczędza odłączenie głosu",
  ...names.map((n) => [n, full - pct(`szybko|${n}`)]).sort((a, b) => b[1] - a[1]).map(([n, d]) => `  ${n.padEnd(10)} ${(d >= 0 ? "" : "−") + Math.abs(d).toFixed(1)} pkt%`),
  "", "Powtórzenia (s): " + Object.entries(res).map(([k, v]) => `${k} ${v.map((x) => x.toFixed(1)).join("/")}`).join("; ")];
console.log(lines.join("\n"));
fs.mkdirSync(path.join(ROOT, "tests/out"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "tests/out/koszt.txt"), lines.join("\n"));
await browser.close(); srv.close();
