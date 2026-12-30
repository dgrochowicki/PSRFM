// ---------- Lot („Flight”, autor 8.12.2026; dla wszystkich od tego samego dnia) ----------
// Powolny, ambientowy lot przez gwiazdy (wzór: nagranie autora z YouTube, 8.12.2026; autor: „bardziej naturalne,
// powolne”, nie skok w nadprzestrzeń, bez pulsara na środku i bez mgławicy).
// Krok drugi (9.12.2026): lecimy naprawdę w stronę grającego pulsara. Daleko w tle są prawdziwe gwiazdy z mapy
// (data/sky.js, do 5,8 mag, kolory z B−V), tak jak widać je w tym kierunku; przy zmianie stacji kamera płynnie skręca
// do nowego pulsara (cała scena przepływa obok). Bliżej lecą drobne gwiazdy i pył (wymyślone, dają poczucie lotu).
// Wszystko liczone w jednej przestrzeni z jedną kamerą, więc płynie razem: bliższe szybciej, dalsze wolniej.
// Prędkość wiatru = prędkość lotu (w wąskim zakresie), gęstość = ile pyłu tuż przy nas, błysk pulsara = w głębi
// pojawia się jedna gwiazda, nuta melodii rozpala gwiazdę w kolorze pulsara, Bz na południe = róż, rozbłysk = rozjaśnienie.
const FLT = { on: true, /* dla wszystkich od 8.12.2026 (autor: „dodajemy na proda”) */ lit: 0, speed: 0.05, t: 0, pulse: 0, spr: new Map(),
  cam: null, fwd: null, om: 0, roll: 0 };
// Warstwy wymyślonych gwiazd: [od, ile, głębokość min, max]; gwiazdy, pył przy nas, dalekie (na nich pojawiają się gwiazdy z błysku).
const FLT_L = { star: [0, 1700, 0.06, 1], dust: [1700, 1400, 0.03, 0.3], far: [3100, 120, 1, 3] };
const FLT_N = 3220;

// Nuta melodii zapala gwiazdę (obok tego, co robi ze starym tłem).
{
  const note = vis.note;
  vis.note = function (n) { note.call(this, n); FLT.lit++; };
}

