// ---------- Dźwięk: start, forma z danych, warstwy, zmiana pulsara, rozbłyski, Stop ----------
// Ile podnieść całość na wyjściu (dB), żeby stacje wyrównane do ok. −23 LUFS grały ok. −14 LUFS.
const MASTER_GAIN = 6;
// Ogranicznik z wyprzedzeniem (js/audio/limiter.worklet.js); bez AudioWorklet wbudowany z Tone.
async function masterLimiter() {
  try {
    const ctx = Tone.getContext(), v = document.querySelector('script[src*="player.js"]')?.src.split("?v=")[1] || "";
    // Prosto przez przeglądarkę, nie przez ctx.addAudioWorkletModule: Tone 14.8 pamięta tam tylko jeden moduł na
    // kontekst, więc nasz zająłby miejsce modułu Tone i BitCrusher (Vela) nie miałby swojego procesora (NotSupportedError).
    await ctx.rawContext.audioWorklet.addModule("js/audio/limiter.worklet.js?v=" + v);
    // Render filmów (tools/render.mjs) daje Tone zwykły kontekst przeglądarki; wtedy węzeł też zwykły, bez pośrednika Tone.
    if (window.BaseAudioContext && ctx.rawContext instanceof BaseAudioContext)
      return new AudioWorkletNode(ctx.rawContext, "pfm-limiter", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { ceiling: -1, lookahead: 0.005, release: 0.15 } });
    return ctx.createAudioWorkletNode("pfm-limiter", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: { ceiling: -1, lookahead: 0.005, release: 0.15 } });
  } catch (e) { console.warn("Ogranicznik AudioWorklet niedostępny:", e); return new Tone.Limiter(-1); }
}
async function initAudio() {
  await Tone.start();
  // Stop wycisza wyjście, bo część warstw (drony, bas z Bz) gra niezależnie od transportu.
  const master = new Tone.Volume(0);
  // Mastering (autor, 6.12.2026: „dźwięk ma być profesjonalny”, równo jak w serwisach). Stacje są wyrównane polem
  // level do ok. −23 LUFS (pomiar: tests/loudness.mjs w chmurze), a tu wspólnie dla wszystkich: podniesienie do ok.
  // −14 LUFS (Spotify, YouTube), porządek w najniższym basie, lekki kompresor sklejający, trochę powietrza w górze
  // i ogranicznik, żeby nic nie przesterowało. Analizatory obrazu biorą sygnał przed masteringiem.
  master.chain(
    new Tone.Gain(Tone.dbToGain(MASTER_GAIN)),
    new Tone.Filter({ type: "highpass", frequency: 28, rolloff: -24 }),
    new Tone.Compressor({ threshold: -16, ratio: 2, attack: 0.03, release: 0.25, knee: 8 }),
    new Tone.Filter({ type: "highshelf", frequency: 9000, gain: 1.5 }),
    await masterLimiter(),
    Tone.Destination,
  );
  const lim = new Tone.Limiter(-2).connect(master);
  const wave = new Tone.Waveform(512);
  master.connect(wave);
  const fft = new Tone.FFT(256);
  master.connect(fft);
  const rev = new Tone.Reverb({ decay: 9, preDelay: 0.05, wet: 0.5 });
  await rev.generate();
  const revGate = new Tone.Gain(1).connect(lim); // zamyka zamrożony ogon pogłosu starego pulsara przy Play
  rev.connect(revGate);
  const delay = new Tone.FeedbackDelay({ delayTime: "8n.", feedback: 0.38, wet: 0.35 }).connect(rev);

  // Warstwy wspólne dla wszystkich gatunków: bas przy Bz na południe, poświata przy wysokim Kp, sam pulsar.
  const droneVol = new Tone.Volume(-70).connect(lim);
  const droneFilter = new Tone.Filter(160, "lowpass").connect(droneVol);
  const drone = new Tone.FatOscillator("D1", "sawtooth", 14).connect(droneFilter).start();
  new Tone.LFO(0.08, 120, 400).connect(droneFilter.frequency).start();
  const starVol = new Tone.Volume(-80).connect(rev);
  const starFilter = new Tone.Filter(1400, "lowpass").connect(starVol);
  const star = new Tone.PulseOscillator(100, 0.85).connect(starFilter).start();
  const shimmerChorus = new Tone.Chorus(0.4, 3.5, 0.8).connect(rev).start();
  const shimmer = vol(new Tone.PolySynth(Tone.Synth, { oscillator: { type: "sine" }, envelope: { attack: 3, decay: 1, sustain: 0.8, release: 6 } }), -60).connect(shimmerChorus);
  // Rozbłysk jak w zwiastunie filmu: niskie uderzenie, które opada, i ciężki akord („braam”) z otwierającym się filtrem.
  const boom = vol(new Tone.MembraneSynth({ pitchDecay: 1.1, octaves: 2.5, oscillator: { type: "sine" }, envelope: { attack: 0.004, decay: 5, sustain: 0, release: 2 } }), -10);
  boom.connect(lim); boom.connect(rev);
  // Prawdziwy bęben wielki: uderzenie, a gdy wybrzmi, pocieranie membrany.
  const drumHit = vol(sampler({ C2: "wybuch-uderzenie" }, 2), -6);
  const drumRub = vol(sampler({ C2: "wybuch-pocieranie" }, 2), -14);
  for (const d of [drumHit, drumRub]) { d.connect(lim); d.connect(rev); }
  const braamF = new Tone.Filter({ frequency: 100, type: "lowpass", rolloff: -24, Q: 1.5 });
  const braamDist = new Tone.Distortion(0.45);
  const braamVol = new Tone.Volume(-16);
  braamF.chain(braamDist, braamVol, lim); braamVol.connect(rev);
  const braam = new Tone.PolySynth(Tone.Synth, { oscillator: { type: "fatsawtooth", count: 5, spread: 28 }, envelope: { attack: 0.06, decay: 2.5, sustain: 0.55, release: 4 } }).connect(braamF);
  const swellEnv = new Tone.AmplitudeEnvelope({ attack: 2, decay: 1, sustain: 0.3, release: 5 }).connect(rev);
  const swellFilter = new Tone.AutoFilter(0.15, 300, 4).connect(swellEnv).start();
  vol(new Tone.Noise("pink"), -14).connect(swellFilter).start();

  // Narastanie przed dropem (forma z Bz): różowy szum, filtr otwiera się w górę przez dwa takty.
  const riseVol = new Tone.Volume(-80);
  riseVol.connect(lim); riseVol.connect(rev);
  const riseF = new Tone.Filter({ frequency: 250, type: "bandpass", Q: 1.6 }).connect(riseVol);
  const riseNoise = new Tone.Noise("pink").connect(riseF); // gra tylko w czasie narastania, poza nim nie liczy się wcale

  A = { master, lim, wave, fft, rev, revGate, delay, droneVol, drone, starVol, star, shimmer, boom, drumHit, drumRub, braam, braamF, swellEnv, riseVol, riseF, riseNoise };
  Tone.Transport.scheduleRepeat(onStep, "16n");
  applyPulsarAudio();
}

