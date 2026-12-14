// ---------- Kierunek 3: Cymatyka ----------
// Piasek na drgającej płytce zsuwa się do linii węzłowych figury Chladniego. Figurę wyznacza akord.
const CY_MAX = 5200;
const CY = { x: new Float32Array(CY_MAX), y: new Float32Array(CY_MAX), n: 0, m: 0, kick: 0, ready: false };
const CY_MODES = [[2, 5], [3, 7], [2, 7], [3, 8], [4, 7], [1, 6], [3, 5], [5, 8], [2, 9], [4, 9], [5, 7], [1, 8]];
function drawCymatics(dt, time) {
  // Nowa wersja pod ?dev; shader tworzony przy pierwszej klatce, bo makeShader() jest w marble.js, wczytywanym później.
  if (CY2_ON) {
    if (CY2.S === undefined) CY2.S = makeShader(CY2_FRAG, ["beat", "dark", "flare", "mixK", "lA", "lB", "wid", "dens", "jit", "tilt", "rot", "mA", "mB"]);
    if (CY2.S) return drawCymatics2(dt, time);
  }
  ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);
  if (!CY.ready) { for (let i = 0; i < CY_MAX; i++) { CY.x[i] = Math.random(); CY.y[i] = Math.random(); } CY.ready = true; }
  const S = stage(), side = Math.min(S.w * 0.94, S.h), x0 = S.cx - side / 2, y0 = S.cy - side / 2;
  const [n, m] = CY_MODES[((vis.chordPc ?? 0) + PULSARS.indexOf(psr) * 5) % 12];
  if (n !== CY.n || m !== CY.m) { CY.n = n; CY.m = m; CY.kick = Math.max(CY.kick, 0.012); }
  CY.kick *= Math.exp(-dt * 2.2);
  const count = Math.round(map(cur.dens, 1, 15, 2400, CY_MAX));
  const jitter = 0.0016 + E.bright() * 0.0036 + CY.kick + vis.pulseT * 0.0012, pull = 0.014 / (Math.PI * (n + m)), PI = Math.PI;
  ctx.fillStyle = mix(BONE, ROSE, southward(), 0.86);
  for (let i = 0; i < count; i++) {
    let x = CY.x[i], y = CY.y[i];
    const cnx = Math.cos(n * PI * x), cmx = Math.cos(m * PI * x), cny = Math.cos(n * PI * y), cmy = Math.cos(m * PI * y);
    const f = cnx * cmy - cmx * cny;
    const fx = PI * (-n * Math.sin(n * PI * x) * cmy + m * Math.sin(m * PI * x) * cny);
    const fy = PI * (-m * cnx * Math.sin(m * PI * y) + n * cmx * Math.sin(n * PI * y));
    x += -f * fx * pull + (Math.random() - 0.5) * jitter;
    y += -f * fy * pull + (Math.random() - 0.5) * jitter;
    if (x < 0 || x > 1) x = Math.random();
    if (y < 0 || y > 1) y = Math.random();
    CY.x[i] = x; CY.y[i] = y;
    ctx.fillRect(x0 + x * side, y0 + y * side, 1.5, 1.5);
  }
}

// ---------- Cymatyka 2 (13.12.2026, tylko pod ?dev; autor: „kolory pulsara, okrągła”) ----------
// Wzór: nagranie autora (curlflow.eu). Okrągła płytka na cały ekran, lekko przechylona i wolno obracana; piasek świeci:
// gdzie go dużo (linie węzłowe), tam goręcej, od ciemnego tła przez kolory pulsara (MARBLE_PAL) do bieli. Liczone w WebGL.
// Figura z akordu jak w starej (najniższa nuta + przesunięcie pulsara); przy zmianie piasek rozsypuje się i w 2,5 s
// zbiega do nowych linii. Wiatr: drżenie ziaren i obrót, gęstość: ile piasku, błysk podrzuca, rozbłysk rozpala,
// Bz na południe ściemnia i różowi. `?dev&stary` pokazuje starą wersję. Bez WebGL zostaje stara.
const CY2_ON = /[?&]dev\b/.test(location.search) && !/[?&]stary\b/.test(location.search);
// Mody okrągłej płytki: [kąt n1, pierścienie k1, kąt n2, pierścienie k2, udział drugiego]. Dwa mody naraz dają płatki.
const CY2_MODES = [[6, 4, 3, 7, 0.6], [8, 5, 4, 3, -0.5], [5, 6, 10, 3, 0.55], [12, 4, 6, 6, 0.5], [7, 5, 14, 3, -0.45], [9, 3, 3, 8, 0.6],
  [10, 6, 5, 4, -0.55], [4, 7, 8, 5, 0.5], [14, 5, 7, 7, 0.4], [11, 4, 6, 8, -0.5], [16, 6, 8, 3, 0.45], [3, 9, 12, 5, 0.5]];