// Poświata gwiazdy jako gotowy obrazek w danym kolorze (gradient liczony raz, potem tylko drawImage).
function fltSprite(c) {
  const key = c.join(",");
  let im = FLT.spr.get(key);
  if (im) return im;
  if (FLT.spr.size > 60) FLT.spr.clear();
  im = document.createElement("canvas"); im.width = im.height = 64;
  const g = im.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},1)`); gr.addColorStop(0.12, `rgba(${c[0]},${c[1]},${c[2]},0.45)`);
  gr.addColorStop(0.4, `rgba(${c[0]},${c[1]},${c[2]},0.08)`); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  FLT.spr.set(key, im);
  return im;
}

// Kierunek na niebie (RA w godzinach, Dec w stopniach) jako wektor jednostkowy.
function fltDir(ra, dec) {
  const a = ra * Math.PI / 12, d = dec * Math.PI / 180;
  return [Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)];
}
const fltDot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const fltCross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const fltNorm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

// Osie kamery patrzącej w kierunku fwd: północ nieba u góry, wschód po lewej (tak widać niebo od środka), plus obrót.
function fltBasis(fwd, roll) {
  let right = fltCross(fwd, [0, 0, 1]);
  if (Math.hypot(right[0], right[1], right[2]) < 1e-3) right = fltCross(fwd, [1, 0, 0]);
  right = fltNorm(right);
  const up = fltCross(right, fwd), c = Math.cos(roll), s = Math.sin(roll);
  return { f: fwd, r: right.map((v, i) => v * c + up[i] * s), u: up.map((v, i) => v * c - right[i] * s) };
}

function fltLayer(i) { return i >= FLT_L.far[0] ? FLT_L.far : i >= FLT_L.dust[0] ? FLT_L.dust : FLT_L.star; }

// Nowa wymyślona gwiazda w losowym miejscu kadru i na losowej głębokości swojej warstwy (w przestrzeni, przed kamerą);
// pojawia się łagodnie (wiek od zera).
function fltPut(i, B, cx, cy, f, z) {
  const L = fltLayer(i), M = 60;
  z = z || L[2] + Math.random() * (L[3] - L[2]);
  const x = ((-M + Math.random() * (W + 2 * M)) - cx) * z / f, y = -((-M + Math.random() * (H + 2 * M)) - cy) * z / f;
  for (let k = 0; k < 3; k++) FLT.p[i * 3 + k] = FLT.cam[k] + B.r[k] * x + B.u[k] * y + B.f[k] * z;
  FLT.age[i] = 0; FLT.glow[i] = 0; FLT.k[i] = 0; FLT.psx[i] = NaN;
}

function fltInit(B, cx, cy, f) {
  const A = () => new Float32Array(FLT_N);
  Object.assign(FLT, { p: new Float64Array(FLT_N * 3), age: A(), glow: A(), k: A(), m: A(), psx: A(), psy: A() });
  for (let i = 0; i < FLT_N; i++) { fltPut(i, B, cx, cy, f); FLT.age[i] = 9; FLT.m[i] = Math.pow(Math.random(), 2.2); }
  // Prawdziwe gwiazdy: kierunek, jasność i kolor; poprzednie miejsce na ekranie (do kreski) osobno.
  FLT.sky = SKYDATA.stars.map(([ra, dec, mag, bv]) => ({ d: fltDir(ra, dec), mag, c: starColor(bv).map((x) => x & ~7), ph: Math.random() * 6.28 }));
  FLT.ssx = new Float32Array(FLT.sky.length).fill(NaN); FLT.ssy = new Float32Array(FLT.sky.length);
}

// Kreska: kierunek i długość z ruchu na ekranie (ok. 0,4 s ruchu), najwyżej cap pikseli.
// Szybki skręt kamery przy zmianie stacji w Shorcie (tools/render.mjs --skret, autor 28.12.2026: „szybki ruch kamery jak przy
// zmianie pulsara, a nie cięcie”): pod koniec odcinka kamera przyspiesza w stronę następnego pulsara aż do połowy drogi, tam jest
// cięcie, a następny odcinek zaczyna od tej połowy i hamuje na swoim pulsarze. W trakcie gwiazdy ciągną krótkie smugi.
function fltSlerp(a, b, u) {
  const w = Math.acos(clamp(fltDot(a, b), -1, 1));
  if (w < 1e-6) return a;
  const sa = Math.sin((1 - u) * w) / Math.sin(w), sb = Math.sin(u * w) / Math.sin(w);
  return fltNorm(a.map((v, i) => v * sa + b[i] * sb));
}
function fltWhip(fwd, T) {
  const w = window.__fltWhip;
  FLT.capK = 1;
  if (!w) return fwd;
  const D = w.d, mid = (o) => fltSlerp(fltDir(o[0], o[1]), fltDir(psr.ra, psr.dec), 0.5);
  if (w.z && T >= w.a && T < w.a + D) { // wejście: od połowy drogi z poprzedniego pulsara, hamowanie (1 − (1 − u)²)
    const u = (T - w.a) / D, m = mid(w.z), ang = Math.acos(clamp(fltDot(m, fwd), -1, 1));
    FLT.capK = 1 + Math.min(14, (2 * (1 - u) * ang / D) * 5);
    return fltSlerp(m, fwd, 1 - (1 - u) * (1 - u));
  }
  if (w.z && T < w.a) return mid(w.z);
  if (w.do && T > w.b - D) { // wyjście: przyspieszanie (u²) do połowy drogi do następnego
    const u = Math.min(1, (T - (w.b - D)) / D), m = mid(w.do), ang = Math.acos(clamp(fltDot(m, fwd), -1, 1));
    FLT.capK = 1 + Math.min(14, (2 * u * ang / D) * 5);
    return fltSlerp(fwd, m, u * u);
  }
  return fwd;
}
function fltDash(sx, sy, px0, py0, dt, cap, w, col, a) {
  let ex = sx, ey = sy;
  cap *= FLT.capK || 1;
  if (px0 === px0) {
    const dx = (sx - px0) / Math.max(dt, 1e-3) * 0.4, dy = (sy - py0) / Math.max(dt, 1e-3) * 0.4, len = Math.hypot(dx, dy);
    const s = len > cap ? cap / len : 1;
    ex = sx - dx * s; ey = sy - dy * s;
  }
  ctx.lineWidth = w;
  ctx.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${a})`;
  ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(sx + 0.01, sy); ctx.stroke();
}