// ---------- Forma z danych (autor, 19.11.2026) ----------
// Dotąd budowę utworu wyznaczał tylko zegar (frazy co 4 i 16 taktów), a skręt Bz przełączał skalę z taktu na takt.
// Skręt Bz na południe to teraz drop: dwa takty narastania (perkusja odchodzi, szum rośnie), ćwierćnuta ciszy
// i wejście wszystkiego w mrocznej skali. Powrót na północ: jasna skala i takt oddechu bez perkusji.
// Najwyżej raz na 3 minuty (pod ?dev raz na 20 s); częstsze skręty przełączają skalę po cichu, jak wcześniej.
// Gatunki z bitem (thin): gęstość wiatru wyraźnie poniżej swojej mediany z ostatnich 30 minut daje
// 8 taktów przerzedzenia bez perkusji. Warstwa, która gra sam błysk pulsara (pulseRole), zostaje zawsze.
const DRUM_ROLES = ["Stopa", "Stopa 2", "Stopa średnica", "Werbel", "Werbel szum", "Werbel cichy", "Klaps", "Rimshot", "Hi-hat", "Otwarty hi-hat", "Shaker", "Ride", "Perkusjonalia", "Impuls",
  "Kick", "Snare", "Clap", "Closed Hat", "Open Hat", "Toms"]; // Electro: nazwy warstw jak w nagraniu autora (29.12.2026)
