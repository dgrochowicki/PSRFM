// ---------- Styl: Ścieżki („Tracks”, szkic pod ?dev, 7.12.2026) ----------
// Pomysł autora: pokazać na żywo każdą warstwę jak ścieżkę w programie do muzyki. Każda warstwa gatunku (pole `mix`:
// Melodia, Akordy, Bas, Stopa…) to pas; nuty płyną w lewo jako klocki (wysokość w pionie, długość jako szerokość),
// przy nazwie pasek głośności tej warstwy. Nuty bierzemy z tego, co gatunek sam planuje: wywołania triggerAttack,
// triggerAttackRelease, triggerRelease i releaseAll na instrumentach warstw są podsłuchane (trkWire), dźwięk się nie zmienia.
const TRK = { on: new URLSearchParams(location.search).has("dev"), lanes: [], meters: [], span: 9 };

function trkWire(mix) {
  TRK.meters.forEach((m) => { try { m.dispose(); } catch (e) {} });
  TRK.lanes = []; TRK.meters = [];
  if (!TRK.on) return;
  for (const [name, node] of Object.entries(mix)) {
    const lane = { name, notes: [], lo: null, hi: null, drum: /Stopa|Werbel|Hi-hat|Klaps|Perkusja|Impuls|Shaker|Tamburyn|Rimshot|Talerz|Kick|Snare|Clap|Hat|Toms/i.test(name), meter: null };
    TRK.lanes.push(lane);
    const src = node.triggerAttack ? node : null, out = node.connect ? node : node.output;
    try { const m = new Tone.Meter({ smoothing: 0.85 }); out.connect(m); lane.meter = m; TRK.meters.push(m); } catch (e) {}
    if (!src) continue;
    // W Tone 14 triggerAttackRelease woła triggerAttack i triggerRelease, więc wystarczy podsłuchać te dwie (i releaseAll).
    const midi = (n) => { try { const m = Tone.Frequency(n).toMidi(); return isFinite(m) ? m : null; } catch (e) { return null; } };
    const sec = (t) => (t == null ? Tone.now() : Tone.Time(t).toSeconds());
    const poly = !!src.releaseAll, noise = src instanceof Tone.NoiseSynth;
    const close = (m, t) => { for (const x of lane.notes) if (x.t1 == null && (m == null || x.m === m)) x.t1 = t; };
    const many = (n, f) => (Array.isArray(n) ? n.forEach(f) : f(n));
    const fa = src.triggerAttack.bind(src);
    src.triggerAttack = (...a) => {
      const [n, t, v] = noise ? [null, a[0], a[1]] : a, t0 = sec(t);
      if (!poly) close(null, t0); // jednogłosowy: nowa nuta kończy poprzednią
      many(n, (x) => lane.notes.push({ m: x == null ? null : midi(x), t0, t1: null, v: v ?? 0.7 }));
      if (lane.notes.length > 400) lane.notes.splice(0, 200); // gdy styl nie jest rysowany, nikt nie sprząta
      return fa(...a);
    };
    if (src.triggerRelease) {
      const fr = src.triggerRelease.bind(src);
      src.triggerRelease = (...a) => { if (poly) many(a[0], (x) => close(midi(x), sec(a[1]))); else close(null, sec(a[0])); return fr(...a); };
    }
    if (poly) {
      const fl = src.releaseAll.bind(src);
      src.releaseAll = (t) => { close(null, sec(t)); return fl(t); };
    }
  }
}