function drawFlight(dt, time) {
  const S = stage(), cx = S.cx, cy = S.cy - (window.__fltCyOff || 0) * S.h, f = Math.min(S.w, S.h) * 0.6; // __fltCyOff: pulsar w Shorcie 100 px nad środkiem (projekt autora)
  FLT.t += dt;
  const T = FLT.t;
  // Kierunek: grający pulsar, wokół którego kamera wolno błądzi (kilka stopni), i powolny obrót całości.
  const pd = fltDir(psr.ra, psr.dec), pb = fltBasis(pd, 0);
  let ox = 0.06 * Math.sin(T * 0.021) + 0.025 * Math.sin(T * 0.057 + 1), oy = 0.04 * Math.sin(T * 0.017 + 2) + 0.015 * Math.sin(T * 0.049);
  // Wycieczka wokół pulsara na filmie (tools/render.mjs --tour, autor 10.12.2026: „sama zmiana stacji jest fajna, jak niebo się
  // zmienia”): co 4 minuty kamera skręca jak przy zmianie stacji w inny kawałek nieba 20–35° od pulsara, co trzecia wraca do niego;
  // ostatnie 2 minuty filmu przy pulsarze. W aplikacji wyłączone.
  if (window.__fltTour && T < window.__fltTour - 120) {
    const k = Math.floor(T / 240);
    if (k % 3) { const a = k * 2.39996, r = k % 3 === 1 ? 0.36 : 0.6; ox += r * Math.cos(a); oy += r * Math.sin(a); }
  }
  const target = fltNorm(pd.map((v, i) => v + pb.r[i] * ox + pb.u[i] * oy));
  if (!FLT.fwd) FLT.fwd = target;
  // Skręt do celu: prędkość kątowa rośnie i maleje łagodnie, najwyżej ok. 17° na sekundę (przy zmianie stacji przelot).
  const ang = Math.acos(clamp(fltDot(FLT.fwd, target), -1, 1));
  FLT.om = lerp(FLT.om, Math.min(0.3, ang * 0.6), 1 - Math.exp(-dt * 1.5));
  if (ang > 1e-6) {
    const step = Math.min(ang, FLT.om * dt);
    let ax = fltCross(FLT.fwd, target);
    if (Math.hypot(ax[0], ax[1], ax[2]) < 1e-9) ax = fltBasis(FLT.fwd, 0).u; // dokładnie na wprost za nami
    ax = fltNorm(ax);
    const c = Math.cos(step), s = Math.sin(step), k = fltCross(ax, FLT.fwd), d = fltDot(ax, FLT.fwd);
    FLT.fwd = fltNorm(FLT.fwd.map((v, i) => v * c + k[i] * s + ax[i] * d * (1 - c)));
  }
  FLT.roll = 0.18 * Math.sin(T * 0.011) + 0.06 * Math.sin(T * 0.029 + 1);
  const B = fltBasis(fltWhip(FLT.fwd, T), FLT.roll);
  if (!FLT.cam) FLT.cam = [0, 0, 0];
  if (!FLT.p) fltInit(B, cx, cy, f);

  const pal = (MARBLE_PAL[psr.genre] || MARBLE_PAL.ambient).map(hexRGB).map((c) => c.map((v) => Math.round(v * 255)));
  const south = southward();
  // Prędkość lotu: wiatr 300 → wolno, 800 → trochę szybciej (nadal dryf); rozbłysk lekko popycha.
  const want = map(cur.wind, 300, 800, 0.07, 0.14) + vis.flareT * Math.min(1, vis.flareLevel / 3) * 0.06;
  FLT.speed = lerp(FLT.speed, want, 1 - Math.exp(-dt * 0.8));
  for (let k = 0; k < 3; k++) FLT.cam[k] += B.f[k] * FLT.speed * dt;

  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  // Okładka na YouTube (tools/render.mjs --cover, autor 9.12.2026: klatka była za ciemna): jaśniej, grubiej, więcej poświat.
  const cov = !!window.__cover, fb = window.__fltBoost || 1; // fb: film (render --jasno), autor 11.12.2026: „za ciemno”
  const boost = cov ? 2.4 : fb, wide = cov ? 1.6 : 1 + (fb - 1) * 0.5; // okładka: autor „jeszcze jaśniej”
  const sky = (1 + vis.pulseT * 0.1 + vis.flareT * Math.min(1, vis.flareLevel / 4) * 0.6) * boost;
  const tint = mix([235, 238, 255], ROSE, south * 0.7).match(/\d+/g).slice(0, 3).map(Number).map((x) => x & ~7);
  const dustCol = mix(tint, pal[2], 0.3).match(/\d+/g).slice(0, 3).map(Number).map((x) => x & ~7);

  // Prawdziwe gwiazdy (nieskończenie daleko: ruszają się tylko przy skręcie i obrocie kamery); jaśniejsze z poświatą.
  for (let j = 0; j < FLT.sky.length; j++) {
    const s = FLT.sky[j], z = fltDot(s.d, B.f);
    if (z < 0.2) { FLT.ssx[j] = NaN; continue; }
    const sx = cx + (fltDot(s.d, B.r) / z) * f, sy = cy - (fltDot(s.d, B.u) / z) * f;
    const px0 = FLT.ssx[j], py0 = FLT.ssy[j];
    FLT.ssx[j] = sx; FLT.ssy[j] = sy;
    if (sx < -30 || sx > W + 30 || sy < -30 || sy > H + 30) continue;
    const a = clamp((0.95 - s.mag * 0.13) * (0.9 + 0.1 * Math.sin(T * 1.3 + s.ph)) * sky, 0.1, 1), w = Math.max(0.7, 2.3 - s.mag * 0.3);
    const col = south > 0.05 ? mix(s.c, ROSE, south * 0.5).match(/\d+/g).slice(0, 3).map(Number).map((x) => x & ~7) : s.c;
    fltDash(sx, sy, px0, py0, dt, 2.5, w * wide, col, a);
    // na filmie poświatę mają też słabsze gwiazdy; --poswiata (Short, autor 28.12.2026: „dużo mniej świecących gwiazd”) ustawia próg
    const gm = cov ? 4.2 : window.__fltGlowMag || 2.2 + (fb - 1) * 1.5;
    if (s.mag < gm) {
      const q = (5 + (gm - s.mag) * (cov ? 7 : 5)) * wide;
      ctx.globalAlpha = clamp(a * 0.6, 0, 1);
      ctx.drawImage(fltSprite(col), sx - q, sy - q, q * 2, q * 2);
      ctx.globalAlpha = 1;
    }
  }

  // Błysk pulsara (u szybkich: uderzenie): w głębi pojawia się jedna nowa gwiazda, rozbłyska i zostaje zwykłą gwiazdą
  // (autor: „1 gwiazda na bit, jakby się pojawiała”); rozbłysk gaśnie w ok. 1 s.
  const kick = vis.fast ? vis.beatT : vis.pulseT;
  if (kick > FLT.pulse + 0.3) {
    const i = FLT_L.far[0] + Math.floor(Math.random() * FLT_L.far[1]);
    fltPut(i, B, cx, cy, f, 1.2 + Math.random() * 0.8);
    FLT.age[i] = 1.1; FLT.k[i] = 1; FLT.m[i] = 0.3 + Math.random() * 0.35; // potem zwykła, bez poświaty (autor: przy gęstym bicie za dużo świecących)
    // Do tego na błysk zapala się jedna mijana gwiazda średnio daleko, biała (nuty są w kolorze pulsara); nowa w głębi była
    // za daleko, żeby ją zobaczyć (autor, 13.12.2026, film J2144: „nie widzę, żeby się na bit zapalała”).
    for (let t = 0; t < 30; t++) {
      const j = Math.floor(Math.random() * FLT_L.star[1]), z = (FLT.p[j * 3] - FLT.cam[0]) * B.f[0] + (FLT.p[j * 3 + 1] - FLT.cam[1]) * B.f[1] + (FLT.p[j * 3 + 2] - FLT.cam[2]) * B.f[2];
      if (z > 0.25 && z < 0.7 && FLT.glow[j] < 0.05) { FLT.k[j] = 1; break; }
    }
  }
  FLT.pulse = kick;
  // Nuty: każda zapala jedną gwiazdę średnio daleko (widać, jak płynie i gaśnie).
  while (FLT.lit > 0) {
    FLT.lit--;
    for (let k = 0; k < 20; k++) {
      const i = Math.floor(Math.random() * FLT_L.star[1]), z = (FLT.p[i * 3] - FLT.cam[0]) * B.f[0] + (FLT.p[i * 3 + 1] - FLT.cam[1]) * B.f[1] + (FLT.p[i * 3 + 2] - FLT.cam[2]) * B.f[2];
      if (z > 0.3 && z < 0.8) { FLT.glow[i] = 1; break; }
    }
  }

  // Wymyślone gwiazdy i pył: położenie w przestrzeni względem kamery.
  const dustN = Math.round(map(cur.dens, 0.5, 15, 400, FLT_L.dust[1]));
  for (let i = 0; i < FLT_N; i++) {
    const L = fltLayer(i);
    if (L === FLT_L.dust && i - L[0] >= dustN) { FLT.psx[i] = NaN; continue; }
    const rx = FLT.p[i * 3] - FLT.cam[0], ry = FLT.p[i * 3 + 1] - FLT.cam[1], rz = FLT.p[i * 3 + 2] - FLT.cam[2];
    const x = rx * B.r[0] + ry * B.r[1] + rz * B.r[2], y = rx * B.u[0] + ry * B.u[1] + rz * B.u[2], z = rx * B.f[0] + ry * B.f[1] + rz * B.f[2];
    const sx = cx + (x / z) * f, sy = cy - (y / z) * f;
    if (z < L[2] * 0.5 || z > L[3] * 1.3 || sx < -80 || sx > W + 80 || sy < -80 || sy > H + 80) {
      // Wyleciała z kadru: nowa w losowym miejscu (pojawi się łagodnie); gwiazdy i dalekie raczej z głębi.
      fltPut(i, B, cx, cy, f, L === FLT_L.dust ? 0 : L[3] * (0.6 + Math.random() * 0.4)); continue;
    }
    const px0 = FLT.psx[i], py0 = FLT.psy[i];
    FLT.psx[i] = sx; FLT.psy[i] = sy;
    FLT.age[i] += dt;
    const age = FLT.age[i], m = FLT.m[i];
    const near = clamp(1 - (z - L[2]) / (L[3] - L[2]), 0, 1);
    // Łagodnie się pojawia (wiek) i gaśnie tuż przy nas (żadnych wielkich plam przed kamerą).
    const fade = Math.min(1, age / 1.5) * clamp((z / L[2] - 0.5) * 2, 0, 1);
    const g = FLT.glow[i]; if (g > 0.01) FLT.glow[i] = g * Math.exp(-dt * 1.1); // nuta gaśnie w ok. 2–3 s
    const kk = FLT.k[i]; if (kk > 0.01) FLT.k[i] = kk * Math.exp(-dt * 2.2);
    let col = tint, a, w;
    if (L === FLT_L.dust) { col = dustCol; a = 0.1 + near * 0.35; w = 0.6 + near * 0.5; }
    else if (L === FLT_L.far) { a = 0.2 + m * 0.5 + kk * 0.6; w = 0.6 + m * 1.2 + kk * 0.8; }
    else { a = 0.15 + near * near * 0.7; w = 0.6 + near * 0.6; }
    if (g > 0.02) { col = pal[3]; a += g * 0.8; w += g; }
    else if (L === FLT_L.star && kk > 0.02) { a += kk * 0.8; w += kk; } // zapalona błyskiem: biała
    a = clamp(a * fade * sky, 0, 1);
    if (a < 0.02) continue;
    if (cov && L === FLT_L.star && i % 37 === 0 && near > 0.3) { col = pal[3]; a = Math.min(1, a + 0.4); } // na okładce kilka gwiazd w kolorze pulsara
    fltDash(sx, sy, px0, py0, dt, L === FLT_L.dust ? 1 + near * 2 : 0.5 + near * 1.6, w * wide, col, a);
    // Poświata: gwiazda z błysku, co któraś bliższa gwiazda i każda zapalona nutą.
    const glowFar = L === FLT_L.far && kk > 0.05, glowStar = L === FLT_L.star && ((i % (cov ? 37 : 71) === 0 && near > (cov ? 0.3 : 0.4)) || g > 0.05 || kk > 0.05);
    if (glowFar || glowStar) {
      const gs = Math.max(g, kk); // gwiazda (nie daleka) zapalona nutą albo błyskiem
      const q = glowFar ? w * (5 + kk * 8) : 4 + near * 9 + gs * 14;
      ctx.globalAlpha = clamp(a * 0.7 + (glowFar ? g : gs) * 0.4, 0, 1);
      ctx.drawImage(fltSprite(col), sx - q, sy - q, q * 2, q * 2);
      ctx.globalAlpha = 1;
    }
  }
  if (window.__fltPsr) fltPulsars(B, cx, cy, f, dt, kick);
  ctx.globalCompositeOperation = "source-over";
  if (cov && window.__coverText) fltCoverText(pal); // napis tylko na życzenie (--cover-text); autor dodaje własny
}

