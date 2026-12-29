// Pomiar głośności wszystkich stacji (autor, 6.12.2026: „dźwięk ma być profesjonalny”, równo przy przełączaniu).
// Liczy się w chmurze (GitHub Actions, .github/workflows/loudness.yml), nie na komputerze autora.
//
//   node tests/loudness.mjs                 → wszystkie stacje, 4 stany danych, po 30 s
//   node tests/loudness.mjs --psr B0329,Vela --sec 20 --cond zapis
//   node tests/loudness.mjs --psr B2106 --layers   → każda warstwa stacji osobno (solo), względem stopy: do miksu
//   node tests/loudness.mjs --psr B2106 --target -13.7   → jedna stacja względem znanego poziomu reszty (szybko)
//
// Jak: ta sama aplikacja w Google Chrome bez okna (Chromium z Playwrighta nie dekoduje próbek m4a), dźwięk liczony
// offline (Tone.OfflineContext, jak w tools/render.mjs), więc wynik nie zależy od szybkości komputera. NOAA odcięte:
// gra zapis z 18.10 (te same melodie przy każdym pomiarze), losowanie z ziarnem. Gęstość i Bz ustawiane na sztywno
// w czterech stanach, bo od nich zależy, ile warstw gra. Głośność wg ITU-R BS.1770 (LUFS, jak w Spotify i YouTube),
// pierwsze 6 s (wejście warstw) pominięte.
import { chromium } from "playwright";
import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const ROOT = process.env.PFM_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arg = (k, d) => { const i = process.argv.indexOf("--" + k); return i > 0 ? process.argv[i + 1] : d; };
const SEC = parseFloat(arg("sec", "30")), SKIP = 6;
const CONDS = {
  zapis: null,                                   // jak w zapisie z 18.10
  spokój: { dens: 2, bz: 3, by: 0, wind: 380 },
  gęsto: { dens: 15, bz: 3, by: 0, wind: 620 },
  południe: { dens: 6, bz: -10, by: 0, wind: 500 }, // mroczna skala, bas z −Bz, mniej perkusji
};
const condList = arg("cond", Object.keys(CONDS).join(",")).split(",");

const types = { js: "text/javascript", css: "text/css", html: "text/html", json: "application/json", svg: "image/svg+xml", m4a: "audio/mp4", png: "image/png" };
const srv = http.createServer((q, r) => {
  let u = decodeURIComponent(q.url.split("?")[0]); if (u === "/") u = "/index.html";
  const f = path.join(ROOT, u);
  if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "content-type": types[u.split(".").pop()] || "application/octet-stream" }); r.end(d); });
}).listen(0);
const URL0 = `http://localhost:${srv.address().port}/?${process.env.PFM_QUERY ?? "dev"}`; // ?dev: także nowe stacje i nowe wersje (devGenre); PFM_QUERY= (puste): wersja dla wszystkich

const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] });

