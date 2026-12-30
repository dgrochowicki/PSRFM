// ---------- Broadcast: strona do transmisji 24/7 (docs/BROADCAST.md, etap 1) ----------
// Ładuje sam silnik (bez js/ui.js i reszty interfejsu) i podpina własne haki UI: napisy z danymi jak na filmach
// (tools/render.mjs, projekt autora z 10.12.2026), stan do diagnostyki i start bez klikania w kontrolowanej przeglądarce.
//   ?psr=B0329    stacja (jak w aplikacji: B0329, B0329+54, Vela…); bez tego B0329
//   &style=ridges styl obrazu. Pomiar 18.12.2026 (2 rdzenie, bez karty graficznej, 1280x720, 30 kl./s z kodowaniem H.264):
//                 ridges 28 kl./s, CPU 61%; waves 28 kl./s, CPU 71%; strings 3,5 i aurora 3,8 kl./s, CPU 95% i spóźnione
//                 kroki dźwięku (przeciążony procesor psuje też muzykę). marble i cymatics to WebGL, na procesorze ok. 1 kl./s.
//                 Na serwerze bez karty graficznej: ridges albo waves.
//                 Docelowo Marmur i Lot (autor, 18.12.2026). Lot jest jak na filmach: jaśniej (2) i z wycieczką po niebie.
//   &shader=960   szerokość, w jakiej liczą się style WebGL (domyślnie 960, jak w aplikacji)
//   &clean        bez napisów
//   &start        gra od razu (przeglądarka musi pozwalać na dźwięk bez kliknięcia: Chrome z --autoplay-policy=no-user-gesture-required)
const BQ = new URLSearchParams(location.search);
const BC = {
  started: false, startedAt: 0, frames: 0, lastFrameAt: 0, status: null, mel: null, lit: -1, litT: -9, err: null,
  station: null, switchedAt: Date.now(),
  overlay: !BQ.has("clean"),
};
// Lot jak na filmach: render --jasno 2 --tour (js/visual/flight.js); transmisja nie ma końca, więc wycieczka też nie.
window.__fltBoost = 2; window.__fltTour = Infinity;
// Mniej świecących gwiazd stojących w tle (autor, 21.12.2026: „za dużo w tle świecących gwiazd nieruszających się”).
// To prawdziwe gwiazdy z nieba, nieskończenie daleko, więc się nie zbliżają. Poświatę mają tylko najjaśniejsze (do 1,5 mag),
// reszta to przygaszone punkty, a najsłabsze (od 5 mag) znikają. Tylko w transmisji.
{
  const init = fltInit;
  fltInit = function (...a) {
    init(...a);
    FLT.sky = FLT.sky.filter((s) => s.mag < 5);
    for (const s of FLT.sky) s.mag = s.mag < 1.5 ? s.mag + 1 : Math.max(3.8, s.mag) + 0.9;
  };
}
// Kolor gwiazdy z B−V (kopia starColor z js/map.js, który tu nie jest ładowany): bez niej Lot stawał na pierwszej klatce.
function starColor(bv) {
  // B−V → przybliżony kolor gwiazdy, od niebieskiej do pomarańczowej.
  const t = clamp((bv + 0.3) / 2, 0, 1), st = [[155,176,255],[202,215,255],[248,247,255],[255,244,234],[255,210,161],[255,180,120]];
  const f = t * (st.length - 1), i = Math.min(st.length - 2, Math.floor(f)), k = f - i;
  return st[i].map((v, j) => Math.round(v + (st[i + 1][j] - v) * k));
}
// Style WebGL wyglądają dokładnie jak w aplikacji: 960 px, rozciągane w jakości „high”. &shader zmienia tylko tę szerokość.
// Mniejsze autor odrzucił (rozmyte, żyłki z pikseli), tak samo tańszy Marmur z żyłkami rysowanymi osobno („wygląda tanio”, 18.12.2026).
const SHADER_W = clamp(Number(BQ.get("shader")) || 960, 80, 1920);
runShader = function (S, dt, speed, set) {
  const k = Math.min(1, SHADER_W / W);
  shaderFrame(S, Math.round(W * k), Math.round(H * k), dt, speed, set);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(S.c, 0, 0, W, H);
};
// Utracony kontekst WebGL to pusty obraz przy pełnych klatkach: tools/broadcast.mjs uruchamia wtedy wszystko od nowa.
if (MARBLE) MARBLE.c.addEventListener("webglcontextlost", () => { BC.lost = true; });
BC.webgl = !!MARBLE; // bez WebGL Marmur po cichu rysuje Grzbiety: tools/broadcast.mjs pisze to w logu i w wyniku
window.__bc = BC; // diagnostyka dla tools/broadcast.mjs: czy gra, ile klatek, stan danych, spóźnione kroki (perfStat)