// Napis na okładce: nazwa pulsara duża, pod nią gatunek w kolorze pulsara i krótki opis; lewy dolny róg, z cieniem pod spodem.
function fltCoverText(pal) {
  if (!FLT.font && document.fonts) { FLT.font = 1; document.fonts.load('40px "JetBrains Mono"'); }
  const s = Math.min(W / 1920, H / 1080), x = 110 * s, y = H - 130 * s;
  const sh = ctx.createLinearGradient(0, H * 0.55, 0, H);
  sh.addColorStop(0, "rgba(10,11,18,0)"); sh.addColorStop(1, "rgba(10,11,18,0.75)");
  ctx.fillStyle = sh; ctx.fillRect(0, H * 0.55, W, H * 0.45);
  const mono = '"JetBrains Mono", ui-monospace, Menlo, monospace', g = GENRES[psr.genre], c = pal[3];
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "rgba(255,255,255,0.96)"; ctx.font = `400 ${Math.round(132 * s)}px ${mono}`;
  ctx.fillText(psrTitle(psr), x, y - 92 * s);
  ctx.fillStyle = `rgb(${c[0]},${c[1]},${c[2]})`; ctx.font = `400 ${Math.round(56 * s)}px ${mono}`;
  const label = ((g && g.label) || "").toUpperCase();
  ctx.fillText(label, x, y);
  const lw = ctx.measureText(label + " ").width;
  ctx.fillStyle = "rgba(255,255,255,0.7)"; ctx.font = `400 ${Math.round(40 * s)}px ${mono}`;
  ctx.fillText("· played by the Sun and the pulsar", x + lw, y);
}