const TURN_GAP_MS = () => (devMode ? 20e3 : 180e3);
const FORM = { phase: null, at: 0, lastTurn: -Infinity, thinUntil: -1, thinNext: 0, force: false, gone: new Set(), base: new Map() };
let densTail = [];

function densValues() {
  if (onRecording()) return Array.from({ length: 31 }, (_, i) => SNAP.dens[(replayIdx - 30 + i + SNAP.dens.length) % SNAP.dens.length]);
  if (mode === "live" && densTail.length >= 20) return densTail;
  return null;
}
// Ostatnie 3 minuty gęstości względem mediany z 30 minut; 1 = jak zwykle.
function densRatio() {
  const d = densValues();
  if (!d) return 1;
  const med = [...d].sort((a, b) => a - b)[d.length >> 1], now = d.slice(-3).reduce((a, b) => a + b, 0) / 3;
  return med > 0 ? now / med : 1;
}
function formLayers(all) {
  const keep = G.pulseRole || "Impuls";
  return Object.entries(G.inst.mix).filter(([name]) => name !== keep && (all ? !name.startsWith("Tło") && name !== "Szum" && name !== "Pad" : DRUM_ROLES.includes(name)));
}
function formOut(entries, t, dur) {
  for (const [name, node] of entries) {
    const key = `${psr.genre}:${name}`;
    if (mutedLayers.has(key) || !Number.isFinite(FORM.base.get(node))) continue;
    FORM.gone.add(node);
    node.output.volume.rampTo(-80, dur, t);
  }
}
function formIn(t, dur) {
  for (const node of FORM.gone) {
    const name = Object.keys(G.inst.mix).find((k) => G.inst.mix[k] === node);
    if (name && !mutedLayers.has(`${psr.genre}:${name}`)) node.output.volume.rampTo(FORM.base.get(node), dur, t);
  }
  FORM.gone.clear();
}
// Przed pierwszym taktem (Play, nowy pulsar): wszystko wraca, skala od razu według Bz.
function formReset(t) {
  // Poziomy warstw zapisane z make(); warstwa wyciszona pod ?dev ma swój zapis w savedLayerVolume.
  FORM.base = new Map(Object.entries(G.inst.mix).map(([name, node]) => {
    const key = `${psr.genre}:${name}`;
    return [node, mutedLayers.has(key) ? savedLayerVolume.get(key) : FORM.gone.has(node) ? FORM.base.get(node) : node.output.volume.value];
  }));
  formIn(t, 0.01); FORM.phase = null; FORM.thinUntil = -1; FORM.thinNext = 8;
  A.riseVol.volume.cancelScheduledValues(t); A.riseVol.volume.setValueAtTime(-80, t);
  if (A.riseNoise.state === "started") A.riseNoise.stop(t);
  mood = cur.bz < -2 ? "dark" : cur.bz > 0 ? "bright" : mood;
}
function formBar(t, bar, bs) {
  const step = Tone.Time("16n").toSeconds(), barSec = step * bs;
  if (FORM.phase === "build") {
    if (bar < FORM.at) return;
    // Drop: wszystko wraca naraz w mrocznej skali, z niskim uderzeniem.
    FORM.phase = null; mood = "dark"; FORM.thinUntil = -1;
    formIn(t, 0.02);
    A.boom.triggerAttackRelease(E.n(0, -3), "2n", t, 0.35);
    Tone.Draw.schedule(() => vis.beat(), t);
    return;
  }
  if (FORM.phase === "lift") {
    if (bar < FORM.at) return;
    FORM.phase = null; formIn(t, step * 2);
    return;
  }
  const want = cur.bz < -2 ? "dark" : cur.bz > 0 ? "bright" : mood;
  if (want !== mood) {
    if (bar >= 4 && Date.now() - FORM.lastTurn > TURN_GAP_MS() && !G.silent) {
      FORM.lastTurn = Date.now(); FORM.thinUntil = -1;
      if (want === "dark") {
        FORM.phase = "build"; FORM.at = bar + 2;
        formOut(formLayers(false), t, barSec);
        const v = A.riseVol.volume, f = A.riseF.frequency, end = t + 2 * barSec - 4 * step;
        if (A.riseNoise.state !== "started") A.riseNoise.start(t);
        v.cancelScheduledValues(t); v.setValueAtTime(-60, t); v.linearRampToValueAtTime(-24, end);
        f.cancelScheduledValues(t); f.setValueAtTime(250, t); f.exponentialRampToValueAtTime(5000, end);
      } else {
        mood = "bright"; FORM.phase = "lift"; FORM.at = bar + 1;
        formOut(formLayers(false), t, step);
      }
      return;
    }
    mood = want;
  }
  // Przerzedzenie z gęstości: sprawdzane co 8 taktów, trwa 8 taktów, potem co najmniej 24 takty pełne.
  if (!G.thin) return;
  if (FORM.thinUntil >= 0 && bar >= FORM.thinUntil) { FORM.thinUntil = -1; FORM.thinNext = bar + 24; formIn(t, 0.02); }
  else if (FORM.thinUntil < 0 && bar >= FORM.thinNext && bar % 8 === 0 && (FORM.force || densRatio() < 0.85)) {
    FORM.thinUntil = bar + 8; formOut(formLayers(false), t, barSec * 0.5);
  }
}
// Ostatnia ćwierćnuta przed dropem: cisza (poza tłem i pulsem), szum urwany.
function formGap(t) {
  formOut(formLayers(true), t, 0.03);
  A.riseVol.volume.cancelScheduledValues(t); A.riseVol.volume.setValueAtTime(-80, t);
  A.riseNoise.stop(t + 0.05);
}
function formState() {
  return FORM.phase === "build" ? "narastanie przed dropem" : FORM.phase === "lift" ? "oddech po skręcie na północ"
    : FORM.thinUntil >= 0 ? "przerzedzenie z gęstości" : "pełna";
}

