// ---------- Styl: Ścieżki („Tracks”, pod ?dev) ----------
// Pierwszy szkic (7.12.2026): nuty płynęły w lewo jak w programie do muzyki. Od 29.12.2026 (autor: „w formie jak to z przykładu,
// jak taki instrument do robienia tracków”, wzór: nagranie z rozbiorem Electro) to sekwencer krokowy: 16 kolumn na takt, rząd na
// każdą warstwę gatunku (pole `mix`), uderzenia jako kafelki (jasność = siła), nuty z nazwą, długie nuty jako paski, akord padu
// jako nazwa akordu, głowica przesuwa się po krokach. Przed głowicą widać poprzedni takt (przygaszony), więc siatka jest pełna
// jak w zapętlonym sekwencerze. Nuty bierzemy z tego, co gatunek sam planuje: wywołania triggerAttack, triggerRelease
// i releaseAll na instrumentach warstw są podsłuchane (trkWire), dźwięk się nie zmienia. Warstwa z `{ output }` może podać
// instrumenty do podsłuchu w `src`. Krok nuty liczymy z zegara kroków gatunku (TRK.clock z onStep w player.js).
const TRK = { on: new URLSearchParams(location.search).has("dev"), lanes: [], clock: null };
const TRK_DRUM = /Stopa|Werbel|Hi-hat|Klaps|Perkusja|Impuls|Shaker|Tamburyn|Rimshot|Talerz|Kick|Snare|Clap|Hat|Toms|Bęb/i;
const TRK_NAMES = ["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"];

function trkStep(t) {
  const c = TRK.clock;
  return c ? c.n + (t - c.t) / c.len : null;
}

function trkWire(mix) {
  TRK.lanes = [];
  if (!TRK.on) return;
  for (const [name, node] of Object.entries(mix)) {
    const lane = { name, notes: [], drum: TRK_DRUM.test(name), chord: /Pad|Akordy|Tło/i.test(name) };
    TRK.lanes.push(lane);
    const srcs = node.triggerAttack ? [node] : node.src || [];
    const midi = (n) => { try { const m = Tone.Frequency(n).toMidi(); return isFinite(m) ? m : null; } catch (e) { return null; } };
    const sec = (t) => (t == null ? Tone.now() : Tone.Time(t).toSeconds());
    const many = (n, f) => (Array.isArray(n) ? n.forEach(f) : f(n));
    for (const src of srcs) {
      if (src.__trkLane) { src.__trkLane = lane; continue; } // już podsłuchany: tylko nowa warstwa
      src.__trkLane = lane;
      // Bez nuty: szum, obwiednia (pierwszy argument to czas).
      const noNote = src instanceof Tone.NoiseSynth || src instanceof Tone.AmplitudeEnvelope || src instanceof Tone.Envelope;
      const poly = !!src.releaseAll;
      const close = (m, t) => { for (const x of src.__trkLane.notes) if (x.t1 == null && (m == null || x.m === m)) { x.t1 = t; x.s1 = trkStep(t); } };
      const fa = src.triggerAttack.bind(src);
      src.triggerAttack = (...a) => {
        const [n, t, v] = noNote ? [null, a[0], a[1]] : a, t0 = sec(t), s0 = trkStep(t0);
        if (!poly && !noNote) close(null, t0); // jednogłosowy: nowa nuta kończy poprzednią
        many(n, (x) => src.__trkLane.notes.push({ m: x == null ? null : midi(x), t0, s0: s0 ?? 0, t1: null, s1: null, v: v ?? 0.7 })); // bez zegara (przed pierwszym krokiem) na początek
        const ln = src.__trkLane.notes; if (ln.length > 600) ln.splice(0, 300); // gdy styl nie jest rysowany, nikt nie sprząta
        return fa(...a);
      };
      if (src.triggerRelease) {
        const fr = src.triggerRelease.bind(src);
        src.triggerRelease = (...a) => {
          if (poly) many(a[0], (x) => close(midi(x), sec(a[1])));
          else if (noNote) close(null, sec(a[0]));
          else close(null, sec(a.length > 1 && typeof a[0] !== "number" ? a[1] : a[0]));
          return fr(...a);
        };
      }
      if (poly) {
        const fl = src.releaseAll.bind(src);
        src.releaseAll = (t) => { close(null, sec(t)); return fl(t); };
      }
    }
  }
}