// Stacja i styl z adresu (podgląd w przeglądarce). Na serwerze nadpisuje je plik broadcast.json (bcConfig niżej).
const bKey = (s) => String(s).toLowerCase().replace(/[\s+\-−]/g, "").replace(/^psr/, "");
const findPsr = (s) => PULSARS.find((p) => [p.id, p.short, p.name].some((x) => bKey(x) === bKey(s))) || null;
psr = findPsr(BQ.get("psr") || "B0329") || PULSARS[0];
const wantStyle = BQ.get("style") || "ridges";
vis.style = STYLES[wantStyle] ? wantStyle : "ridges";

// ---------- Ustawienia streamu: broadcast.json (instrukcja dla operatora: docs/OBSLUGA-STREAMU.md) ----------
// tryb "jedna": gra pierwsza stacja z listy. "niebo": z listy ta, która jest teraz najwyżej nad „miejscem” (jak Auto
// w aplikacji). "rotacja": kolejno co "co_minut". Zmiana stacji w czasie grania jak w aplikacji (applyPulsarAudio:
// przygaśnięcie, przebudowa w ciszy, powrót), bez przerwy w transmisji. tools/broadcast.mjs sprawdza plik co minutę.
const PLACES = { szczecin: { lat: 53.4285, lon: 14.5528 }, warszawa: { lat: 52.2297, lon: 21.0122 }, greenwich: { lat: 51.4779, lon: 0 } };
const CFG = { tryb: "jedna", stacje: [psr], styl: vis.style, miejsce: PLACES.szczecin, co_minut: 60, since: Date.now() };
// Wysokość nad horyzontem (kopia pulsarAltitude z js/map.js, który tu nie jest ładowany, bo rysuje mapę).
function bcAltitude(p, loc, date = new Date()) {
  const R = Math.PI / 180, days = date.getTime() / 86400000 + 2440587.5 - 2451545;
  const gmst = ((18.697374558 + 24.06570982441908 * days) % 24 + 24) % 24, lst = (gmst + loc.lon / 15 + 24) % 24;
  const ha = (lst - p.ra) * 15 * R, lat = loc.lat * R, dec = p.dec * R;
  return Math.asin(clamp(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha), -1, 1)) / R;
}
// Która stacja ma grać teraz według ustawień.
function bcPick() {
  const list = CFG.stacje;
  if (CFG.tryb === "rotacja") return list[Math.floor(Date.now() / (CFG.co_minut * 60000)) % list.length]; // z zegara: po restarcie ta sama
  if (CFG.tryb === "niebo") {
    // Najwyżej na niebie; gdy żadna nie jest nad horyzontem, i tak ta najwyższa (stream nie milknie).
    // Bez skakania tam i z powrotem: zmiana dopiero, gdy nowa jest wyżej o 5° i obecna gra co najmniej 20 minut.
    const alt = (p) => bcAltitude(p, CFG.miejsce);
    const best = list.reduce((a, p) => (alt(p) > alt(a) ? p : a), list[0]);
    if (list.includes(psr) && best !== psr && (alt(best) - alt(psr) < 5 || Date.now() - BC.switchedAt < 20 * 60000)) return psr;
    return best;
  }
  return list[0];
}
function bcSwitch(p) {
  if (p === psr) return;
  psr = p;
  applyPulsarAudio();
  BC.mel = null; bcMelody();
  BC.switchedAt = Date.now();
  BC.station = p.id;
}
// Wołane przez tools/broadcast.mjs z zawartością broadcast.json. Zwraca, co przyjęto, albo błąd (wtedy nic się nie zmienia).
window.bcConfig = (raw) => {
  const err = (m) => ({ ok: false, msg: m });
  if (!raw || typeof raw !== "object") return err("plik nie jest obiektem JSON");
  const tryb = raw.tryb || "jedna";
  if (!["jedna", "niebo", "rotacja"].includes(tryb)) return err(`nieznany tryb „${tryb}” (jedna, niebo, rotacja)`);
  const names = Array.isArray(raw.stacje) ? raw.stacje : raw.stacja ? [raw.stacja] : [];
  if (!names.length) return err("brak stacji (\"stacje\": [\"B0329\", …])");
  const list = names.map(findPsr), bad = names.filter((n, i) => !list[i]);
  if (bad.length) return err(`nieznane stacje: ${bad.join(", ")}`);
  if (list.some((p) => GENRES[p.genre].silent)) return err("stacja bez muzyki na liście");
  const styl = raw.styl || CFG.styl;
  if (!STYLES[styl]) return err(`nieznany styl „${styl}”`);
  let miejsce = CFG.miejsce;
  if (typeof raw.miejsce === "string") { miejsce = PLACES[bKey(raw.miejsce)]; if (!miejsce) return err(`nieznane miejsce „${raw.miejsce}” (${Object.keys(PLACES).join(", ")} albo {"lat":…, "lon":…})`); }
  else if (raw.miejsce && Number.isFinite(raw.miejsce.lat) && Number.isFinite(raw.miejsce.lon)) miejsce = { lat: raw.miejsce.lat, lon: raw.miejsce.lon };
  const co = Number(raw.co_minut ?? CFG.co_minut);
  if (!(co >= 5)) return err("co_minut: co najmniej 5");
  Object.assign(CFG, { tryb, stacje: list, styl, miejsce, co_minut: co });
  vis.style = styl;
  bcSwitch(bcPick());
  return { ok: true, msg: `tryb ${tryb}, stacje ${list.map((p) => p.id).join(", ")}, styl ${styl}; gra ${psr.id}` };
};
// Niebo się obraca, zegar rotacji idzie: co minutę sprawdzamy, czy pora na inną stację.
setInterval(() => { if (CFG.tryb !== "jedna") bcSwitch(bcPick()); }, 60000);

