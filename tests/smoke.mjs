// Test dymny: strona bez błędów, dźwięk startuje, każdy gatunek gra, rytm i Stop działają, screenshoty stylów.
// Uruchomienie: node tests/smoke.mjs (wymaga: npm i -D playwright && npx playwright install chromium)
import pw from "playwright";
const { chromium } = pw;
import { mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const out = join(root, "tests", "out");
mkdirSync(out, { recursive: true });

const server = createServer(async (req, res) => {
  try {
    const url = decodeURIComponent(req.url.split("?")[0]);
    const path = join(root, url === "/" ? "index.html" : url);
    const body = await readFile(path);
    const type = { html: "text/html; charset=utf-8", css: "text/css", js: "text/javascript" }[path.split(".").pop()] || "application/octet-stream";
    res.writeHead(200, { "content-type": type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(4174);

const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"] });
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
// Okienko powitalne (pierwsze wejście) zasłaniałoby przyciski: test udaje, że już tu był.
await page.addInitScript(() => localStorage.setItem("pfm.seen", "1"));
const errors = [];
// Przy błędzie także stacja, która wtedy grała, i miejsce w kodzie (13.12.2026: błąd Tone „Start time…” wracał losowo).
const where = async () => { try { return await page.evaluate(() => (typeof psr !== "undefined" && psr ? psr.id : "?")); } catch (e) { return "?"; } };
page.on("pageerror", async (e) => errors.push(`${e.message} [stacja ${await where()}] ${(e.stack || "").split("\n").slice(1, 6).map((l) => l.trim()).join(" < ")}`));
page.on("console", async (m) => { if (m.type() !== "error") return; const l = m.location() || {}; errors.push(`${m.text()} [stacja ${await where()}] ${l.url || ""}:${l.lineNumber ?? ""}`); });

await page.goto("http://localhost:4174/");
await page.waitForTimeout(6000);
console.log("status:", await page.textContent("#status"));
if (!(await page.evaluate(() => sheetOpen))) throw new Error("Aplikacja nie startuje od mapy.");
await page.evaluate(() => Object.defineProperty(navigator, "geolocation", {
  configurable: true,
  value: { getCurrentPosition(success, error) { error({ code: 1, PERMISSION_DENIED: 1 }); } },
}));
await page.click("#mAuto");
const autoSelection = await page.evaluate(() => ({
  enabled: document.querySelector("#mAuto").getAttribute("aria-pressed") === "true",
  fallback: document.querySelector("#autoStatus").textContent.includes("Using Szczecin."),
  selected: psr === highestPulsarAboveHorizon(DEFAULT_LOCATION)?.pulsar,
}));
if (!autoSelection.enabled || !autoSelection.fallback || !autoSelection.selected) {
  throw new Error("Automatyczny wybór pulsara nie działa z lokalizacją zastępczą.");
}
await page.evaluate(() => {
  const rect = sky.getBoundingClientRect();
  if (SPH.on) { // telefon: stuknięcie w pulsar widoczny na kuli
    const p = PULSARS.find((item) => item !== psr && item.sx != null);
    for (const type of ["pointerdown", "pointerup"]) sky.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 7, clientX: rect.left + p.sx, clientY: rect.top + p.sy }));
    return;
  }
  const p = PULSARS.find((item) => item !== psr);
  const point = skyXY(p.ra, p.dec);
  sky.dispatchEvent(new MouseEvent("click", { bubbles: true, clientX: rect.left + point.x, clientY: rect.top + point.y }));
});
const manualSelection = await page.evaluate(() => document.querySelector("#mAuto").getAttribute("aria-pressed") === "false");
if (!manualSelection) throw new Error("Ręczny wybór pulsara nie wyłącza trybu automatycznego.");
await page.click(".mtop [data-view=vis]");
await page.click("#play");

const rms = () => page.evaluate(async () => {
  let s = 0, n = 0;
  for (let k = 0; k < 15; k++) { for (const v of A.wave.getValue()) { s += v * v; n++; } await new Promise((r) => setTimeout(r, 100)); }
  return Math.sqrt(s / n);
});

let failed = false;
for (const id of ["B0329", "B1919", "J2144", "B0626", "B0727", "Vela", "Crab", "J0437", "B2255", "Ter5", "B1706", "B1508", "B0031"]) {
  await page.evaluate((id) => selectPulsar(PULSARS.find((p) => p.id === id)), id);
  await page.waitForTimeout(4000);
  const r = await rms();
  const label = await page.evaluate(() => G.label);
  console.log(`${id.padEnd(8)} ${label.padEnd(16)} RMS ${r.toFixed(4)}`);
  if (!(r > 0.003)) failed = true;
}

// Pulsar bez muzyki (gatunek `soon`) jest cicho, a po nim następny znowu gra.
// Gatunek wraca dopiero po pomiarze: przy graniu stacja buduje się 0,12 s po wyborze (przygaśnięcie jak w radiu, 10.12.2026).
await page.evaluate(() => { const p = PULSARS.find((p) => p.id === "J0437"); window.__g = p.genre; p.genre = "soon"; selectPulsar(p); });
await page.waitForTimeout(3000);
const silentRms = await rms();
await page.evaluate(() => { PULSARS.find((p) => p.id === "J0437").genre = window.__g; });
await page.evaluate(() => selectPulsar(PULSARS.find((p) => p.id === "B0329")));
await page.waitForTimeout(3000);
const backRms = await rms();
console.log(`${silentRms < 0.001 && backRms > 0.003 ? "ok  " : "BŁĄD"} pulsar bez muzyki cicho: RMS ${silentRms.toFixed(4)}, potem ${backRms.toFixed(4)}`);
if (!(silentRms < 0.001 && backRms > 0.003)) failed = true;

// Pierwszy impuls po akcji; po ~45 s grania opóźnienie z przeliczania czasu byłoby już wyraźne.
const firstPulseAfter = (action) => page.evaluate(async (action) => {
  window.pulseTimes = [];
  const t0 = performance.now();
  new Function(action)();
  while (!window.pulseTimes.length && performance.now() - t0 < 5000) await new Promise((r) => setTimeout(r, 20));
  return (performance.now() - t0) / 1000;
}, action);
const check = (ok, text) => { console.log(`${ok ? "ok  " : "BŁĄD"} ${text}`); if (!ok) failed = true; };

await page.evaluate(() => {
  const original = onPulse;
  window.onPulse = (t) => { window.pulseTimes?.push(t); original(t); };
  selectPulsar(PULSARS.find((p) => p.id === "B0329"));
});
await page.waitForTimeout(500);
const afterSwitch = await firstPulseAfter(`selectPulsar(PULSARS.find((p) => p.id === "B0626"))`);
check(afterSwitch < 1.3, `impuls po zmianie stacji: ${afterSwitch.toFixed(2)} s`);

await page.click("#play");
await page.waitForTimeout(500);
const afterRestart = await firstPulseAfter(`document.querySelector("#play").click()`);
check(afterRestart < 1, `impuls po Stop i Play: ${afterRestart.toFixed(2)} s`);

const timing = await page.evaluate(async () => {
  selectPulsar(PULSARS.find((p) => p.id === "B0329"));
  selectPulsar(PULSARS.find((p) => p.id === "Crab"));
  await new Promise((r) => setTimeout(r, 500));
  const echo = G.inst.nodes.find((n) => n instanceof Tone.FeedbackDelay); // echo trąbki Kraba, ćwierćnuta z kropką
  return { eighth: Tone.Time("8n.").toSeconds(), shared: A.delay.delayTime.value, quarter: Tone.Time("4n.").toSeconds(), dub: echo.delayTime.value };
});
check(Math.abs(timing.shared - timing.eighth) < 0.01 && Math.abs(timing.dub - timing.quarter) < 0.01, `echo w tempie: ${timing.shared.toFixed(3)} i ${timing.dub.toFixed(3)} s, ma być ${timing.eighth.toFixed(3)} i ${timing.quarter.toFixed(3)} s`);

const tune = await page.evaluate(() => ({ drone: A.drone.frequency.value, root: Tone.Frequency(E.m(0, -3), "midi").toFrequency() }));
check(Math.abs(tune.drone - tune.root) < 0.01, `bas z Bz w tonacji: ${tune.drone.toFixed(2)} Hz`);
const techno = await page.evaluate(() => bpmFor(PULSARS.find((p) => p.id === "B0626")));
check(Math.abs(techno - 125.9) < 0.1, `tempo B0626+24 (1:1): ${techno.toFixed(1)} BPM`);

// Melodia Ambientu z ostatnich 16 minut wiatru. Prawie płaski wiatr nie może jej sztucznie rozciągać.
const windMelody = await page.evaluate(() => {
  const saved = [mode, windTail];
  mode = "live";
  windTail = Array.from({ length: 17 }, (_, i) => 399 + i);
  const rising = windDegrees(4, 12), partials = windPartials();
  windTail = Array(17).fill(400);
  const flat = windDegrees(4, 12);
  windTail[6] = 410;
  const gusts = [4, 5, 6, 7].map(windChange);
  [mode, windTail] = saved;
  return { rising, flat, partials, gusts };
});
check(JSON.stringify(windMelody.gusts) === "[0,10,10,0]", `nuty przy zmianach wiatru: ${windMelody.gusts}`);
check(windMelody.partials.length === 16 && windMelody.partials.every((a) => a > 0) && windMelody.partials[15] > windMelody.partials[1] / 4, "barwa pada z wiatru");
const noteCounts = await page.evaluate(() => [0.5, 1, 2, 5, 15, 40].map((d) => melodyNotes(d)).join(","));
check(noteCounts === "4,5,6,8,10,10", `liczba nut z gęstości (0,5 1 2 5 15 40): ${noteCounts}`);
check(windMelody.rising[0] === 4 && windMelody.rising[15] === 12 && new Set(windMelody.flat).size === 1, `melodia z wiatru: ${windMelody.rising.join(" ")}`);

const flares = await page.evaluate(() => {
  const rows = (...fluxes) => fluxes.map(([flux, h], i) => ({ flux, time_tag: new Date(Date.UTC(2026, 10, 1, 12) + (h ?? i / 60) * 3600000).toISOString() }));
  const B = 3e-7, C = 2e-6, M = 2e-5, A1 = 5e-8;
  const seen = [], original = triggerFlare;
  window.triggerFlare = (level) => seen.push(level);
  xrayTag = null;
  const feed = { wind: 400, dens: 4, bz: 1, kp: 2, xray: C, flareLevel: 2 };
  applyLive({ ...feed, xrayTag: "t0" });
  applyLive({ ...feed, xrayTag: "t1" });
  applyLive({ ...feed, xrayTag: "t1" });
  window.triggerFlare = original;
  return {
    rise: newFlareLevel(rows([B], [C])), fromA: newFlareLevel(rows([A1], [C])), background: newFlareLevel(rows([C], [C])),
    secondMSoon: newFlareLevel(rows([M, 0], [B, 1], [M, 2])), secondMLater: newFlareLevel(rows([M, 0], [B, 2], [M, 4])),
    applied: seen,
  };
});
check(JSON.stringify(flares) === JSON.stringify({ rise: 2, fromA: 2, background: 0, secondMSoon: 0, secondMLater: 3, applied: [2] }), `rozbłyski: ${JSON.stringify(flares)}`);

const offline = await page.evaluate(async () => {
  const realFetch = window.fetch, saved = { ...target };
  lastLive ??= { wind: 450, dens: 3, bz: 1, kp: 2, time: new Date() };
  target.wind = lastLive.wind;
  window.fetch = () => Promise.reject(new Error("brak sieci"));
  await enterMode("live");
  await new Promise((r) => setTimeout(r, 1500));
  const result = { kept: target.wind === lastLive.wind, status: document.querySelector("#status").textContent };
  window.fetch = realFetch; Object.assign(target, saved);
  return result;
});
check(offline.kept && offline.status.includes("No new NOAA data"), `awaria sieci: ${offline.status}`);

const race = await page.evaluate(async () => {
  enterMode("live");
  await enterMode("storm");
  await new Promise((r) => setTimeout(r, 3000));
  return { mode, wind: target.wind };
});
check(race.mode === "storm" && race.wind === 780, `Burza w czasie pobierania: ${JSON.stringify(race)}`);

const resumed = await page.evaluate(async () => {
  await Tone.context.rawContext.suspend();
  dispatchEvent(new Event("pointerdown"));
  await new Promise((r) => setTimeout(r, 300));
  return Tone.context.state;
});
check(resumed === "running", `wznowienie dźwięku: ${resumed}`);

// Vela przy skrajnym losowaniu: dźwięki nie mogą wchodzić na siebie w czasie.
const glitchErrors = errors.length;
await page.evaluate(() => {
  window.realRandom = Math.random;
  Math.random = () => 0.01;
  selectPulsar(PULSARS.find((p) => p.id === "Vela"));
});
await page.waitForTimeout(3000);
await page.evaluate(() => { Math.random = window.realRandom; });
check(errors.length === glitchErrors, "Vela przy skrajnym losowaniu bez błędów");

// Po Stop ma być cisza, także przy mocnym Bz i po wybraniu gatunku z ciągłymi oscylatorami.
await page.click("#play");
const oldGone = await page.evaluate(() => { mode = "manual"; target.bz = cur.bz = -15; const old = G.bus; selectPulsar(PULSARS.find((p) => p.id === "J2144")); return old.lim.disposed; });
check(oldGone, "zmiana pulsara po Stop od razu usuwa poprzedni");
await page.waitForTimeout(6000);
const silence = await rms();
check(silence < 0.001, `cisza po Stop: RMS ${silence.toFixed(5)}`);
await page.click("#play");
await page.waitForTimeout(300);
const tailGate = await page.evaluate(() => A.revGate.gain.value);
check(tailGate < 0.01, `pogłos poprzedniego pulsara zamknięty po Play: ${tailGate.toFixed(3)}`);

// Każdy gatunek ma nazwane warstwy, a każdą da się wyciszyć.
const layers = await page.evaluate(async () => {
  const out = {};
  for (const p of PULSARS) {
    selectPulsar(p);
    const entries = layerEntries();
    out[p.genre] = entries.length && entries.every(([, , n]) => n.output && n.output.volume);
  }
  return out;
});
// Liczba gatunków na mapie (bez ?dev): 18 od 9.12.2026 (dwa techno, B2106 i B0919; House na B2334; Ambient „pustka” na B0809; Dub na B0820),
// 20 od 13.12.2026 (Ambient na B1946+35 i B1541+09), 21 od 30.12.2026 (Electro na B2306+55).
check(Object.keys(layers).length === 21 && Object.values(layers).every(Boolean), `warstwy do wyciszenia: ${Object.keys(layers).length} gatunków`);

for (const st of ["marble", "ridges", "waves", "cymatics", "aurora", "strings"]) {
  // Wybór stylu jest tylko pod ?dev, więc ustawiamy go wprost.
  await page.evaluate((x) => { vis.style = x; showStyle(); }, st);
  await page.waitForTimeout(2500);
  await page.screenshot({ path: join(out, `${st}.png`) });
}

// Fale: nowe rodzą się przy Słońcu, a rozbłysk biegnie szybciej od zwykłych.
const waves = await page.evaluate(() => {
  const before = WAVES.list.length;
  WAVES.nextAt = 0; WAVES.flare = 0; emitWave();
  const calm = WAVES.list[WAVES.list.length - 1];
  WAVES.nextAt = 0; WAVES.flare = 3; emitWave();
  const fast = WAVES.list[WAVES.list.length - 1];
  return { before, added: WAVES.list.length - before, faster: fast.speed > calm.speed * 2, flare: fast.flare };
});
check(waves.before > 0 && waves.added === 2 && waves.faster && waves.flare === 3, `fale: ${JSON.stringify(waves)}`);

// Słuchacz niczego nie wywołuje sam; narzędzia są tylko pod ?dev.
const listener = await page.evaluate(() => ["[data-mode=storm]", "#flare", "#toggleSliders"].map((q) => getComputedStyle(document.querySelector(q)).display === "none" || !!document.querySelector(q).closest(".dev-only") && getComputedStyle(document.querySelector(q).closest(".dev-only")).display === "none"));
check(listener.every(Boolean), `bez Burzy, rozbłysku i suwaków: ${listener}`);
const devPage = await browser.newPage();
await devPage.addInitScript(() => localStorage.setItem("pfm.seen", "1"));
await devPage.goto("http://localhost:4174/?dev");
await devPage.evaluate(() => setDataOn(true)); // przełącznik trybu jest na dole panelu danych (11.12.2026)
const devTools = await devPage.isVisible("[data-mode=storm]") && await devPage.isVisible("#flare");
// Nowe stacje i nowe wersje brzmienia (pola dev i devGenre w js/pulsars.js) są tylko pod ?dev i tam grają.
const devOnly = await devPage.evaluate(async () => {
  const p = PULSARS.find((x) => x.dev || x.devGenre);
  if (!p) return { none: true };
  selectPulsar(p); await initAudio(); await Tone.loaded();
  return { id: p.id, genre: p.genre, layers: layerEntries().length, ok: layerEntries().every(([, , n]) => n.output && n.output.volume) };
});
// Ścieżki (szkic pod ?dev): każda warstwa ma pas, zagrana nuta trafia do swojego pasa, rysowanie bez błędu.
const tracks = await devPage.evaluate(async () => {
  if (!G) { await initAudio(); await Tone.loaded(); } // bez stacji pod ?dev dźwięk jeszcze nie wystartował
  const own = Object.keys(G.inst.mix).length, i = TRK.lanes.findIndex((L, k) => Object.values(G.inst.mix)[k].triggerAttack);
  const node = Object.values(G.inst.mix)[i];
  if (i >= 0) node.triggerAttackRelease(node instanceof Tone.NoiseSynth ? 0.1 : "C4", 0.1, Tone.now() + 0.05, 0.5);
  vis.style = "tracks"; drawTracks(0.03, 1);
  return { lanes: TRK.lanes.length, own, notes: i >= 0 ? TRK.lanes[i].notes.length : -1, listed: STYLE_LIST.some(([k]) => k === "tracks") };
});
// Każda stacja (także nowe wersje gatunków pod ?dev) ma własne kolory Marmuru, a nie zapasowe z Ambientu.
const palettes = await devPage.evaluate(() => PULSARS.filter((p) => !MARBLE_PAL[p.genre]).map((p) => p.genre));
check(!palettes.length, `kolory stacji: ${palettes.length ? "brak dla " + palettes.join(", ") : "wszystkie"}`);
const tracksHidden = await page.evaluate(() => !STYLE_LIST.some(([k]) => k === "tracks"));
check(tracks.lanes === tracks.own && tracks.notes === 1 && tracks.listed && tracksHidden, `ścieżki pod ?dev: ${JSON.stringify(tracks)}, ukryte bez ?dev: ${tracksHidden}`);
const devHidden = await page.evaluate(() => !PULSARS.some((p) => p.dev));
check(devHidden && (devOnly.none || devOnly.ok), `nowe stacje tylko pod ?dev: ${JSON.stringify(devOnly)}, ukryte bez ?dev: ${devHidden}`);
await devPage.close();
// Link do stacji: ?psr= wybiera stację, a zmiana stacji zmienia adres.
const linkPage = await browser.newPage();
await linkPage.addInitScript(() => localStorage.setItem("pfm.seen", "1"));
await linkPage.goto("http://localhost:4174/?psr=B2106%2B44");
const link = await linkPage.evaluate(() => { const a = psr.id; selectPulsar(PULSARS.find((p) => p.id === "Vela"), true); return { a, url: location.search }; });
check(link.a === "B2106" && link.url === "?psr=Vela", `link do stacji: ${JSON.stringify(link)}`);
await linkPage.close();
// Strona startowa (24.12.2026): pierwsze wejście bez parametrów pokazuje landing; kliknięcie stacji zamyka go,
// wybiera ją i od razu gra; domek otwiera go znowu. Drugie wejście od razu do aplikacji.
const lpPage = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const lpErr = []; lpPage.on("pageerror", (e) => lpErr.push(`${e.message} ${(e.stack || "").split("\n").slice(1, 7).map((l) => l.trim()).join(" < ")}`));
await lpPage.goto("http://localhost:4174/");
await lpPage.waitForTimeout(1500);
const lp1 = await lpPage.evaluate(() => ({ shown: !$("landing").hidden, cards: document.querySelectorAll("#lpRow .lp-card").length, n: PULSARS.filter((p) => !GENRES[p.genre].silent).length }));
await lpPage.click("#lpRow .lp-card:nth-child(3)");
await lpPage.waitForFunction(() => playing, null, { timeout: 15000 }).catch(() => {});
const lp2 = await lpPage.evaluate(() => ({ hidden: $("landing").hidden, playing, sheet: sheetOpen, psr: psr.id, want: document.querySelector("#lpRow .lp-card:nth-child(3) b").textContent === psrTitle() }));
await lpPage.evaluate(() => document.querySelector(".vseg .home").click());
const lp3 = await lpPage.evaluate(() => !$("landing").hidden);
await lpPage.reload(); await lpPage.waitForTimeout(1000);
const lp4 = await lpPage.evaluate(() => $("landing").hidden);
await lpPage.close();
// Porównanie (24.12.2026): ta sama stacja z linku i zwykłe Play, bez strony startowej. Gdy tu też jest błąd, to nie landing.
const cmpPage = await browser.newPage();
const cmpErr = []; cmpPage.on("pageerror", (e) => cmpErr.push(`${e.message} ${(e.stack || "").split("\n").slice(1, 7).map((l) => l.trim()).join(" < ")}`));
await cmpPage.addInitScript(() => localStorage.setItem("pfm.seen", "1"));
await cmpPage.goto(`http://localhost:4174/?psr=${encodeURIComponent(lp2.psr)}`);
await cmpPage.waitForTimeout(1500);
await cmpPage.click("#play");
await cmpPage.waitForTimeout(3000);
await cmpPage.close();
console.log(`porównanie: ${lp2.psr} z linku i Play: ${cmpErr.length ? cmpErr.join(" | ") : "bez błędów"}`);
check(lp1.shown && lp1.cards === lp1.n && lp2.hidden && lp2.playing && lp2.sheet && lp2.want && lp3 && lp4 && !lpErr.length,
  `strona startowa: ${JSON.stringify({ lp1, lp2, domek: lp3, drugieWejscie: lp4, bledy: lpErr })}`);
check(devTools, "narzędzia widoczne pod ?dev");

// Otwarta mapa nie rysuje sceny pod spodem, a jej tło powstaje tylko raz.
const mapCost = await page.evaluate(async () => {
  let scene = 0, bases = 0;
  const style = STYLES[vis.style], base = renderSkyBase;
  STYLES[vis.style] = (...args) => { scene++; style(...args); };
  window.renderSkyBase = (...args) => { bases++; base(...args); };
  (sheetOpen ? closeSheet() : openSheet());
  await new Promise((r) => setTimeout(r, 1000));
  (sheetOpen ? closeSheet() : openSheet());
  STYLES[vis.style] = style; window.renderSkyBase = base;
  return { scene, bases };
});
// Na telefonie płaskiego tła nie ma (niebo od środka, js/skysphere.js), na komputerze powstaje raz.
const sphereMap = await page.evaluate(() => SPH.on);
check(mapCost.scene === 0 && mapCost.bases === (sphereMap ? 0 : 1), `koszt mapy: ${JSON.stringify(mapCost)}`);

// Telefon: niebo od środka. W spoczynku nic się nie rysuje; zmiana pulsara to przelot, który kończy się na nim.
const sphere = await page.evaluate(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  (sheetOpen ? closeSheet() : openSheet());
  // Najpierw niech ruch po zamknięciu karty się skończy (w chmurze bywa wolniej niż 0,8 s), potem spoczynek.
  for (let t = 0, d = -1; t < 4000 && d !== SPH.draws; t += 400) { d = SPH.draws; await wait(400); }
  const d0 = SPH.draws; await wait(1000); const idle = SPH.draws - d0;
  const target = PULSARS.find((p) => p.id === "Vela"); selectPulsar(target); await wait(2600);
  const f = sphV(SPH.cam.ra, SPH.cam.dec), on = Math.acos(Math.min(1, sphDot(f, target.sv))) / RAD;
  const shown = getComputedStyle(target.mk.el).visibility, pill = target.mk.el.classList.contains("sel");
  (sheetOpen ? closeSheet() : openSheet());
  return { on: SPH.on, idle, offDeg: +on.toFixed(1), shown, pill };
});
check(sphere.on && sphere.idle === 0 && sphere.offDeg < 12 && sphere.shown === "visible" && sphere.pill, `niebo od środka: ${JSON.stringify(sphere)}`);
await page.click(".mtop [data-view=map]");
await page.waitForTimeout(600);
await page.screenshot({ path: join(out, "map.png") });
await page.click(".mtop [data-view=vis]");

// Dane mają płynąć do muzyki także bez klatek, czyli w ukrytej karcie.
const hidden = await page.evaluate(async () => {
  window.requestAnimationFrame = () => 0;
  await new Promise((r) => setTimeout(r, 200));
  cur.wind = 300; target.wind = 800; mode = "manual";
  await new Promise((r) => setTimeout(r, 2000));
  return cur.wind;
});
check(hidden > 500, `dane bez klatek animacji: wiatr ${Math.round(hidden)} km/s`);

// Stereo z By: głos melodii idzie w prawo przy dodatnim By, w lewo przy ujemnym. Panorama goni By płynnie, więc 8 s na przejście.
const pan = await page.evaluate(async () => {
  const at = async (by) => { target.by = by; await new Promise((r) => setTimeout(r, 8000)); return G.bus.panners.map((p) => +p.pan.value.toFixed(2)); };
  return { right: await at(12), left: await at(-12) };
});
check(pan.right.length > 0 && pan.right.every((v) => v > 0.4) && pan.left.every((v) => v < -0.4), `stereo z By: ${JSON.stringify(pan)}`);

console.log(errors.length ? "Błędy:\n" + errors.join("\n") : "Bez błędów strony.");
await browser.close();
server.close();
process.exit(failed || errors.some((e) => !/Failed to load resource/.test(e)) ? 1 : 0);