// Nazwa akordu z nut: najniższa to podstawa, tercja mała albo wielka.
function trkChord(ms) {
  const s = [...new Set(ms)].sort((a, b) => a - b);
  if (!s.length) return "";
  const r = s[0], iv = new Set(s.map((m) => (m - r) % 12));
  return TRK_NAMES[r % 12] + (iv.has(3) && !iv.has(4) ? "m" : "");
}

function trkRound(x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fill();
}

function drawTracks(dt, time) {
  const S = stage(), pal = MARBLE_PAL[psr.genre] || MARBLE_PAL.ambient, g = GENRES[psr.genre];
  ctx.fillStyle = "#0b0c0f"; ctx.fillRect(0, 0, W, H);
  const grd = ctx.createRadialGradient(W * 0.85, S.y + S.h * 0.1, 0, W * 0.85, S.y + S.h * 0.1, Math.max(W, H) * 0.8);
  grd.addColorStop(0, pal[1] + "66"); grd.addColorStop(1, "#0b0c0f00");
  ctx.fillStyle = grd; ctx.fillRect(0, 0, W, H);
  const lanes = TRK.lanes, n = lanes.length, now = Tone.context.currentTime, cur = trkStep(now);
  const pad = Math.max(16, Math.min(40, W * 0.04)), mono = "'JetBrains Mono', monospace";
  // Nagłówek: pulsar, gatunek, tempo i takt.
  const big = clamp(Math.min(W, S.h) * 0.08, 28, 72);
  ctx.textBaseline = "alphabetic"; ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.font = `500 11px ${mono}`;
  ctx.fillText(psrTitle(psr).toUpperCase(), pad, S.y + pad + 11);
  ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.font = `300 ${big}px system-ui, sans-serif`;
  ctx.fillText(g.label, pad - big * 0.04, S.y + pad + 16 + big);
  const bs = TRK.clock?.bs || 16, bar = cur == null ? 0 : Math.floor(cur / bs);
  ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.font = `500 12px ${mono}`;
  ctx.fillText(`${psrFacts(psr).bpm} BPM  ·  BAR ${(bar % 16) + 1} / 16`, pad, S.y + pad + 40 + big);
  if (!n || cur == null) { ctx.fillText("Press Play", pad, S.y + pad + 70 + big); return; }
  // Siatka.
  const top = S.y + pad + 70 + big, bottom = S.y + S.h - pad;
  ctx.font = `400 ${clamp(W * 0.012, 11, 15)}px system-ui, sans-serif`;
  const labW = Math.max(...lanes.map((L) => ctx.measureText(L.name).width)) + 20;
  const x0 = pad + labW, x1 = W - pad, cw = (x1 - x0) / bs, gap = Math.max(2, Math.min(5, cw * 0.1));
  const rh = Math.min(46, (bottom - top - 22) / n), ch = rh - gap, y0 = top + 22;
  const barStart = bar * bs, pos = cur - barStart;
  ctx.fillStyle = "rgba(255,255,255,.4)"; ctx.font = `400 11px ${mono}`; ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (let c = 0; c < bs; c++) ctx.fillText(String(c + 1), x0 + c * cw + cw / 2, top + 8);
  lanes.forEach((L, i) => {
    const y = y0 + i * rh;
    // Nazwa: przygaszona, gdy warstwa w tym takcie milczy.
    const played = L.notes.some((x) => x.s0 >= barStart - bs && x.s0 <= cur);
    ctx.textAlign = "left"; ctx.font = `400 ${clamp(W * 0.012, 11, 15)}px system-ui, sans-serif`;
    ctx.fillStyle = played ? "rgba(255,255,255,.85)" : "rgba(255,255,255,.35)"; ctx.fillText(L.name, pad, y + ch / 2);
    for (let c = 0; c < bs; c++) { ctx.fillStyle = "rgba(255,255,255,.06)"; trkRound(x0 + c * cw + gap / 2, y, cw - gap, ch, 6); }
    L.notes = L.notes.filter((x) => (x.s1 ?? cur) > barStart - bs - 1 && now - x.t0 < 60);
    // Kolumny przed głowicą z tego taktu, za nią z poprzedniego (przygaszone).
    const show = (x, s0, s1, ghost) => {
      const a = Math.max(0, s0), b = Math.min(bs, s1);
      if (b <= a) return;
      const long = !L.drum && x.m != null && s1 - s0 > 1.5;
      const c0 = Math.floor(a), c1 = long ? Math.ceil(b) : c0 + 1;
      const hot = !ghost && cur - barStart >= s0 && cur - barStart < Math.max(s0 + 1, s1);
      ctx.globalAlpha = ghost ? 0.4 : 1;
      ctx.fillStyle = hot ? "#ffffff" : L.drum ? (x.v > 0.75 ? pal[3] : pal[2]) : long ? pal[2] : pal[3];
      if (L.drum && !hot) ctx.globalAlpha *= 0.45 + 0.55 * clamp(x.v, 0, 1);
      trkRound(x0 + c0 * cw + gap / 2, y, (c1 - c0) * cw - gap, ch, 6);
      return [c0, c1];
    };
    const label = (txt, c0, c1, ghost) => {
      if (!txt || (c1 - c0) * cw < 18) return;
      ctx.globalAlpha = ghost ? 0.5 : 0.85; ctx.fillStyle = "#0b0c0f"; ctx.textAlign = (c1 - c0) > 3 ? "left" : "center";
      ctx.font = `500 ${clamp(ch * 0.36, 10, 15)}px system-ui, sans-serif`;
      ctx.fillText(txt, (c1 - c0) > 3 ? x0 + c0 * cw + 12 : x0 + (c0 + c1) / 2 * cw, y + ch / 2);
    };
    // Akord padu: wszystkie nuty jednego uderzenia razem.
    if (L.chord) {
      const hits = new Map();
      for (const x of L.notes) { const k = Math.round(x.s0 * 4); if (!hits.has(k)) hits.set(k, []); hits.get(k).push(x); }
      for (const xs of hits.values()) {
        const s0 = xs[0].s0, s1 = xs[0].s1 ?? cur + bs * 4;
        for (const [o, ghost] of [[barStart, false], [barStart - bs, true]]) {
          const lo = ghost ? pos : 0, hi = ghost ? bs : pos;
          const a = Math.max(s0 - o, lo), b = Math.min(s1 - o, hi);
          if (b <= a) continue;
          const r = show(xs[0], a, b, ghost); if (r) label(trkChord(xs.map((x) => x.m).filter((m) => m != null)), r[0], r[1], ghost);
        }
      }
    } else for (const x of L.notes) {
      // Bieżący takt do głowicy; za głowicą poprzedni takt, przygaszony.
      const open = x.s1 == null, end = open ? (L.drum || x.m == null ? x.s0 + 1 : Math.max(cur, x.s0 + 1)) : x.s1;
      const r = x.s0 - barStart, rg = x.s0 - (barStart - bs);
      let drawn = null;
      if (r >= -0.01 && r <= pos) drawn = [show(x, r, end - barStart, false), false];
      else if (rg >= pos && rg < bs) drawn = [show(x, rg, end - (barStart - bs), true), true];
      if (drawn && drawn[0] && x.m != null && !L.drum) label(TRK_NAMES[x.m % 12], drawn[0][0], drawn[0][1], drawn[1]);
    }
    ctx.globalAlpha = 1;
  });
  // Głowica z trójkątem.
  const hx = x0 + pos * cw, hb = y0 + n * rh - gap;
  ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.fillRect(hx - 0.75, y0 - 6, 1.5, hb - y0 + 6);
  ctx.beginPath(); ctx.moveTo(hx - 6, y0 - 12); ctx.lineTo(hx + 6, y0 - 12); ctx.lineTo(hx, y0 - 4); ctx.closePath(); ctx.fill();
  ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
}
