// ---------- Dźwięk: skale, motywy, melodia z wiatru, wspólne E ----------
// ---------- Dźwięk ----------
// Muzyka nie pochodzi z nagrań ani z modelu AI. To reguły kompozycji: każdy pulsar ma swój gatunek
// (instrumenty, rytm, harmonię), a dane z kosmosu sterują nastrojem, gęstością, jasnością i formą.
const SCALES = {
  lydian: [0, 2, 4, 6, 7, 9, 11], major: [0, 2, 4, 5, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10], phrygian: [0, 1, 3, 5, 7, 8, 10], mixo: [0, 2, 4, 5, 7, 9, 10],
  locrian: [0, 1, 3, 5, 6, 8, 10], // najciemniejsza: mała sekunda i zmniejszona kwinta (B1946+35 przy Bz na południe, 13.12.2026)
};
const midiOf = (root, scale, deg) => {
  const n = scale.length, o = Math.floor(deg / n), i = ((deg % n) + n) % n;
  return root + o * 12 + scale[i];
};
const nn = (m) => Tone.Frequency(m, "midi").toNote();
const chordDegs = (d, n = 3) => Array.from({ length: n }, (_, k) => d + 2 * k);
// Nazwy nut z bemolami, jak w panelu danych.
const FLAT_NAMES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];
const chance = (p) => Math.random() < p;
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// Motyw: krótka fraza, która się powtarza i co kilka taktów lekko zmienia. Dzięki temu słychać melodię, a nie deszcz nut.
// Rozmycie impulsu pulsara przez gaz między gwiazdami (dyspersja): ile sekund opada sygnał od 1,4 do 0,4 GHz
// przy mierze dyspersji pulsara (DM z ATNF, pc/cm³); 4,15 ms × DM × (1/f² − 1/f_wys²), f w GHz.
function psrSweep(p) { return clamp(4.15e-3 * (p.dm || 20) * (1 / 0.16 - 1 / 1.96), 0.08, 1.5); }

class Motif {
  constructor(len, range, fill) { this.len = len; this.range = range; this.gen(fill); }
  gen(fill) {
    let d = Math.round((this.range[0] + this.range[1]) / 2);
    this.steps = [];
    for (let i = 0; i < this.len; i++) {
      if (i === 0 || chance(fill)) { d = clamp(d + pick([-2, -1, -1, 0, 1, 1, 2, 3]), this.range[0], this.range[1]); this.steps.push(d); }
      else this.steps.push(null);
    }
  }
  mutate(fill) {
    const i = 1 + Math.floor(Math.random() * (this.len - 1));
    if (chance(fill)) {
      const prev = this.steps.slice(0, i).reverse().find((x) => x != null) ?? this.range[0];
      this.steps[i] = clamp(prev + pick([-2, -1, 1, 2]), this.range[0], this.range[1]);
    } else this.steps[i] = null;
  }
  at(i) { return this.steps[i % this.len]; }
}
const rhythm = (len, fill, must = []) => Array.from({ length: len }, (_, i) => must.includes(i) || chance(fill));

// Ostatnie 17 minut wiatru: 16 kroków melodii i pomiar przed nimi, żeby znać zmianę w pierwszym kroku.
function windValues() {
  if (onRecording()) return Array.from({ length: 17 }, (_, i) => SNAP.wind[(replayIdx - 16 + i + SNAP.wind.length) % SNAP.wind.length]);
  if (mode === "live" && windTail.length === 17) return windTail;
  return null;
}
// Wysokości melodii: każdy pomiar to jeden krok frazy.
function windDegrees(lo, hi) {
  const all = windValues();
  if (!all) return null;
  const w = all.slice(1);
  const min = Math.min(...w), max = Math.max(...w), range = Math.max(max - min, 6), mid = (min + max) / 2;
  return w.map((v) => clamp(Math.round(lo + ((v - mid) / range + 0.5) * (hi - lo)), lo, hi));
}

let A = null, G = null, playing = false, mood = "bright", stepCount = 0, pulseId = null, pulsePending = false;
let M = musicFor(psr);

