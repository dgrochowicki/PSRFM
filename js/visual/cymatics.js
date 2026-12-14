// ---------- Kierunek 3: Cymatyka ----------
// Piasek na drgającej płytce zsuwa się do linii węzłowych figury Chladniego. Figurę wyznacza akord.
const CY_MAX = 5200;
const CY = { x: new Float32Array(CY_MAX), y: new Float32Array(CY_MAX), n: 0, m: 0, kick: 0, ready: false };
const CY_MODES = [[2, 5], [3, 7], [2, 7], [3, 8], [4, 7], [1, 6], [3, 5], [5, 8], [2, 9], [4, 9], [5, 7], [1, 8]];
function drawCymatics(dt, time) {
  // Nowa wersja pod ?dev; shader tworzony przy pierwszej klatce, bo makeShader() jest w marble.js, wczytywanym później.
  if (CY2_ON) {
    if (CY2.S === undefined) { CY2.S = makeShader(CY2_FRAG, CY2_U); CY2.P = CY2.S && makeCyGrains(); }
    if (CY2.S && CY2.P) return drawCymatics2(dt, time);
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
// Wzór: nagranie autora (curlflow.eu). Okrągła płytka na cały ekran, lekko przechylona i wolno obracana; piasek świeci
// w kolorach pulsara (MARBLE_PAL). Dwie warstwy (14.12.2026, autor: piasek malowany shaderem „wygląda jak pixel art”):
// miękka poświata linii w niskiej rozdzielczości (shader na cały ekran) i prawdziwe ziarna, do 120 tys. punktów WebGL
// w pełnej rozdzielczości ekranu, dodawane światłem (gdzie się zbiegają, tam jaśniej). Ziarno nie ma pamięci: z miejsca
// startowego kilka kroków zsuwa się po spadku pola do najbliższej linii węzłowej, więc przy płynnej zmianie figury
// piasek sam przepływa do nowych linii.
// Figura z akordu jak w starej (najniższa nuta + przesunięcie pulsara); przy zmianie piasek rozsypuje się i w 2,5 s
// zbiega do nowych linii. Wiatr: drżenie ziaren i obrót, gęstość: ile piasku, błysk podrzuca, rozbłysk rozpala,
// Bz na południe ściemnia i różowi. `?dev&stary` pokazuje starą wersję. Bez WebGL zostaje stara.
const CY2_ON = /[?&]dev\b/.test(location.search) && !/[?&]stary\b/.test(location.search);
// Mody okrągłej płytki: [kąt n1, pierścienie k1, kąt n2, pierścienie k2, udział drugiego]. Dwa mody naraz dają płatki.
const CY2_MODES = [[6, 4, 3, 7, 0.6], [8, 5, 4, 3, -0.5], [5, 6, 10, 3, 0.55], [12, 4, 6, 6, 0.5], [7, 5, 14, 3, -0.45], [9, 3, 3, 8, 0.6],
  [10, 6, 5, 4, -0.55], [4, 7, 8, 5, 0.5], [14, 5, 7, 7, 0.4], [11, 4, 6, 8, -0.5], [16, 6, 8, 3, 0.45], [3, 9, 12, 5, 0.5]];
const CY2_U = ["beat", "dark", "flare", "mixK", "lA", "lB", "wid", "dens", "jit", "tilt", "rot", "mA", "mB", "px"];
// Wspólne dla obu warstw: pole płytki (dwa mody okrągłej płytki, płynne przejście między figurami).
const CY2_GLSL = `
uniform float T, beat, dark, flare, mixK, lA, lB, wid, dens, jit, tilt, rot, px; uniform vec4 mA, mB; uniform vec3 c0, c1, c2, c3;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float mode(vec4 m, float l, float r, float a){
  return cos(m.y*3.14159*r - m.x*.785) * cos(m.x*a) + l * cos(m.w*3.14159*r - m.z*.785) * cos(m.z*a); }
float field(vec2 p){ float r = length(p), a = atan(p.y, p.x) + rot;
  return mix(mode(mA, lA, r, a), mode(mB, lB, r, a), mixK); }
vec3 tint(vec3 col){ return mix(col, vec3(dot(col, vec3(.3,.5,.2))) * vec3(1.05,.55,.8), dark*.35); }`;
// Poświata: tylko miękkie światło wokół linii i jądro, liczone w niskiej rozdzielczości (jest rozmyte, więc nie widać).
const CY2_FRAG = `precision highp float;
uniform vec2 R;` + CY2_GLSL + `
void main(){
  // Dłuższy bok ekranu to średnica płytki: na komputerze i na telefonie płytka wypełnia cały ekran.
  vec2 uv = (gl_FragCoord.xy - .5*R) / max(R.x, R.y) * 2.;
  // Płytka przechylona do tyłu: promień z oka przecina pochyloną płaszczyznę.
  vec3 rd = normalize(vec3(uv, -2.4)), C = vec3(0., 0., -2.4), nn = vec3(0., sin(tilt), cos(tilt));
  vec3 P = rd * (dot(C, nn) / dot(rd, nn)) - C;
  vec2 p = vec2(P.x, dot(P, vec3(0., cos(tilt), -sin(tilt))));
  float r = length(p), f = field(p);
  float w = wid * (1. + 1.6*sin(mixK*3.14159)); // w czasie zmiany figury piasek się rozsypuje
  float heat = .3*exp(-f*f / (16.*w*w))*dens + .12*exp(-f*f / (80.*w*w));
  heat += exp(-r*r*1100.) * (.45 + 1.1*beat); // jądro: pulsar w środku płytki
  heat *= (.8 + .55*beat + .9*flare) * smoothstep(1.45, .95, r);
  vec3 col = c0 * .55;
  col = mix(col, c1, smoothstep(.0, .3, heat));
  col = mix(col, c2, smoothstep(.25, .8, heat));
  col += vec3(1.) * smoothstep(.8, 1.4, heat) * .4;
  col = tint(col) * (1. - .35*dot(uv, uv));
  gl_FragColor = vec4(clamp(col, 0., 1.), 1.);
}`;
// Ziarna: a.xy miejsce startowe na ekranie (−1…1, potem rzut na płytkę), a.z liczba losowa ziarna. Start z ekranu,
// a nie z całego koła płytki: wcześniej połowa ziaren leżała poza kadrem (14.12.2026, autor chciał gęstszych linii).
const CY2_VERT = `uniform vec2 R;` + CY2_GLSL + `
attribute vec3 a; varying float v;
void main(){
  vec2 uv0 = a.xy * R / max(R.x, R.y) * 1.03;
  vec3 rd = normalize(vec3(uv0, -2.4)), C = vec3(0., 0., -2.4), nn = vec3(0., sin(tilt), cos(tilt));
  vec3 P0 = rd * (dot(C, nn) / dot(rd, nn)) - C;
  vec2 p = vec2(P0.x, dot(P0, vec3(0., cos(tilt), -sin(tilt))));
  // Prawie cały piasek dochodzi do linii, 6% zostaje rozsypane; w czasie zmiany figury mniej osiada.
  float settle = (fract(a.z * 7.13) < .06 ? .3 : 1.) * (1. - .55*sin(mixK*3.14159));
  for (int i = 0; i < 7; i++) {
    float f = field(p), e = .003;
    vec2 g = vec2(field(p + vec2(e, 0.)) - f, field(p + vec2(0., e)) - f) / e;
    vec2 st = -f * g / (dot(g, g) + 4.);
    float L = length(st); if (L > .06) st *= .06 / L;
    p += st * settle;
  }
  // Drżenie z wiatru i błysku: nowe przesunięcie co 1/15 s.
  float tk = floor(T * 15.);
  p += (vec2(h(a.xy * 91. + tk), h(a.yx * 57. + tk + 3.1)) - .5) * jit;
  float f = field(p), w = wid * (1. + 1.6*sin(mixK*3.14159)), d = exp(-f*f / (w*w));
  float r = length(p);
  // Z płytki na ekran: punkt pochylonej płaszczyzny rzutowany perspektywą (odwrotność promienia w poświacie).
  vec3 P = vec3(p.x, p.y * cos(tilt), -2.4 - p.y * sin(tilt));
  vec2 uv = P.xy * 2.4 / -P.z;
  gl_Position = vec4(uv * max(R.x, R.y) / R, 0., 1.);
  gl_PointSize = px * (1. + .35*beat);
  v = (.35 + .65*d) * (.75 + .5*beat + .9*flare) * smoothstep(1.45, .95, r);
}`;
const CY2_PFRAG = `precision highp float;` + CY2_GLSL + `
varying float v;
void main(){
  float k = smoothstep(.5, .25, length(gl_PointCoord - .5));
  vec3 col = mix(c2, c3, clamp(v, 0., 1.)) + vec3(.6) * max(v - .9, 0.);
  gl_FragColor = vec4(tint(col) * v * k * .6, 1.);
}`;
const CY2_N = 120000; // 60 tys. dawało za cienkie linie (pierwsza klatka, 14.12.2026)
function makeCyGrains() {
  const c = document.createElement("canvas");
  const gl = c.getContext("webgl", { antialias: false, premultipliedAlpha: true, alpha: true });
  if (!gl) return null;
  const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.warn("Cymatyka 2:", gl.getShaderInfoLog(x)); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, "precision highp float;\n" + CY2_VERT));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, CY2_PFRAG));
  gl.bindAttribLocation(pr, 0, "a"); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  // Miejsca startowe: równo po ekranie (rzut na płytkę w shaderze).
  const A = new Float32Array(CY2_N * 3);
  for (let i = 0; i < CY2_N * 3; i++) A[i] = i % 3 === 2 ? Math.random() : Math.random() * 2 - 1;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, A, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
  const U = {}; for (const k of ["R", "T", "c0", "c1", "c2", "c3", ...CY2_U]) U[k] = gl.getUniformLocation(pr, k);
  return { c, gl, U, t: 0 };
}
const CY2 = { S: undefined, P: null, from: null, to: null, k: 1, rot: 0 };
function drawCymatics2(dt, time) {
  const idx = ((vis.chordPc ?? 0) + PULSARS.indexOf(psr) * 5) % 12;
  if (CY2.to === null) { CY2.from = CY2.to = idx; }
  else if (idx !== CY2.to) { CY2.from = CY2.to; CY2.to = idx; CY2.k = 0; }
  CY2.k = Math.min(1, CY2.k + dt / 2.5);
  const e = CY2.k * CY2.k * (3 - 2 * CY2.k);
  CY2.rot += dt * map(cur.wind, 300, 800, 0.015, 0.06);
  const A = CY2_MODES[CY2.from], B = CY2_MODES[CY2.to];
  const set = (gl, U) => {
    gl.uniform4f(U.mA, A[0], A[1], A[2], A[3]); gl.uniform1f(U.lA, A[4]);
    gl.uniform4f(U.mB, B[0], B[1], B[2], B[3]); gl.uniform1f(U.lB, B[4]);
    gl.uniform1f(U.mixK, e);
    gl.uniform1f(U.wid, 0.075);
    gl.uniform1f(U.dens, map(cur.dens, 1, 15, 0.55, 1));
    gl.uniform1f(U.jit, map(cur.wind, 300, 800, 0.002, 0.008) + vis.pulseT * 0.006 + vis.flareT * 0.02);
    gl.uniform1f(U.tilt, 0.42 + 0.08 * Math.sin(time * 0.11));
    gl.uniform1f(U.rot, CY2.rot);
    gl.uniform1f(U.beat, Math.min(1, vis.pulseT * 0.8 + vis.beatT));
    gl.uniform1f(U.dark, southward());
    gl.uniform1f(U.flare, Math.min(1, vis.flareT * (vis.flareLevel >= 4 ? 1 : 0.6)));
  };
  // 1. Poświata (jak Marmur, do 960 px).
  runShader(CY2.S, dt, 1, set);
  // 2. Ziarna w pełnej rozdzielczości ekranu, w kolorach poświaty (ta sama paleta po przejściu).
  const P = CY2.P, gl = P.gl, w = Math.round(W * DPR), hh = Math.round(H * DPR);
  if (P.c.width !== w || P.c.height !== hh) { P.c.width = w; P.c.height = hh; gl.viewport(0, 0, w, hh); }
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  CY2.S.pal.forEach((col, i) => gl.uniform3fv(P.U["c" + i], col));
  gl.uniform2f(P.U.R, w, hh); gl.uniform1f(P.U.T, CY2.S.t); gl.uniform1f(P.U.px, 2 * DPR);
  set(gl, P.U);
  gl.drawArrays(gl.POINTS, 0, Math.round(CY2_N * map(cur.dens, 1, 15, 0.45, 1)));
  ctx.globalCompositeOperation = "lighter";
  ctx.drawImage(P.c, 0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";
}