// Nazwa nuty melodii (kopia melNoteName z js/ui.js, który tu nie jest ładowany).
function bcNoteName(deg) {
  if (G && G.inst && G.inst.melHz && G.make === GENRES[psr.genre].make) {
    const midi = Math.round(Tone.Frequency(G.inst.melHz(deg)).toMidi());
    return FLAT_NAMES[((midi % 12) + 12) % 12];
  }
  const g = GENRES[psr.genre], sc = g.scales || ["major", "minor"], scale = SCALES[sc[mood === "dark" ? 1 : 0]] || Object.values(SCALES)[0];
  return FLAT_NAMES[((midiOf(62 + M.tr, scale, deg + (g.melShift || 0)) % 12) + 12) % 12];
}
function bcMelody() {
  try { const m = windMelody(); BC.mel = m ? m.map((d) => (d == null ? null : bcNoteName(d))) : null; } catch (e) { BC.mel = null; }
}

// ---------- Haki UI ----------
UI.status = (st) => { BC.status = st; bcMelody(); };
UI.mel = (i, name) => { BC.lit = i; BC.litT = performance.now() / 1000; if (name && BC.mel && BC.mel[i]) BC.mel[i] = name; };
UI.frame = (t) => {
  BC.frames++; BC.lastFrameAt = t;
  if (BQ.has("novis")) return true; // pomiar pamięci (broadcast-pamiec.yml): bez rysowania obrazu i napisów
  if (BC.overlay) drawBcOverlay(t / 1000);
  return false;
};
UI.resize = () => {
  const ov = $("ov");
  ov.width = innerWidth * DPR; ov.height = innerHeight * DPR;
};