const CY2_FRAG = `precision highp float;
uniform vec2 R; uniform float T, beat, dark, flare, mixK, lA, lB, wid, dens, jit, tilt, rot; uniform vec4 mA, mB; uniform vec3 c0, c1, c2, c3;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float mode(vec4 m, float l, float r, float a){
  return cos(m.y*3.14159*r - m.x*.785) * cos(m.x*a) + l * cos(m.w*3.14159*r - m.z*.785) * cos(m.z*a); }
float field(vec2 p){ float r = length(p), a = atan(p.y, p.x) + rot;
  return mix(mode(mA, lA, r, a), mode(mB, lB, r, a), mixK); }
void main(){
  // Dłuższy bok ekranu to średnica płytki: na komputerze i na telefonie płytka wypełnia cały ekran.
  vec2 uv = (gl_FragCoord.xy - .5*R) / max(R.x, R.y) * 2.;
  // Płytka przechylona do tyłu: promień z oka przecina pochyloną płaszczyznę.
  vec3 rd = normalize(vec3(uv, -2.4)), C = vec3(0., 0., -2.4), nn = vec3(0., sin(tilt), cos(tilt));
  vec3 P = rd * (dot(C, nn) / dot(rd, nn)) - C;
  vec2 p = vec2(P.x, dot(P, vec3(0., cos(tilt), -sin(tilt))));
  float r = length(p);
  // Ziarna: komórki na płytce (obracają się i pochylają razem z nią), w każdej okrągłe, miękkie ziarenko w losowym
  // miejscu, lekko drżące z wiatrem (14.12.2026: kwadratowe komórki wyglądały jak powiększony pixel art).
  vec2 q = p * 300., cell = floor(q);
  vec2 jj = (vec2(h(cell + floor(T*10.)), h(cell + floor(T*10.) + 17.3)) - .5) * jit;
  vec2 gc = vec2(h(cell + 7.7), h(cell + 9.1)) * .5 + .25;
  float f = field((cell + gc) / 300. + jj);
  float disc = smoothstep(.5, .15, length(fract(q) - gc - jj * 300.));
  float w = wid * (1. + 1.6*sin(mixK*3.14159)); // w czasie zmiany figury piasek się rozsypuje
  float d = exp(-f*f / (w*w)), halo = exp(-f*f / (16.*w*w)), wide = exp(-f*f / (80.*w*w));
  float grain = step(h(cell + 3.1), d*dens + .025) * disc * 2.1; // okrągłe ziarna zajmują mniej miejsca niż kwadraty, więc jaśniejsze
  // Linie świecą kolorem pulsara (c2–c3), poświata wokół nich c1; do bieli dochodzi dopiero błysk i rozbłysk (13.12.2026:
  // pierwsza klatka była prawie biała).
  float heat = grain * (.22 + .52*d) + .38*halo*dens + .14*wide;
  heat += exp(-r*r*1100.) * (.45 + 1.1*beat); // jądro: pulsar w środku płytki
  heat *= (.8 + .55*beat + .9*flare) * smoothstep(1.45, .95, r);
  vec3 col = c0 * .55;
  col = mix(col, c1, smoothstep(.0, .25, heat));
  col = mix(col, c2, smoothstep(.2, .55, heat));
  col = mix(col, c3, smoothstep(.55, .95, heat));
  col += vec3(1.) * smoothstep(.95, 1.5, heat) * .4;
  col = mix(col, vec3(dot(col, vec3(.3,.5,.2))) * vec3(1.05,.55,.8), dark*.35);
  col *= 1. - .35*dot(uv, uv);
  gl_FragColor = vec4(clamp(col, 0., 1.), 1.);
}`;
const CY2 = { S: undefined, from: null, to: null, k: 1, rot: 0 };
function drawCymatics2(dt, time) {
  const idx = ((vis.chordPc ?? 0) + PULSARS.indexOf(psr) * 5) % 12;
  if (CY2.to === null) { CY2.from = CY2.to = idx; }
  else if (idx !== CY2.to) { CY2.from = CY2.to; CY2.to = idx; CY2.k = 0; }
  CY2.k = Math.min(1, CY2.k + dt / 2.5);
  const e = CY2.k * CY2.k * (3 - 2 * CY2.k);
  CY2.rot += dt * map(cur.wind, 300, 800, 0.015, 0.06);
  const A = CY2_MODES[CY2.from], B = CY2_MODES[CY2.to];
  // Ostrzej niż inne style (do 1800 px zamiast 960): ziarenka są drobne i rozciągnięte robiły się kanciaste.
  const kRes = Math.min(DPR, 1800 / W);
  shaderFrame(CY2.S, Math.round(W * kRes), Math.round(H * kRes), dt, 1, (gl, U) => {
    gl.uniform4f(U.mA, A[0], A[1], A[2], A[3]); gl.uniform1f(U.lA, A[4]);
    gl.uniform4f(U.mB, B[0], B[1], B[2], B[3]); gl.uniform1f(U.lB, B[4]);
    gl.uniform1f(U.mixK, e);
    gl.uniform1f(U.wid, 0.075);
    gl.uniform1f(U.dens, map(cur.dens, 1, 15, 0.55, 1));
    gl.uniform1f(U.jit, map(cur.wind, 300, 800, 0.002, 0.01) + vis.pulseT * 0.006 + vis.flareT * 0.02);
    gl.uniform1f(U.tilt, 0.42 + 0.08 * Math.sin(time * 0.11));
    gl.uniform1f(U.rot, CY2.rot);
    gl.uniform1f(U.beat, Math.min(1, vis.pulseT * 0.8 + vis.beatT));
    gl.uniform1f(U.dark, southward());
    gl.uniform1f(U.flare, Math.min(1, vis.flareT * (vis.flareLevel >= 4 ? 1 : 0.6)));
  });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(CY2.S.c, 0, 0, W, H);
}
