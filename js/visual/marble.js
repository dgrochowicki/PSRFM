// ---------- Styl: Marmur (ze szkicu dashboardu, autor 26.11.2026: główna wizualizacja) ----------
// Marmurkowanie farbą z zawijanej szumem przestrzeni (domain warping), WebGL. Każdy pulsar ma swoją paletę (przejście 2 s
// przy zmianie stacji); wiatr to prędkość płynięcia, gęstość drobność wzoru, Bz na południe ściemnia i różowi, błysk
// i bit pulsara rozjaśniają żyłki, rozbłysk rozświetla całość. Liczone w mniejszej rozdzielczości i rozciągane: wzór jest miękki.
const MARBLE_PAL = {
  ambient: ["#04121a", "#0c4656", "#3fa0a8", "#f2a46a"], ambient2: ["#04121a", "#0c4656", "#3fa0a8", "#f2a46a"], amtech: ["#02100c", "#0b4a3a", "#3fb08a", "#e8f0b0"], void: ["#030306", "#14142a", "#4a4470", "#c8b8e8"], tape: ["#0a0708", "#3e2a2e", "#b27a6a", "#f0d8b0"], hiphop: ["#120402", "#8a2606", "#f0661c", "#ffe2bc"],
  techno: ["#020101", "#24030a", "#d8140f", "#ff5a3a"], triphop: ["#0c0212", "#4a0c58", "#c8287e", "#ffa0d4"],
  downtempo: ["#020e0a", "#0d4a38", "#5cb08a", "#f6d27a"], drone: ["#030508", "#101c28", "#3c5a70", "#b8d0e0"],
  choral: ["#0e0904", "#4a3410", "#c49a3c", "#fff0c8"], deep: ["#03020a", "#141050", "#3a3ad0", "#a8a0ff"], deepwarm: ["#03020a", "#141050", "#3a3ad0", "#a8a0ff"], minimal: ["#020101", "#24030a", "#d8140f", "#ff5a3a"],
  vela: ["#010607", "#063a3a", "#18c0b0", "#e8fff8"], crab: ["#050608", "#1e3a1a", "#9cc040", "#ffb060"],
  glass: ["#020812", "#0b3060", "#4aa8e8", "#e6f6ff"], orbit: ["#060805", "#283010", "#a0a838", "#fff6b0"],
  breakcore: ["#040306", "#1e1230", "#d8d0e8", "#ff2a5c"], folk: ["#08060c", "#3a2450", "#b878c8", "#ffd2a0"],
  space: ["#020308", "#0e1838", "#4a6aa8", "#f2c46a"], hypno: ["#050305", "#2c0b1e", "#b02a52", "#ffe8d8"], indus: ["#030303", "#1c1a18", "#8a8478", "#f0e6d0"],
  terzan: ["#04020c", "#2a0a48", "#9a2ad8", "#ff9ae0"], dub: ["#020a04", "#0c3a14", "#3aa048", "#e8f0a0"], spacedub: ["#03060a", "#0e2c3a", "#2a9a8a", "#f0e0a0"], windchords: ["#0a0504", "#3a1810", "#b8583a", "#f6d6a4"],
  deepspace: ["#030208", "#1a0e3a", "#6a3aa8", "#ffc890"], // B1946+35: głęboki fiolet jak mgławica, ciepłe światło (11.12.2026)
  pulsechords: ["#02050a", "#0a2a3a", "#2a7a98", "#ffd8a0"], // B1541+09: głęboki morski błękit, ciepłe światło (11.12.2026)
};
// Nowe wersje gatunków (choral2, drone2, glass2…) grają w kolorach starych (7.12.2026: Chorale i Drone dostały kolory Ambientu).
for (const g of Object.keys(GENRES)) { const base = g.replace(/\d+$/, ""); if (!MARBLE_PAL[g] && MARBLE_PAL[base]) MARBLE_PAL[g] = MARBLE_PAL[base]; }
const MARBLE_FRAG = `precision highp float;
uniform vec2 R; uniform float T, beat, warp, dark, flare; uniform vec3 c0, c1, c2, c3;
// Losowanie bez sin(): sin() z dużych liczb jest na części kart (i w Safari) niedokładne i rysuje pasy.
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), u.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++) { v += a * n(p); p = m * p; a *= .5; } return v; }
void main(){
  vec2 uv = (gl_FragCoord.xy - .5*R) / R.y;
  vec2 p = uv * warp + 1.3;
  vec2 q = vec2(fbm(p + .07*T), fbm(p + vec2(5.2, 1.3) - .05*T));
  vec2 r = vec2(fbm(p + 3.8*q + vec2(1.7, 9.2) + .11*T), fbm(p + 3.8*q + vec2(8.3, 2.8) - .09*T));
  float f = fbm(p + 4.*r);
  vec3 col = mix(c0, c1, clamp(f*f*3.2, 0., 1.));
  col = mix(col, c2, clamp(length(q)*q.x*1.1, 0., 1.));
  col = mix(col, c3, clamp(r.x*r.x*r.x*1.6, 0., 1.));
  // Bez pow(): pow() z liczby ujemnej, a na karcie graficznej czasem także z zera, daje NaN, czyli czarne piksele (4.12.2026).
  float v1 = clamp(1. - abs(sin(f*30. + r.y*8.)), 0., 1.), v2 = v1*v1, v8 = v2*v2*v2*v2, vein = v8*v8*v8*v8*v8; // v1^40
  col += c3 * vein * (.28 + .5*beat) * smoothstep(.35, .75, f);
  // Bez ziarna (autor, 26.11.2026): losowanie z sin() dawało na GPU paski przesuwające się co klatkę.
  col *= .5 + .85*f + .2*beat + .6*flare;
  col = smoothstep(0., 1., col*1.08);
  col = mix(col, vec3(dot(col, vec3(.3,.5,.2))) * vec3(1.05,.55,.8), dark*.35);
  col *= 1. - .45*dot(uv, uv);
  gl_FragColor = vec4(pow(max(col, vec3(1e-4)), vec3(.95)), 1.);
}`;
// Próba pod ?dev (23.12.2026, autor o szkicu landingu: „ciekawszy, bardziej liquid”): marmur płynny jak w szkicu.
// Wolniejsze, słabsze zawijanie (większe, gładkie zawirowania), miękkie pasma koloru, a żyłki to poziomice wzoru,
// których poziom przesuwa się z czasem, więc płyną przez obraz. Bez winiety. Te same dane: wiatr, gęstość (węższy zakres
// skali), Bz, bit i rozbłysk. ?dev&stary: obecny marmur do porównania.
const MARBLE_FRAG_LIQUID = `precision highp float;
uniform vec2 R; uniform float T, beat, warp, dark, flare; uniform vec3 c0, c1, c2, c3;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), u.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++) { v += a * n(p); p = m * p; a *= .5; } return v; }
void main(){
  vec2 uv = (gl_FragCoord.xy - .5*R) / R.y;
  vec2 p = uv * (1.6 + (warp - 1.5)*.5) + 1.3; // gęstość 1–20 p/cm³: skala 1,6–2,45 (w szkicu stałe 2,2)
  vec2 q = vec2(fbm(p + .05*T), fbm(p + vec2(5.2, 1.3) - .04*T));
  vec2 r = vec2(fbm(p + 3.5*q + vec2(1.7, 9.2) + .03*T), fbm(p + 3.5*q + vec2(8.3, 2.8)));
  float f = fbm(p + 3.*r);
  vec3 col = mix(c0, c1, smoothstep(.15, .6, f));
  col = mix(col, c2, smoothstep(.45, .85, length(q) * f));
  // Jasny kolor szeroko, przecięty cienkimi ciemnymi poziomicami, które wędrują (jak w szkicu; tam smoothstep z odwróconymi
  // krawędziami, tu zapisany wprost, bo odwrócone krawędzie nie są określone w GLSL).
  float e = abs(fract(f*6. + .2*T) - .5) - .45;
  float vein = 1. - smoothstep(0., .02, e);
  col = mix(col, c3, vein * (.35 + .5*beat) * smoothstep(.3, .8, f));
  col *= .85 + .3*beat*smoothstep(.4, .9, f) + .6*flare;
  col = mix(col, vec3(dot(col, vec3(.3,.5,.2))) * vec3(1.05,.55,.8), dark*.35);
  gl_FragColor = vec4(clamp(col, 0., 1.), 1.);
}`;
const MARBLE_SRC = /[?&]dev\b/.test(location.search) && !/[?&]stary\b/.test(location.search) ? MARBLE_FRAG_LIQUID : MARBLE_FRAG;
// Wspólne dla stylów WebGL: jeden trójkąt na cały ekran, shader liczy każdy piksel. Każdy styl ma swój kontekst.
function makeShader(frag, names) {
  const c = document.createElement("canvas");
  const gl = c.getContext("webgl", { antialias: false, premultipliedAlpha: false });
  if (!gl) return null;
  const sh = (type, src) => { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); return x; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }"));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, frag)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = {}; for (const k of ["R", "T", "c0", "c1", "c2", "c3", ...names]) U[k] = gl.getUniformLocation(pr, k);
  return { c, gl, U, t: Math.random() * 50, pal: null };
}
const hexRGB = (s) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16) / 255);
// Rozmiar, paleta pulsara (przejście 2 s) i czas; potem styl ustawia swoje dane, rysuje i kładzie obraz na scenę.
function runShader(S, dt, speed, set) {
  // Około 960 px szerokości wystarcza: obraz jest miękki, a pełna rozdzielczość kosztuje kilka razy więcej.
  const k = Math.min(1, 960 / W);
  shaderFrame(S, Math.round(W * k), Math.round(H * k), dt, speed, set);
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.drawImage(S.c, 0, 0, W, H);
}
// Rysuje jedną klatkę shadera na jego własnym płótnie (scena albo okładka w odtwarzaczu).
function shaderFrame(S, w, h, dt, speed, set) {
  const { c, gl, U } = S;
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; gl.viewport(0, 0, w, h); }
  const want = (MARBLE_PAL[psr.genre] || MARBLE_PAL.ambient).map(hexRGB);
  if (!S.pal) S.pal = want.map((x) => x.slice());
  const a = 1 - Math.exp(-dt * 2);
  S.pal.forEach((col, i) => { for (let j = 0; j < 3; j++) col[j] += (want[i][j] - col[j]) * a; gl.uniform3fv(U["c" + i], col); });
  S.t += dt * speed;
  gl.uniform2f(U.R, w, h); gl.uniform1f(U.T, S.t);
  set(gl, U);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
const MARBLE = makeShader(MARBLE_SRC, ["beat", "warp", "dark", "flare"]);
function drawMarble(dt, time) {
  if (!MARBLE) return drawRidges(dt, time); // bez WebGL zostają Grzbiety
  runShader(MARBLE, dt, map(cur.wind, 300, 800, 0.35, 1.3), (gl, U) => {
    gl.uniform1f(U.beat, Math.min(1, vis.pulseT * 0.8 + vis.beatT));
    gl.uniform1f(U.warp, map(cur.dens, 1, 20, 1.5, 3.2));
    gl.uniform1f(U.dark, southward());
    gl.uniform1f(U.flare, Math.min(1, vis.flareT * (vis.flareLevel >= 4 ? 1 : 0.6)));
  });
}