// Pomiar pod ?dev (10.12.2026, autor: trzaski przy łapaniu mapy i ruszaniu myszą; nagranie offline czyste): ile zapasu
// ma każdy krok i błysk przed chwilą zagrania. Krok policzony po czasie (zapas < 5 ms) gra za późno i może trzasnąć.
const perfStat = { late: 0, lead: Infinity, stall: 0 };
function perfMark(time) {
  const lead = time - Tone.context.currentTime;
  if (lead < perfStat.lead) perfStat.lead = lead;
  if (lead < 0.005) perfStat.late++;
}
// Krok, który przyszedł po czasie (strona stała dłużej niż zapas 0,1 s, np. przy budowie nowej stacji), gra chwilę później
// zamiast w przeszłości: obwiednie zaczęte w przeszłości skaczą do środka narastania i trzaskają (10.12.2026). Każdy następny
// spóźniony krok o 1 ms dalej, bo syntezatory jednogłosowe nie przyjmą dwóch nut w tej samej chwili. Offline bez zmian.
// Krok o czasie zaraz po spóźnionym też nie może wypaść przed nim ani razem z nim (Vela, 18.12.2026), dlatego każdy rodzaj
// (krok, błysk) pamięta swój ostatni czas; krok i błysk o tej samej porze mogą się spotkać.
let lastLate = 0;
const lastOut = { step: 0, pulse: 0 };
function onTime(time, kind) {
  if (Tone.context.rawContext.startRendering) return time;
  const min = Tone.context.currentTime + 0.01;
  if (time < min) time = lastLate = Math.max(min, lastLate + 0.001);
  return lastOut[kind] = Math.max(time, lastOut[kind] + 0.001);
}
// Po długim zacięciu strony kroki nadrabiane co 1 ms ściskają się, więc nuta z przesunięciem (swing, dogranie) z poprzedniego
// kroku może wypaść po nucie z następnego i Tone rzuca „The time must be greater than or equal to the last scheduled time”
// (test dymny strony startowej, 24.12.2026). Taka nuta po prostu przepada, reszta kroku gra dalej.
function safeNote(f) {
  try { f(); } catch (e) { if (!/last scheduled time|strictly greater/.test(e.message)) throw e; perfStat.dropped = (perfStat.dropped || 0) + 1; }
}
function onStep(time) {
  perfMark(time);
  time = onTime(time, "step");
  if (!G) return;
  // Zegar pulsara rusza od pierwszego kroku gatunku. Transport.ticks jest za nim o lookAhead, więc nie nadaje się do wyrównania.
  if (pulsePending) {
    pulsePending = false;
    const start = Tone.Transport.getTicksAtTime(time) + Tone.Time(psr.P).toTicks();
    pulseId = Tone.Transport.scheduleRepeat(onPulse, psr.P, `${Math.round(start)}i`);
  }
  const bs = G.barSteps || 16;
  const s = stepCount % bs, bar = Math.floor(stepCount / bs);
  if (stepCount === 0) formReset(time);
  if (s === 0) formBar(time, bar, bs);
  if (FORM.phase === "build" && bar === FORM.at - 1 && s === bs - 4) formGap(time);
  // Cięcie obrazu na ćwierćnutę; gdy ta jest krótsza niż 0,36 s, co drugą (poniżej 3 cięć na sekundę).
  // Szybkie pulsary nie mają bitu: tną przy zmianie akordu (vis.chord) albo, w Veli, przy uderzeniu basu (autor, 3.12.2026).
  if (!vis.fast && stepCount % (60 / bpmFor(psr) < 0.36 ? 8 : 4) === 0) Tone.Draw.schedule(() => vis.cut(), time);
  if (typeof TRK !== "undefined" && TRK.on) TRK.clock = { t: time, n: stepCount, len: Tone.Time("16n").toSeconds(), bs }; // siatka Ścieżek
  safeNote(() => G.inst.step(time, s, bar));
  holdMutes();
  stepCount++;
}