function drawTracks(dt, time) {
  ctx.fillStyle = "#0b0b0e"; ctx.fillRect(0, 0, W, H);
  const S = stage(), pal = (MARBLE_PAL[psr.genre] || MARBLE_PAL.ambient), now = Tone.context.currentTime;
  const lanes = TRK.lanes, n = lanes.length || 1;
  const top = S.y + 34, bottom = S.y + S.h - 12, gap = 6, lh = Math.max(18, (bottom - top - gap * (n - 1)) / n);
  const x0 = Math.min(150, W * 0.28), x1 = W - 16, playX = x0 + (x1 - x0) * 0.86, pps = (playX - x0) / TRK.span;
  ctx.font = "500 11px 'JetBrains Mono', monospace"; ctx.textBaseline = "middle";
  ctx.fillStyle = "rgba(255,255,255,.45)";
  ctx.fillText(`${GENRES[psr.genre].label.toUpperCase()} · ${psrFacts(psr).bpm} BPM · ${lanes.length} TRACKS`, 16, S.y + 14);
  if (!lanes.length) { ctx.fillText("Press Play", 16, S.y + 40); return; }
  // Siatka sekund.
  ctx.strokeStyle = "rgba(255,255,255,.05)"; ctx.lineWidth = 1; ctx.beginPath();
  for (let s = Math.ceil(now - TRK.span); s <= now + 2; s++) { const x = playX - (now - s) * pps; if (x > x0) { ctx.moveTo(x, top); ctx.lineTo(x, bottom); } }
  ctx.stroke();
  lanes.forEach((L, i) => {
    const y = top + i * (lh + gap);
    ctx.fillStyle = "rgba(255,255,255,.035)"; ctx.fillRect(x0, y, x1 - x0, lh);
    // Stare nuty wypadają; zakres wysokości pasa z tego, co zagrało w ostatnich sekundach (z zapasem).
    L.notes = L.notes.filter((x) => (x.t1 ?? now) > now - TRK.span - 1);
    for (const x of L.notes) if (x.t1 == null && now - x.t0 > 12) x.t1 = x.t0 + 12;
    const ms = L.notes.map((x) => x.m).filter((m) => m != null);
    if (ms.length) {
      const lo = Math.min(...ms) - 2, hi = Math.max(...ms) + 2;
      L.lo = L.lo == null ? lo : lerp(L.lo, lo, 0.05); L.hi = L.hi == null ? hi : lerp(L.hi, hi, 0.05);
    }
    const range = Math.max(6, (L.hi ?? 1) - (L.lo ?? 0)), nh = clamp(lh / range, 2, 7);
    const col = pal[3], hot = "#ffffff";
    for (const x of L.notes) {
      const a = playX - (now - x.t0) * pps, b = Math.min(playX, playX - (now - (x.t1 ?? now)) * pps);
      if (b < x0 || a > x1) continue;
      const live = x.t0 <= now && (x.t1 == null || x.t1 > now);
      let ny, hh;
      if (L.drum || x.m == null) { hh = lh * (0.35 + 0.45 * x.v); ny = y + (lh - hh) / 2; }
      else { ny = y + lh - ((x.m - L.lo) / range) * lh - nh / 2; hh = nh; }
      ctx.globalAlpha = (live ? 1 : 0.35 + 0.5 * x.v) * (a > playX ? 0.4 : 1);
      ctx.fillStyle = live ? hot : col;
      ctx.fillRect(Math.max(x0, a), ny, Math.max(L.drum ? 2 : 1.5, b - Math.max(x0, a)), hh);
    }
    ctx.globalAlpha = 1;
    // Nazwa i pasek głośności.
    const db = L.meter ? L.meter.getValue() : -Infinity, lv = clamp(((Array.isArray(db) ? Math.max(...db) : db) + 60) / 60, 0, 1);
    ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.fillText(L.name, 16, y + lh / 2 - (lh > 30 ? 6 : 0));
    if (lh > 30) {
      ctx.fillStyle = "rgba(255,255,255,.1)"; ctx.fillRect(16, y + lh / 2 + 6, x0 - 32, 3);
      ctx.fillStyle = pal[2]; ctx.fillRect(16, y + lh / 2 + 6, (x0 - 32) * lv, 3);
    }
  });
  // Głowica.
  ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.fillRect(playX, top - 6, 1, bottom - top + 6);
}