async function newPage() {
  const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
  page.on("pageerror", (e) => console.log("BŁĄD STRONY:", e.message));
  await page.route(/noaa\.gov/, (r) => r.abort());
  await page.addInitScript(() => {
    let x = 12345; Math.random = () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296);
    localStorage.setItem("pfm.seen", "1");
    // Tone 14: Transport, Draw i Destination przypięte do pierwszego kontekstu; pośrednik podaje te z offline.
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

const first = await newPage();
const ids = arg("psr", "") ? arg("psr").split(",") : await first.evaluate(() => PULSARS.map((p) => p.id));
const meta = await first.evaluate(() => Object.fromEntries(PULSARS.map((p) => [p.id, { genre: p.genre, label: GENRES[p.genre].label, level: GENRES[p.genre].level || 0 }])));
await first.close();

// Kilka przebiegów naraz (każdy liczy na jednym rdzeniu): --jobs, domyślnie tyle, ile rdzeni, najwyżej 4.
const JOBS = parseInt(arg("jobs", String(Math.min(4, (await import("os")).cpus().length))), 10);
// --layers: każda warstwa osobno (pozostałe wyciszone), nazwy z mix gatunku.
const LAYERS = process.argv.includes("--layers");
if (LAYERS) {
  const p = await newPage();
  for (const id of ids) meta[id].layers = await p.evaluate(async (id) => { selectPulsar(PULSARS.find((x) => x.id === id)); await initAudio(); return Object.keys(G.inst.mix); }, id);
  await p.close();
}
const rows = ids.map((id) => ({ id, ...meta[id], c: {} }));
const tasks = rows.flatMap((row) => condList.flatMap((cond) => (LAYERS ? [null, ...row.layers] : [null]).map((solo) => [row, cond, solo])));
await Promise.all(Array.from({ length: JOBS }, async () => {
  for (let t; (t = tasks.shift()); ) {
    const [row, cond, solo] = t, id = row.id;
    const page = await newPage();
    const r = await page.evaluate(async ([id, set, sec, skip, solo]) => {
      // Dane stoją: zapis z 18.10 zostaje (melodia z wiatru), a wartości stanu są zamrożone w target i cur.
      if (set) for (const [k, v] of Object.entries(set)) for (const o of [target, cur]) Object.defineProperty(o, k, { get: () => v, set() {}, configurable: true });
      window.applyLive = () => {}; window.frame = () => {};
      selectPulsar(PULSARS.find((p) => p.id === id));
      window.__off = true;
      const ctx = new Tone.OfflineContext(2, sec + skip, 48000);
      Tone.setContext(ctx);
      await initAudio(); await Tone.loaded();
      if (solo) for (const [k, n] of Object.entries(G.inst.mix)) if (k !== solo) n.output.volume.value = -120;
      stepCount = 0; schedulePulse(); A.master.volume.value = 0; playing = true;
      Tone.Transport.start(0);
      const t0 = performance.now();
      // Błąd z wnętrza planowania (np. Tone: „Start time must be…”) idzie dalej ze stosem, żeby było widać, który instrument.
      const buf = (await ctx.render().catch((e) => { throw new Error(`${id}: ${String(e.stack || e).replace(/\s*\n\s*/g, " | ")}`); })).get();
      const n0 = skip * 48000, L = buf.getChannelData(0).subarray(n0), R = buf.getChannelData(1).subarray(n0);
      let peak = 0; for (let i = 0; i < L.length; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
      return { ...loudness(L, R), peak: 20 * Math.log10(peak || 1e-9), secs: (performance.now() - t0) / 1000 };

      // BS.1770: filtr K (półka + górnoprzepustowy, 48 kHz), bloki 400 ms co 100 ms, bramki −70 i −10 LU.
      // Najgłośniejsze 3 s (short-term max, jak w EBU R128).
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
        const lk = (e) => -0.691 + 10 * Math.log10(e), mean = (a) => a.reduce((p, q) => p + q, 0) / a.length;
        const win = (blk, hop) => { const z = []; for (let s = 0; s + blk <= L.length; s += hop) { let e = 0; for (let i = s; i < s + blk; i++) e += ms[0][i] + ms[1][i]; z.push(e / blk); } return z; };
        const z = win(19200, 4800), g1 = z.filter((e) => lk(e) > -70);
        if (!g1.length) return { lufs: -Infinity, st: -Infinity };
        const g2 = g1.filter((e) => lk(e) > lk(mean(g1)) - 10);
        return { lufs: lk(mean(g2)), st: Math.max(...win(144000, 24000).map(lk)) };
      }
    }, [id, CONDS[cond], SEC, SKIP, solo]);
    if (solo) { (row.solo ||= {})[solo] = { ...(row.solo[solo] || {}), [cond]: r }; console.log(`${id} ${cond} solo ${solo}: ${r.lufs.toFixed(1)} LUFS`); await page.close(); continue; }
    row.c[cond] = r;
    console.log(`${id.padEnd(6)} ${row.label.padEnd(16)} ${cond.padEnd(9)} ${r.lufs.toFixed(1).padStart(6)} LUFS  max 3 s ${r.st.toFixed(1).padStart(6)}  szczyt ${r.peak.toFixed(1).padStart(5)} dBFS  (${r.secs.toFixed(1)} s)`);
    await page.close();
  }
}));
// Średnia energetyczna ze stanów: jedna liczba na stację.
for (const row of rows) {
  const v = Object.values(row.c).map((r) => r.lufs).filter(Number.isFinite);
  row.avg = v.length ? 10 * Math.log10(v.reduce((s, x) => s + 10 ** (x / 10), 0) / v.length) : -Infinity;
}

// Podsumowanie: odchylenie od mediany stacji i poprawka `level`, która by je wyrównała.
// --target: poziom pozostałych stacji podany wprost (pomiar jednej stacji w pracy, bez mierzenia reszty).
const med = arg("target", "") ? parseFloat(arg("target")) : [...rows.map((r) => r.avg)].sort((a, b) => a - b)[Math.floor(rows.length / 2)];
const lines = ["", `Średnia stacji (mediana): ${med.toFixed(1)} LUFS (od celu −14 LUFS: ${(med + 14 >= 0 ? "+" : "") + (med + 14).toFixed(1)} dB); najwyższy szczyt ${Math.max(...rows.flatMap((r) => Object.values(r.c).map((c) => c.peak))).toFixed(1)} dBFS`, "",
  `stacja  gatunek          ${condList.map((c) => c.padStart(9)).join("")}   średnio  od mediany  level teraz → nowy`];
for (const r of rows) {
  const d = r.avg - med, nl = Math.round((r.level - d) * 2) / 2;
  lines.push(`${r.id.padEnd(7)} ${r.label.padEnd(16)} ${condList.map((c) => (r.c[c]?.lufs ?? NaN).toFixed(1).padStart(9)).join("")}   ${r.avg.toFixed(1).padStart(7)}  ${(d >= 0 ? "+" : "") + d.toFixed(1)}`.padEnd(14 + 16 + 9 * condList.length + 24) + `  ${String(r.level).padStart(5)} → ${nl}`);
}
const spread = Math.max(...rows.map((r) => r.avg)) - Math.min(...rows.map((r) => r.avg));
lines.push("", `Rozrzut między stacjami: ${spread.toFixed(1)} dB (cel: najwyżej 1 dB)`);
// Warstwy: głośność każdej osobno i względem stopy (średnia energetyczna ze stanów).
if (LAYERS) for (const r of rows) {
  const avg = (o) => { const v = Object.values(o).map((x) => x.lufs).filter(Number.isFinite); return v.length ? 10 * Math.log10(v.reduce((s, x) => s + 10 ** (x / 10), 0) / v.length) : -Infinity; };
  const L = Object.fromEntries(Object.entries(r.solo || {}).map(([k, o]) => [k, avg(o)])), ref = L["Stopa"] ?? L["Kick"] ?? r.avg;
  lines.push("", `Warstwy ${r.id} (solo, LUFS; względem stopy):`);
  for (const [k, v] of Object.entries(L).sort((a, b) => b[1] - a[1])) lines.push(`  ${k.padEnd(16)} ${v.toFixed(1).padStart(6)}   ${(v - ref >= 0 ? "+" : "") + (v - ref).toFixed(1)}`);
}
console.log(lines.join("\n"));
fs.mkdirSync(path.join(ROOT, "tests/out"), { recursive: true });
fs.writeFileSync(path.join(ROOT, "tests/out/loudness.json"), JSON.stringify({ sec: SEC, conds: condList, median: med, rows }, null, 1));
await browser.close(); srv.close();