function onPulse(time) {
  perfMark(time);
  time = onTime(time, "pulse");
  if (G && G.inst.pulse) safeNote(() => G.inst.pulse(time));
  Tone.Draw.schedule(() => vis.pulse(), time);
}

// Impulsy startują na następnej szesnastce, razem z pierwszym krokiem nowego gatunku.
function schedulePulse() {
  if (pulseId != null) { Tone.Transport.clear(pulseId); pulseId = null; }
  pulsePending = false;
  if (M.kind !== "tempo") return;
  if (playing) { pulsePending = true; return; }
  pulseId = Tone.Transport.scheduleRepeat(onPulse, psr.P, "0i");
}

// Włączniki warstw pod ?dev, do rozmowy o konkretnych dźwiękach. Nazwy to role, wspólne dla wszystkich gatunków (autor, 17.11.2026):
// Melodia, Akordy, Tło, Bas, Stopa, Werbel, Hi-hat…; instrument jest w kodzie i w docs/DZWIEK.md. Wyciszony zostaje wyciszony także po zmianie gatunku.
const mutedLayers = new Set(), savedLayerVolume = new Map();
const devMode = new URLSearchParams(location.search).has("dev");
function sharedLayers() {
  return { "Bas z Bz": A.drone, "Poświata z Kp": A.shimmer, "Impuls pulsara": A.star, "Wybuch: bęben": A.drumHit, "Wybuch: pocieranie": A.drumRub, "Wybuch: buum": A.boom, "Wybuch: braam": A.braam, "Narastanie przed dropem": { output: A.riseVol } };
}
function layerEntries() {
  if (!A || !G) return [];
  const own = Object.entries(G.inst.mix).map(([name, node]) => [`${psr.genre}:${name}`, name, node]);
  return [...own, ...Object.entries(sharedLayers()).map(([name, node]) => [`wspólne:${name}`, name, node])];
}
function holdMutes() {
  if (!mutedLayers.size) return;
  for (const [key, , node] of layerEntries()) if (mutedLayers.has(key)) node.output.volume.value = -Infinity;
}
function toggleLayer(key, node) {
  if (mutedLayers.delete(key)) node.output.volume.value = savedLayerVolume.get(key) ?? 0;
  else { mutedLayers.add(key); savedLayerVolume.set(key, FORM.base.get(node) ?? node.output.volume.value); FORM.gone.delete(node); holdMutes(); }
  UI.layers();
}