// ---------- Napisy (jak drawOverlay w tools/render.mjs) ----------
// Rysowane na osobnym płótnie nad obrazem, tylko 4 razy na sekundę: dane zmieniają się wolno, a tekst z cieniem kosztuje.
const ovG = $("ov").getContext("2d");
let ovNext = 0;
function drawBcOverlay(t) {
  const glowFor = (GENRES[psr.genre].melGlow || 0) + 2.2; // do końca gaśnięcia nuty (hold + fade niżej)
  if (t < ovNext && t - BC.litT > glowFor) return; // nuta melodii świeci i gaśnie: odświeżaj co klatkę, żeby było płynnie
  ovNext = t + 0.25;
  const c = ovG, w = c.canvas.width, h = c.canvas.height, k = h / 1080, Mg = 40 * k, LH = 29 * k;
  const GREY = "rgba(255,255,255,0.72)", WHITE = "#fff";
  c.clearRect(0, 0, w, h);
  c.save();
  c.font = `${22 * k}px "JetBrains Mono", ui-monospace, monospace`;
  c.textBaseline = "middle"; c.textAlign = "left";
  c.shadowColor = "rgba(0,0,0,0.55)"; c.shadowBlur = 6 * k;
  const line = (x, y, parts) => {
    for (const [txt, col, q] of parts) {
      c.fillStyle = col; c.fillText(txt, x, y);
      if (q > 0) { // poświata nuty: to samo słowo jeszcze raz, z białym rozmyciem
        c.save(); c.shadowColor = `rgba(255,255,255,${(0.9 * q).toFixed(3)})`; c.shadowBlur = 14 * k; c.fillText(txt, x, y); c.restore();
      }
      x += c.measureText(txt).width;
    }
  };
  // Układ 1:1 z projektu autora (10.12.2026), jak drawOverlay w tools/render.mjs; zmienia się tylko napis u góry:
  // LIVE przy danych na żywo, RECORDED tylko, gdy naprawdę gra zapis z 18.10 (onRecording); krótka przerwa w NOAA
  // to wciąż ostatni pomiar na żywo, jak „waiting for NOAA” w aplikacji.
  const rec = onRecording(), held = !rec && !(BC.status && BC.status.cls === "on");
  const top = rec ? "RECORDED DATA · NOAA, L1" : held ? "LIVE · WAITING FOR NOAA" : "LIVE DATA · NOAA, L1";
  // Prawa kolumna stoi tam, gdzie na filmach (szerokość napisu RECORDED), przy każdym napisie u góry. Przesuwa się w lewo
  // tylko, gdy melodia się nie mieści (przy gęstym wietrze do 10 nut; na filmach było ich mniej).
  const melTxt = "MELODY" + (BC.mel ? BC.mel.filter(Boolean).map((n) => " " + n).join("") : " –");
  const rx = w - Mg - Math.max(c.measureText("RECORDED DATA · NOAA, L1").width, c.measureText(melTxt).width);
  line(rx, 54 * k, [[top, GREY]]); line(rx, 91 * k, [["_", GREY]]);
  const g = GENRES[psr.genre], f = psrFacts(psr);
  const left = [psr.name.includes(psr.short) ? psr.name : psr.short, (BQ.get("genre") || g.label).toUpperCase(),
    g.flashes ? `${fmt(1 / psr.P, 1)} FLASHES/s` : `${f.bpm} BPM`, `PSR rotation ${f.per}`];
  const yl = 816 * k - (left.length - 1) * LH;
  left.forEach((txt, i) => line(Mg, yl + i * LH, [[txt, i ? GREY : WHITE]]));
  line(Mg, 852 * k, [["_", GREY]]);
  // Grająca nuta: pełna biel z lekką poświatą, potem łagodnie gaśnie (autor, 21.12.2026: żółtej nie było widać; gdyby i to nie
  // pomogło, podkreślenie). Pozostałe nuty jak reszta napisów, nie przyciemniać (autor: „nie pasuje do interfejsu”).
  // Na stacjach z wolno narastającą nutą (melGlow) gaśnie dłużej.
  const hold = 0.8, fade = 1.2 + (g.melGlow || 0);
  const lit = clamp(1 - (t - BC.litT - hold) / fade, 0, 1);
  const mel = [["MELODY", GREY]];
  if (BC.mel) BC.mel.forEach((n, i) => {
    if (!n) return;
    const q = i === BC.lit ? lit : 0;
    mel.push([" " + n, `rgba(255,255,255,${(0.72 + 0.28 * q).toFixed(3)})`, q]);
  });
  else mel.push([" –", GREY]);
  const right = [
    [[`SOLAR WIND ${fmt(cur.wind, 1)} km/s`, GREY]],
    mel,
    [[`DENSITY ${fmt(cur.dens, 1)} p/cm³`, GREY]],
    [["MAGNETIC FIELD", GREY]],
    [[`By ${fmt(cur.by, 1)} nT Bz ${fmt(cur.bz, 1)} nT`, cur.bz < -2 ? WHITE : GREY]],
    [[`KP ${fmt(cur.kp, 1)}`, GREY]],
    [[`SOLAR FLARE ${xrayClass(target.xray).letter}`, GREY]],
  ];
  const yr = 816 * k - (right.length - 1) * LH;
  right.forEach((parts, i) => line(rx, yr + i * LH, parts));
  line(rx, 852 * k, [["_", GREY]]);
  c.restore();
}

