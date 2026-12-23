// ---------- Odtwarzacz: kropka, fala, okładka ----------
// Kropka w pasku miga jak pulsar na mapie: wolny błyska i gaśnie w swoim okresie, szybki drga.
// Błysk liczony od ostatniego impulsu, więc przy grze zgadza się z dźwiękiem.
const dotEl = $("psrDot"), coverDot = $("coverDot");
function dotGlow(now) {
  const glow = psr.P < 0.2 ? 0.55 + 0.25 * Math.sin(now * 40) : Math.exp(-Math.max(0, now - (vis.pulseAt || 0)) / psr.P * 9);
  dotEl.style.opacity = (0.45 + 0.55 * glow).toFixed(2);
  dotEl.style.boxShadow = `0 0 ${(4 + glow * 10).toFixed(1)}px rgba(255,214,140,${(0.25 + glow * 0.6).toFixed(2)})`;
  if (coverDot && coverDot.offsetWidth) coverDot.style.opacity = (0.6 + 0.4 * glow).toFixed(2);
}
// Słupki w odtwarzaczu (komputer), jak analizator widma w radiu (autor, 19.11.2026): każdy słupek stoi w miejscu i ma swoje pasmo,
// basy z lewej, góra z prawej (pasma rozłożone jak słuch, logarytmicznie). Szybko rosną, wolno opadają. Bez grania płaska, szara linia.
// Każde płótno ze słupkami ma swój stan (makeSpectrum); rysowanie słupków (paint) zależy od miejsca: odtwarzacz na komputerze, karta na telefonie.
function makeSpectrum(id, paint, px = 4) { return { bars: new Float32Array(0), at: 0, id, el: null, paint, px }; }
function drawSpectrum(S, t) {
  const c = S.el || (S.el = $(S.id));
  if (!c || !c.offsetWidth) return;
  const dt = Math.min(0.1, (t - S.at) / 1000); S.at = t;
  const W = c.offsetWidth, H = c.offsetHeight, want = Math.max(12, Math.floor(W / S.px));
  if (S.bars.length !== want) S.bars = new Float32Array(want);
  const n = S.bars.length, fft = A && playing ? A.fft.getValue() : null;
  for (let i = 0; i < n; i++) {
    const u = 0.1 + 0.76 * (i / (n - 1)); // od ok. 90 Hz do ok. 11 kHz; wyżej prawie nic nie gra
    // Wyższe pasma mają naturalnie mniej energii: podbicie rośnie ku górze (jak w analizatorach), żeby prawa strona też żyła.
    const v = fft ? Math.pow(map(fft[Math.min(fft.length - 1, Math.round(Math.pow(fft.length, u)) - 1)] + 26 * u, -80, -20, 0, 1), 1.3) : 0;
    S.bars[i] = v > S.bars[i] ? lerp(S.bars[i], v, 1 - Math.exp(-dt * 30)) : S.bars[i] * Math.exp(-dt * 5);
  }
  const dpr = devicePixelRatio || 1;
  if (c.width !== Math.round(W * dpr)) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); }
  const ctx = c.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
  S.paint(ctx, W, H, S.bars);
}
// Komputer: cienkie słupki 1 px co 3 px na środku wysokości, różowe przy graniu (makieta autora, 6.12.2026).
const PW = makeSpectrum("pWave", (ctx, W, H, bars) => {
  const n = bars.length, step = W / n;
  ctx.fillStyle = playing ? "rgba(255,79,122,0.85)" : "rgba(255,255,255,0.08)"; // bez grania ciemniej (autor, 9.12.2026)
  for (let i = 0; i < n; i++) {
    const h = Math.max(2, bars[i] * (H - 2));
    ctx.fillRect(Math.round(i * step + (step - 1) / 2), (H - h) / 2, 1, h);
  }
}, 3);
function drawPlayerWave(t) { drawSpectrum(PW, t); }
// Okładka w odtwarzaczu na telefonie (projekt autora, 29.11.2026): ten sam marmur w kolorach pulsara, własny mały kontekst
// 84 × 84 px, więc płynie także na mapie (scena wtedy stoi), a kosztuje tyle co nic. Tworzona dopiero, gdy okładka jest widoczna.
let COVER = null;
const coverEl = $("cover");
// Okładka na ekran blokady (autor, 7.12.2026: była tylko gradientem): jedna klatka tego samego marmuru, 512 × 512, z osobnego
// kontekstu, od razu w kolorach nowego pulsara (bez przejścia 2 s). Zdjęcie trzeba zrobić tuż po rysowaniu, w tym samym zadaniu.
let ART = null;
function coverSnapshot() {
  if (ART === null) ART = makeShader(MARBLE_FRAG, ["beat", "warp", "dark", "flare"]) || false;
  if (!ART) return null;
  ART.pal = null; ART.t = 7 + Math.random() * 50;
  shaderFrame(ART, 512, 512, 0, 0, (gl, U) => {
    gl.uniform1f(U.beat, 0.35);
    gl.uniform1f(U.warp, map(cur.dens, 1, 20, 1.5, 3.2));
    gl.uniform1f(U.dark, southward());
    gl.uniform1f(U.flare, 0);
  });
  try { return ART.c.toDataURL("image/jpeg", 0.88); } catch (e) { return null; }
}
function drawCover(dt) {
  if (!coverEl || !coverEl.offsetWidth) return;
  if (!COVER) { COVER = makeShader(MARBLE_FRAG, ["beat", "warp", "dark", "flare"]) || false; if (COVER) coverEl.prepend(COVER.c); }
  if (!COVER) return;
  shaderFrame(COVER, 84, 84, dt, map(cur.wind, 300, 800, 0.35, 1.3), (gl, U) => {
    gl.uniform1f(U.beat, Math.min(1, vis.pulseT * 0.8 + vis.beatT));
    gl.uniform1f(U.warp, map(cur.dens, 1, 20, 1.5, 3.2));
    gl.uniform1f(U.dark, southward());
    gl.uniform1f(U.flare, Math.min(1, vis.flareT * 0.6));
  });
}