// Zmiana stacji w czasie grania jak w radiu (10.12.2026, autor: trzaski przy zmianie stacji i chwilę po niej, mimo
// pomiaru spóźnionych kroków): dźwięk przygasa w 80 ms, strona sprząta starą stację i buduje nową w ciszy (Safari gubi
// wtedy dźwięk na chwilę), potem muzyka wraca w 0,5 s. Wcześniej stara stacja cichła 3 s na własnych szynach.
let switchT = 0, switching = false;
function applyPulsarAudio() {
  M = musicFor(psr);
  vis.fast = M.kind === "tone";
  if (!A) return;
  if (G && playing && !switching && !Tone.context.rawContext.startRendering) {
    clearTimeout(switchT);
    const now = Tone.context.currentTime;
    A.master.volume.cancelScheduledValues(now);
    A.master.volume.rampTo(-80, 0.08, now);
    switchT = setTimeout(() => { switching = true; try { applyPulsarAudio(); } finally { switching = false; } }, 120);
    return;
  }
  const def = GENRES[psr.genre];
  // Stary gatunek płynnie cichnie na własnych szynach, nowy startuje od początku taktu.
  if (G && switching) {
    const { inst: old, bus: oldBus } = G;
    [...old.nodes, ...Object.values(oldBus), ...oldBus.panners].forEach((n) => { try { n.dispose(); } catch (e) {} });
  } else if (G) {
    const { inst: old, bus: oldBus } = G;
    old.nodes.forEach((n) => n.releaseAll && n.releaseAll());
    // Sprzątanie po kawałku (25 węzłów co 50 ms): całą stację naraz strona sprzątała tak długo, że kroki nowej się spóźniały.
    const drop = () => {
      const list = [...old.nodes, ...Object.values(oldBus), ...oldBus.panners];
      const chunk = () => { list.splice(0, 25).forEach((n) => { try { n.dispose(); } catch (e) {} }); if (list.length) setTimeout(chunk, 50); };
      chunk();
    };
    // Po Stop dźwięk jest zamrożony (kontekst uśpiony), więc wyciszanie ruszyłoby dopiero po Play i stary pulsar zagrałby przez chwilę (autor, 18.11.2026).
    if (playing) { Object.values(oldBus).forEach((g) => g.gain.rampTo(0, 3)); setTimeout(drop, 4000); }
    else { drop(); flushTail = true; }
  }
  E.root = 62 + M.tr;
  // Tempo przed make(): opóźnienia w nutach („8n.”) przeliczają się przy tworzeniu.
  Tone.Transport.bpm.value = bpmFor(psr);
  A.delay.delayTime.rampTo(Tone.Time("8n.").toSeconds(), 0.2);
  // level: wyrównanie głośności gatunku w dB (autor, 18.11.2026: po przełączeniu pulsara nie trzeba ściszać), proporcje warstw bez zmian.
  const lv = Tone.dbToGain(def.level || 0);
  const bus = { lim: new Tone.Gain(lv).connect(A.lim), rev: new Tone.Gain(lv).connect(A.rev), delay: new Tone.Gain(lv).connect(A.delay) };
  // Stereo z By: gatunek przepina przez B.side() tylko głos melodii (nie bas, stopę ani puls, te zostają na środku).
  const panners = [];
  Object.defineProperties(bus, {
    panners: { value: panners },
    side: { value: (dest) => { const p = new Tone.Panner(byPan()).connect(dest); panners.push(p); return p; } },
  });
  // Najpierw G z nowym gatunkiem: make() może już pytać o skalę (E.m), a przy pierwszym starcie G było puste.
  G = { ...def, bus }; G.inst = def.make(bus);
  if (typeof trkWire === "function") trkWire(G.inst.mix); // szkic Ścieżek pod ?dev: podsłuch nut warstw
  if (playing) A.master.volume.rampTo(def.silent ? -80 : 0, 0.5); // pulsar bez muzyki: cisza, także warstw wspólnych
  for (const [key, , node] of layerEntries()) if (mutedLayers.has(key)) savedLayerVolume.set(key, node.output.volume.value);
  holdMutes(); UI.layers();
  G.inst.tun.forEach((n) => { if (n.set) n.set({ detune: M.cents }); else if (n.detune) n.detune.value = M.cents; });
  schedulePulse();
  if (M.kind === "tempo") {
    A.starVol.volume.rampTo(-80, 0.5);
  } else {
    A.star.frequency.value = M.f;
    if (playing) if (!G?.pulseBurst) A.starVol.volume.rampTo(M.f < 20 ? -28 : M.f < 100 ? -33 : M.f < 400 ? -32 : -40, 1.5);
  }
  A.shimmer.set({ detune: M.cents }); A.braam.set({ detune: M.cents }); A.boom.detune.value = M.cents;
  A.drone.frequency.value = Tone.Frequency(E.m(0, -3), "midi").toFrequency();
  A.drone.detune.value = M.cents;
  stepCount = 0;
}