// Krótszy ogon melodii w B0809 (30.12.2026, przerwa 5,5 s o 17:43 UTC): przy zmianie akordu (stary gaśnie 7 s, nowy narasta)
// i najgęstszej melodii z wiatru (8–9 nut/s) naraz brzmi ok. 25 nut Rhodesa z FM i wątek dźwięku przekracza rdzeń (dozór: 97,5%),
// więc Chrome podaje ciszę. Nuta melodii wybrzmiewa po puszczeniu 0,8 s zamiast 2,5 s (w pogłosie prawie niesłyszalne), więc naraz
// brzmi ich ok. 40% mniej. Tylko w transmisji, aplikacja bez zmian.
{
  const make0 = GENRES.void2.make;
  GENRES.void2.make = function (B) {
    const r = make0.call(this, B);
    try { if (r.mix.Melodia && r.mix.Melodia.set) r.mix.Melodia.set({ envelope: { release: 0.8 } }); } catch (e) { console.warn("void2: ogon melodii", e); }
    return r;
  };
}

// ---------- Start dźwięku (jak przycisk Play w js/ui.js) ----------
// Lżejsze filtry (21.12.2026): filtr z podłączonym LFO liczy współczynniki dla każdej próbki, choć fala trwa kilkanaście
// sekund. Raz na 128 próbek (3 ms) brzmi tak samo, a wątek dźwięku ma zapas i nie robi dziur. Tylko w transmisji.
{
  const make = BaseAudioContext.prototype.createBiquadFilter;
  BaseAudioContext.prototype.createBiquadFilter = function () {
    const f = make.call(this);
    if (this instanceof AudioContext) BC.ctx = this; // prawdziwy kontekst przeglądarki, do zegara obrazu niżej
    for (const p of [f.frequency, f.detune, f.Q, f.gain]) p.automationRate = "k-rate";
    window.__bcFilters = (window.__bcFilters || 0) + 1;
    return f;
  };
}
// Zegar obrazu (21.12.2026). Tone.Draw patrzy na zegar dźwięku, a ten przy dużym buforze skacze co ćwierć sekundy: błyski i nuty
// wypadały nierówno, a spóźnione o ponad 0,25 s przepadały. getOutputTimestamp mówi, co słychać teraz, ale też skokami, więc
// bierzemy średnią z ostatnich 12 s (odczyt co 10 ms, w porcjach po 1 s). Sam zegar dźwięku plus stała nie wystarczał: droga do
// karty dźwiękowej zmienia się o 0,2 s. BC_LAG to reszta drogi do nagrania, zmierzona przez &sync (PFM_SYNC=1, tools/zgranie.py).
let bcOff = null;
const BC_LAG = Number(BQ.get("lag") ?? 0.38), bcSums = [];
function bcClock() {
  const o = BC.ctx && BC.ctx.getOutputTimestamp();
  if (!o || !(o.contextTime > 0)) return;
  const p = performance.now() / 1000, v = p - o.contextTime, k = Math.floor(p);
  const last = bcSums[bcSums.length - 1];
  if (last && last.k === k) { last.s += v; last.n++; } else bcSums.push({ k, s: v, n: 1 });
  while (bcSums[0].k < k - 12) bcSums.shift();
  bcOff = bcSums.reduce((a, b) => a + b.s / b.n, 0) / bcSums.length + BC_LAG;
}
// &sync: test zgrania obrazu z dźwiękiem, biały kwadrat w lewym górnym rogu na każdy błysk (stopę). Nie zostawiać na streamie.
if (BQ.has("sync")) {
  const sq = document.createElement("div"), pulse = vis.pulse;
  sq.style.cssText = "position:fixed;left:0;top:0;width:32px;height:32px;background:#000;z-index:99"; document.body.append(sq);
  vis.pulse = function (...a) { sq.style.background = "#fff"; setTimeout(() => { sq.style.background = "#000"; }, BC.syncN === 10 ? 900 : 300); return pulse.apply(this, a); };
}
function bcDrawClock() {
  setInterval(bcClock, 10);
  Tone.Draw.schedule = function (cb, time) {
    const t = Tone.Time(time).toSeconds();
    if (bcOff == null) bcClock();
    const wait = bcOff == null ? 0 : (t + bcOff) * 1000 - performance.now();
    // Test &sync: dziesiąty błysk muzyki jest dłuższy, żeby nie pomylić się o cały takt.
    if (BQ.has("sync") && String(cb).includes("vis.pulse")) { const n = (BC.pulses = (BC.pulses || 0) + 1), f = cb; cb = () => { BC.syncN = n; f(); }; }
    BC.draw = (BC.draw || 0) + 1; if (wait < -50) BC.drawLate = (BC.drawLate || 0) + 1;
    setTimeout(cb, Math.max(0, wait));
    return this;
  };
}
// Bez ogranicznika w AudioWorklet (21.12.2026): z nim Chrome liczy muzykę w osobnym wątku i każde spóźnienie to od razu cisza,
// choć karta dźwiękowa ma jeszcze ok. 0,7 s zapasu. Bez niego spóźnienie znika w tym zapasie. Dźwięk wychodzi o 6 dB ciszej,
// a podniesienie i ogranicznik −1 dBFS (5 ms / 150 ms, jak w aplikacji) robi ffmpeg w tools/broadcast.mjs.
masterLimiter = async () => new Tone.Gain(0.5);
// Warstwy wspólne, których teraz nie słychać (ściszone do −60…−80 dB), odłączamy: Chrome liczy tylko to, co dochodzi do
// wyjścia. Bas z Bz wraca, gdy Bz zbliża się do zera, poświata przed Kp 4, ton pulsara przy szybkich stacjach,
// tło rozbłysku na czas rozbłysku M i X (21.12.2026). Głośności i brzmienia bez zmian, tylko w transmisji.
const bcLinks = new Map();
function bcLink(name, node, dest, on) {
  if ((bcLinks.get(name) ?? true) === on) return;
  if (on) node.connect(dest); else node.disconnect(dest);
  bcLinks.set(name, on);
}
let bcSwellUntil = 0;
function bcIdleLayers() {
  if (!A || !BC.started || Date.now() - BC.startedAt < 5000) return;
  if (!A.swellEnv.bcWrap) {
    A.swellEnv.bcWrap = true;
    const play = A.swellEnv.triggerAttackRelease;
    A.swellEnv.triggerAttackRelease = function (...x) { bcSwellUntil = Date.now() + 30000; bcLink("rozbłysk", A.swellEnv, A.rev, true); return play.apply(this, x); };
  }
  bcLink("rozbłysk", A.swellEnv, A.rev, Date.now() < bcSwellUntil);
  bcLink("ton", A.starVol, A.rev, M.kind === "tone" || A.starVol.volume.value > -75);
  bcLink("bas z Bz", A.droneVol, A.lim, cur.bz < 0.5 || A.droneVol.volume.value > -65);
}
async function bcStart() {
  if (BC.started) return;
  try {
    if (!window.Tone) throw new Error("Tone.js didn't load");
    if (!A) await initAudio();
    await Tone.loaded();
    if (Tone.getContext().rawContext.state !== "running") await Tone.getContext().rawContext.resume();
    if (Tone.getContext().rawContext.state !== "running") throw new Error("audio blocked (autoplay)");
    // Duży bufor dźwięku (--abuf w tools/broadcast.mjs) przesuwa zegar skokami do ok. 0,2 s, więc nuty planujemy dalej
    // naprzód niż w aplikacji (0,1 s). Tu nikt nie klika Play i Stop, opóźnienie nie przeszkadza (21.12.2026).
    Tone.getContext().lookAhead = 1; Tone.getContext().updateInterval = 0.05;
    bcDrawClock();
    stepCount = 0; schedulePulse(); A.master.volume.rampTo(G?.silent ? -80 : 0, 0.1);
    if (!BQ.has("nomusic")) Tone.Transport.start("+0.1"); // nomusic: pomiar pamięci bez nut (broadcast-pamiec.yml)
    playing = true;
    if (M.kind === "tone") if (!G?.pulseBurst) A.starVol.volume.rampTo(M.f < 20 ? -28 : M.f < 100 ? -33 : M.f < 400 ? -32 : -40, 1.5);
    BC.started = true; BC.startedAt = Date.now(); BC.err = null;
    $("go").classList.remove("show");
  } catch (e) {
    BC.err = e.message;
    $("go").classList.add("show"); // ręcznie (podgląd w zwykłej przeglądarce): kliknięcie uruchamia
  }
}
window.bcStart = bcStart;
// Plansza „back in a moment” (22.12.2026). Proces strony w Chrome rośnie o ok. 300 MB na godzinę, więc tools/broadcast.mjs
// kilka razy na dobę wczytuje świeżą stronę bez zrywania transmisji: stara ścisza się i pokazuje planszę, nowa zdejmuje ją po starcie.
window.bcBoard = (on) => {
  const b = $("back"); b.style.transition = ""; b.classList.toggle("show", on);
  if (A && on) A.master.volume.rampTo(-80, 1.5);
};
$("go").onclick = bcStart;