// Wspólne pokrętła z danych, 0–1.
const E = {
  root: 62,
  bright: () => map(cur.wind, 300, 800, 0, 1),
  busy: () => map(cur.dens, 1, 20, 0, 1),
  glow: () => map(cur.kp, 3, 8, 0, 1),
  dark: () => mood === "dark",
  scale: () => SCALES[G.scales[E.dark() ? 1 : 0]],
  m: (deg, oct = 0) => midiOf(E.root + oct * 12, E.scale(), deg),
  n: (deg, oct = 0) => nn(E.m(deg, oct)),
  note(n, t) { Tone.Draw.schedule(() => vis.note(n), t); },
  // Krok i (0–15) melodii z wiatru właśnie zabrzmiał: zapala się w panelu danych (autor, 26.11.2026).
  // n to nuta, która naprawdę zabrzmiała (nazwa albo Hz): panel pokazuje jej nazwę.
  // Drugi głos stacji (np. Lead w Electro) gra nutę z kroku i przez dur sekund: kreska pod krokiem w panelu danych.
  mel2(i, t, dur) { Tone.Draw.schedule(() => UI.mel2(i, dur), t); },
  mel(i, t, n) { const name = n == null ? null : FLAT_NAMES[((Math.round(Tone.Frequency(n).toMidi()) % 12) + 12) % 12]; Tone.Draw.schedule(() => { UI.mel(i, name, G && G.melGlow); vis.mel(); }, t); },
  chord(notes, t) {
    if (A && E.glow() > 0) {
      A.shimmer.releaseAll(t);
      A.shimmer.triggerAttack(notes.slice(-3).map((x) => Tone.Frequency(x).transpose(24).toNote()), t + 0.1, 0.4);
    }
    Tone.Draw.schedule(() => vis.chord(mood, notes), t);
  },
};

function vol(node, db) { node.volume.value = db; return node; }

// Próbki z audio/. Nazwy nut to prawdziwe wysokości plików.
const sampler = (files, release) => new Tone.Sampler({ urls: Object.fromEntries(Object.entries(files).map(([note, f]) => [note, f + ".m4a"])), baseUrl: "audio/", release });
// Barwa pada z danych: 16 ostatnich minut wiatru to głośności 16 kolejnych alikwotów.
// Zmiana wiatru w danym kroku, km/s na minutę. Od niej zależy, czy nuta w ogóle zabrzmi.
function windChange(s) {
  const w = windValues();
  return w ? Math.abs(w[s + 1] - w[s]) : 0;
}
// Kroki frazy z n największymi zmianami wiatru.
function windPeaks(n) {
  return new Set(Array.from({ length: 16 }, (_, i) => i).sort((a, b) => windChange(b) - windChange(a)).slice(0, n));
}
// Jedna melodia dla wszystkich gatunków: te same dane dają te same nuty, nowy pomiar je zmienia. 16 kroków, stopnie 0–7 lub null,
// małe skoki, żeby płynęła, nuty na miejscach największych zmian wiatru. Instrument, rytm, tempo i rejestr należą do gatunku.
// Ile nut w 16 krokach: z gęstości wiatru w skali logarytmicznej (autor, 6.12.2026: przy liniowej 1–20 prawie zawsze było 6,
// bo wiatr ma zwykle 1–10 protonów/cm³). 0,5 → 4 nuty, 1 → 5, 2 → 6, 5 → 8, 15 i więcej → 10.
function melodyNotes(dens = cur.dens) {
  return clamp(Math.round(6 + 1.5 * Math.log2(Math.max(0.05, dens) / 2)), 4, 10);
}
function windMelody() {
  const deg = windDegrees(0, 7);
  if (!deg) return null;
  const peaks = windPeaks(melodyNotes());
  let cur = deg[0];
  return deg.map((d, i) => { cur = clamp(d, cur - 2, cur + 2); return peaks.has(i) ? cur : null; });
}
// Akord z wiatru: każda z 4 części frazy to średnia z 4 minut, wybiera stopień od ciemnego (mały wiatr) do jasnego.
const WIND_CHORDS = [5, 3, 0, 2, 4];
function windChord(part) {
  const w = windDegrees(0, WIND_CHORDS.length - 1);
  return w ? WIND_CHORDS[Math.round((w[part * 4] + w[part * 4 + 1] + w[part * 4 + 2] + w[part * 4 + 3]) / 4)] : null;
}
function windPartials() {
  const wind = windDegrees(0, 100);
  return Array.from({ length: 16 }, (_, i) => (i === 0 ? 1 : (0.15 + (wind ? wind[i] / 100 : 0.5) * 0.85) / (i + 1)));
}