// By (pole w bok, GSM): dodatnie w prawo, ujemne w lewo. Nigdy do końca w bok, żeby melodia nie siedziała w jednym uchu.
const byPan = () => 0.7 * Math.tanh(cur.by / 6);

function updateAudioParams() {
  if (!A) return;
  A.droneVol.volume.rampTo(cur.bz < 0 ? map(-cur.bz, 0, 20, -30, -12) + (G?.bzBass || 0) : -70, 2); // gatunek może ściszyć wspólny bas (Vela)
  A.shimmer.volume.rampTo(cur.kp >= 4 ? map(cur.kp, 4, 9, -32, -16) : -60, 2);
  A.delay.feedback.rampTo(map(cur.wind, 300, 800, 0.3, 0.55), 2);
  if (G) for (const p of G.bus.panners) p.pan.rampTo(byPan(), 2);
}

function triggerFlare(level) {
  vis.flare(level);
  if (!playing || !A) return;
  const now = Tone.now();
  A.boom.triggerAttackRelease(E.n(0, -3), "1n", now, level === 2 ? 0.6 : 1);
  const hit = level === 2 ? 0.6 : level === 3 ? 0.8 : 1;
  if (A.drumHit.loaded) A.drumHit.triggerAttack("C2", now, hit);
  if (A.drumRub.loaded) A.drumRub.triggerAttack("C2", now + 2, hit);
  if (level >= 3) {
    // Kwinta z oktawą, przy klasie X także tercja: mroczna albo jasna, zależnie od Bz.
    const ch = [E.n(0, -3), E.n(4, -3), E.n(0, -2)];
    if (level === 4) ch.push(E.n(2, -2), E.n(4, -2));
    A.braam.triggerAttackRelease(ch, level === 4 ? 3.5 : 1.8, now + 0.02, 0.9);
    const f = A.braamF.frequency;
    f.cancelScheduledValues(now);
    f.setValueAtTime(80, now);
    f.exponentialRampToValueAtTime(level === 4 ? 1600 : 700, now + 1.1);
    f.exponentialRampToValueAtTime(90, now + (level === 4 ? 6 : 4));
  }
  if (level >= 3) A.swellEnv.triggerAttackRelease(level === 4 ? 4 : 2, now);
}

// Po Stop wstrzymujemy cały kontekst dźwięku: samo wyciszenie zostawiało pogłos i oscylatory liczące w tle (około połowy rdzenia).
let suspendTimer = null, flushTail = false;
function stopAudio() {
  clearTimeout(suspendTimer);
  suspendTimer = setTimeout(() => { if (!playing) Tone.getContext().rawContext.suspend(); }, 600);
  Tone.Transport.stop();
  if (G) G.inst.nodes.forEach((n) => n.releaseAll && n.releaseAll());
  A.shimmer.releaseAll();
  A.starVol.volume.rampTo(-80, 0.3);
  A.master.volume.rampTo(-80, 0.3);
}