// ---------- Pętle (jak w js/ui.js, bez panelu danych) ----------
// Aplikacja czeka na następną klatkę zegarem liczonym od początku rysowania (nextFrame w js/visual/core.js), więc przy długim
// rysowaniu (serwer bez karty graficznej, ok. 25 ms) wychodziło 24 kl./s zamiast 30 i obraz lekko szarpał. Tu pytamy przy
// każdym odświeżeniu ekranu, a frame() sam rysuje co drugie (21.12.2026).
nextFrame = () => requestAnimationFrame(frame);
setInterval(() => {
  stepData();
  if (vis.style === "waves") emitWave();
  updateAudioParams();
  bcIdleLayers();
}, 100);
// Melodia z wiatru zmienia się z każdym pomiarem (co minutę); nazwy nut odświeżamy co 15 s.
setInterval(bcMelody, 15000);

addEventListener("resize", resize);
resize();
enterMode("live");
applyPulsarAudio();
requestAnimationFrame(frame);
if (BQ.has("start")) bcStart(); else $("go").classList.add("show");

// ---------- Zapis zdarzeń w muzyce (26.12.2026, autor: „dopisz zapis zdarzeń”) ----------
// Szukamy, co dzieje się w muzyce w chwili przerw w dźwięku (tools/dozor.py: przy dłuższych przerwach wątek dźwięku liczy
// więcej, a procesora nie brakuje). Co 10 s jedna linia do logu transmisji (console.warn przechodzi do journalctl jako
// „strona: …”): ile nut weszło w każdej sekundzie (szczyt i średnia) i sekundy zdarzeń: akord, nowe dane, zmiana formy, rozbłysk.
// Sekunda to chwila zaplanowania nuty (ok. 0,1 s przed zagraniem). Wyłączenie: &bez-zdarzen w adresie strony.
if (!BQ.has("bez-zdarzen")) {
  const ev = { notes: new Map(), marks: [] };
  const sec = () => new Date().toTimeString().slice(0, 8);
  const tick = () => { const s = sec(); ev.notes.set(s, (ev.notes.get(s) || 0) + 1); };
  const mark = (what) => ev.marks.push(`${what} ${sec().slice(3)}`);
  const wrap = (obj, name, f) => { const o = obj && obj[name]; if (typeof o === "function") obj[name] = function (...a) { f(...a); return o.apply(this, a); }; };
  // Synth, FMSynth, Sampler… mają własne triggerAttack (Monophonic), więc owijamy każdy prototyp, który je ma, raz.
  const own = new Set();
  for (const k of ["Synth", "MonoSynth", "FMSynth", "AMSynth", "DuoSynth", "MembraneSynth", "MetalSynth", "NoiseSynth", "PluckSynth", "Sampler", "Instrument"])
    for (let pr = Tone[k] && Tone[k].prototype; pr && pr !== Object.prototype; pr = Object.getPrototypeOf(pr))
      if (Object.prototype.hasOwnProperty.call(pr, "triggerAttack")) own.add(pr);
  // PolySynth gra przez swoje głosy (policzone wyżej), więc go nie liczymy osobno.
  if (Tone.PolySynth) own.delete(Tone.PolySynth.prototype);
  for (const pr of own) wrap(pr, "triggerAttack", tick);
  wrap(Tone.Player.prototype, "start", tick);
  wrap(vis, "chord", () => mark("akord"));
  wrap(vis, "flare", () => mark("rozbłysk"));
  wrap(window, "applyLive", () => mark("dane"));
  let form = "";
  setInterval(() => {
    const f = typeof formState === "function" ? formState() : "";
    if (f !== form) { if (form) mark(`forma: ${f}`); form = f; }
  }, 1000);
  setInterval(() => {
    const now = sec(), v = [...ev.notes].filter(([s]) => s !== now);
    if (!v.length && !ev.marks.length) return;
    let top = ["–", 0], sum = 0;
    for (const [s, n] of v) { sum += n; if (n > top[1]) top = [s, n]; ev.notes.delete(s); }
    console.warn(`zdarzenia: nut/s szczyt ${top[1]} o ${top[0].slice(3)}, średnio ${(sum / Math.max(1, v.length)).toFixed(1)}${ev.marks.length ? " · " + ev.marks.join(", ") : ""}`);
    ev.marks = [];
  }, 10000);
}