// Pulsar na środku (tylko render Shortów, tools/render.mjs --pulsar; autor 30.12.2026: „pokazać je na naszym Locie, błyski na
// środku”; w aplikacji pulsar na środku odrzucony 8.12.2026). Jasny punkt z poświatą w kolorze stacji, błyska w swoim prawdziwym
// rytmie (razem z uderzeniem), jeden rozmiar dla wszystkich; u dalszego błysk
// gaśnie wolniej i miękko, bo sygnał rozmywa gaz między gwiazdami (miara dyspersji DM z ATNF).
function fltPulsars(B, cx, cy, f, dt, kick) {
  if (kick > (FLT.psrK || 0) + 0.3) FLT.psrF = 1;
  FLT.psrK = kick;
  const tau = Math.min(clamp(0.05 + (psr.dm || 20) * 0.003, 0.08, 0.4), psr.P * 0.4);
  FLT.psrF = (FLT.psrF || 0) * Math.exp(-dt / tau);
  const w = window.__fltWhip || {}, list = [[psr, FLT.psrF, true]];
  for (const id of [w.zid, w.doid]) { const p = id && PULSARS.find((x) => x.id === id); if (p) list.push([p, 0, false]); }
  const m = Math.min(W, H);
  for (const [p, fl, main] of list) {
    const d = fltDir(p.ra, p.dec), z = fltDot(d, B.f);
    if (z < 0.2) continue;
    const sx = cx + (fltDot(d, B.r) / z) * f, sy = cy - (fltDot(d, B.u) / z) * f;
    if (sx < -m * 0.3 || sx > W + m * 0.3 || sy < -m * 0.3 || sy > H + m * 0.3) continue;
    // Wg projektu autora z Figmy (druga wersja, 30.12.2026; przy 1080 px): biały punkt 6 px i miękka poświata ok. 120 px
    // (autor: „za duże, w intro wyglądało to lepiej”); na błysk poświata szeroko w kolorze stacji. Sąsiedni (poprzedni i następny
    // przy skręcie kamery) to mały słaby punkt bez poświaty, który wyłania się dopiero blisko środka kadru (autor: „one nie
    // świecą jak słońce”).
    if (!main) {
      const near = clamp(1 - Math.hypot(sx - cx, sy - cy) / (m * 0.45), 0, 1);
      if (near < 0.02) continue;
      ctx.globalAlpha = near * near * 0.7;
      ctx.fillStyle = "#f4f4ff"; ctx.beginPath(); ctx.arc(sx, sy, m * 0.0028, 0, 6.2832); ctx.fill();
      continue;
    }
    const pal = (MARBLE_PAL[p.genre] || MARBLE_PAL.ambient).map(hexRGB).map((c) => c.map((v) => Math.round(v * 255) & ~7));
    if (fl > 0.02) {
      const big = m * (0.16 + 0.4 * fl);
      ctx.globalAlpha = clamp(fl * 0.55, 0, 1);
      ctx.drawImage(fltSprite(pal[3]), sx - big, sy - big, big * 2, big * 2);
    }
    const halo = m * 0.11 * (1 + fl * 0.5);
    const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, halo);
    const ha = 0.16 + fl * 0.3;
    g.addColorStop(0, `rgba(255,255,255,${ha})`); g.addColorStop(0.35, `rgba(255,255,255,${ha * 0.45})`); g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.globalAlpha = 1; ctx.fillStyle = g; ctx.fillRect(sx - halo, sy - halo, halo * 2, halo * 2);
    const core = m * 0.0056 * (1 + fl * 0.3);
    ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.arc(sx, sy, core, 0, 6.2832); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
