// ---------- Marmur transmisji: ostre żyłki tanio (18.12.2026) ----------
// Ten sam wzór co w js/visual/marble.js, ale w dwóch przebiegach. Autor: w małych rozdzielczościach „wszystko zblurowane”,
// a żyłki „jakby z pikseli”; serwer bez karty graficznej nie uciągnie całości w 1280 px. Kosztuje prawie tylko zawijany szum
// (30 szumów na piksel), a on jest miękki. Więc:
// 1. Pole: cztery liczby, z których powstaje wzór, w małej rozdzielczości (&shader=480) i na raty: w każdej klatce jeden
//    z RATY pasów. Ruch Marmuru jest wolny, więc między dwoma gotowymi polami obraz płynnie przechodzi.
// 2. Obraz: kolory, światło bitu i żyłki z tego pola (wygładzone, B-spline) w pełnej rozdzielczości co klatkę. Żyłka zna
//    rozmiar piksela (fwidth), więc jest ciągłą linią, a nie kropkami.
// Płótno leży wprost na stronie, bez przerysowywania na #c. Aplikacja tego pliku nie ładuje.
const SHARP = (() => {
  const RATY = 3;
  const c = document.createElement("canvas");
  const gl = c.getContext("webgl2", { antialias: false, alpha: false });
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) return null;
  const VERT = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
  const FIELD = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 R; uniform float T, warp;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), u.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6);
  for (int i = 0; i < 6; i++) { v += a * n(p); p = m * p; a *= .5; } return v; }
void main(){
  vec2 p = (gl_FragCoord.xy - .5*R) / R.y * warp + 1.3;
  vec2 q = vec2(fbm(p + .07*T), fbm(p + vec2(5.2, 1.3) - .05*T));
  vec2 r = vec2(fbm(p + 3.8*q + vec2(1.7, 9.2) + .11*T), fbm(p + 3.8*q + vec2(8.3, 2.8) - .09*T));
  o = vec4(fbm(p + 4.*r), r, length(q)*q.x);
}`;
  const PAINT = `#version 300 es
precision highp float; out vec4 o;
uniform sampler2D A, B; uniform vec2 R, F; uniform float mixAB, beat, dark, flare; uniform vec3 c0, c1, c2, c3;
// B-spline z czterech odczytów: bez kanciastych załamań zwykłego rozciągania.
vec4 soft(sampler2D s, vec2 uv){
  vec2 x = uv*F - .5, i = floor(x), f = x - i, g = 1. - f;
  vec2 w0 = g*g*g/6., w1 = 2./3. - .5*f*f*(2. - f), w3 = f*f*f/6., w2 = 1. - w0 - w1 - w3;
  vec2 a = w0 + w1, b = w2 + w3, p0 = (i - .5 + w1/a)/F, p1 = (i + 1.5 + w3/b)/F;
  return (texture(s, p0)*a.x + texture(s, vec2(p1.x, p0.y))*b.x)*a.y + (texture(s, vec2(p0.x, p1.y))*a.x + texture(s, p1)*b.x)*b.y;
}
void main(){
  vec2 st = gl_FragCoord.xy / R, uv = (gl_FragCoord.xy - .5*R) / R.y;
  vec4 d = mix(soft(A, st), soft(B, st), mixAB); float f = d.x;
  vec3 col = mix(c0, c1, clamp(f*f*3.2, 0., 1.));
  col = mix(col, c2, clamp(d.w*1.1, 0., 1.));
  col = mix(col, c3, clamp(d.y*d.y*d.y*1.6, 0., 1.));
  // Żyłka jak w aplikacji ((1-|sin|)^40), ale nigdy cieńsza niż piksel: im gęściej, tym szersza i bledsza, a nie kropkowana.
  float ph = f*30. + d.z*8., w = fwidth(ph), s = max(.025, w*.7);
  float vein = exp(-abs(sin(ph))/s) * sqrt(.025/s) * (1. - smoothstep(.6, 1.5, w));
  col += c3 * vein * (.28 + .5*beat) * smoothstep(.35, .75, f);
  col *= .5 + .85*f + .2*beat + .6*flare;
  col = smoothstep(0., 1., col*1.08);
  col = mix(col, vec3(dot(col, vec3(.3,.5,.2))) * vec3(1.05,.55,.8), dark*.35);
  col *= 1. - .45*dot(uv, uv);
  o = vec4(pow(max(col, vec3(1e-4)), vec3(.95)), 1.);
}`;
  const prog = (frag, names) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) { const x = gl.createShader(type); gl.shaderSource(x, src); gl.compileShader(x); gl.attachShader(p, x); }
    gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn("Marmur transmisji:", gl.getProgramInfoLog(p), ...gl.getAttachedShaders(p).map((x) => gl.getShaderInfoLog(x))); return null; }
    const U = {}; for (const k of names) U[k] = gl.getUniformLocation(p, k);
    return { p, U };
  };
  const P1 = prog(FIELD, ["R", "T", "warp"]), P2 = prog(PAINT, ["A", "B", "R", "F", "mixAB", "beat", "dark", "flare", "c0", "c1", "c2", "c3"]);
  if (!P1 || !P2) return null;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const S = { c, gl, t: Math.random() * 50, pal: null, lost: false };
  // Utracony kontekst daje pusty obraz przy pełnych klatkach: tools/broadcast.mjs widzi to i uruchamia wszystko od nowa.
  c.addEventListener("webglcontextlost", () => { S.lost = true; console.warn("Marmur transmisji: utracony kontekst WebGL"); });
  let fw = 0, fh = 0, pola = [], rata = 0, polT = 0, polWarp = 2;
  function size(w, h, poleW) {
    const nw = Math.min(poleW, w), nh = Math.round(nw * h / w);
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    if (nw === fw && nh === fh) return false;
    for (const f of pola) { gl.deleteTexture(f.tex); gl.deleteFramebuffer(f.fb); }
    fw = nw; fh = nh;
    pola = [0, 1, 2].map(() => {
      const tex = gl.createTexture(), fb = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, fw, fh);
      for (const [k, v] of [["MIN_FILTER", "LINEAR"], ["MAG_FILTER", "LINEAR"], ["WRAP_S", "CLAMP_TO_EDGE"], ["WRAP_T", "CLAMP_TO_EDGE"]]) gl.texParameteri(gl.TEXTURE_2D, gl["TEXTURE_" + k], gl[v]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      return { tex, fb };
    });
    return true;
  }
  // Pas i z ile pola f dla chwili T.
  function field(f, T, warp, i = 0, ile = 1) {
    const y0 = Math.floor(fh * i / ile), y1 = Math.floor(fh * (i + 1) / ile);
    gl.bindTexture(gl.TEXTURE_2D, null); // pole rysowane nie może być zarazem czytane
    gl.bindFramebuffer(gl.FRAMEBUFFER, f.fb); gl.viewport(0, 0, fw, fh);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, y0, fw, y1 - y0);
    gl.useProgram(P1.p); gl.uniform2f(P1.U.R, fw, fh); gl.uniform1f(P1.U.T, T); gl.uniform1f(P1.U.warp, warp);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
  }
  function paint(k, v) {
    const U = P2.U;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, c.width, c.height);
    gl.useProgram(P2.p);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, pola[1].tex); gl.uniform1i(U.B, 1);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, pola[0].tex); gl.uniform1i(U.A, 0);
    gl.uniform2f(U.R, c.width, c.height); gl.uniform2f(U.F, fw, fh); gl.uniform1f(U.mixAB, k);
    gl.uniform1f(U.beat, v.beat); gl.uniform1f(U.dark, v.dark); gl.uniform1f(U.flare, v.flare);
    S.pal.forEach((col, i) => gl.uniform3fv(U["c" + i], col));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  const palette = (dt) => { // jak w shaderFrame: przejście 2 s przy zmianie stacji
    const want = (MARBLE_PAL[psr.genre] || MARBLE_PAL.ambient).map(hexRGB), a = 1 - Math.exp(-dt * 2);
    if (!S.pal) S.pal = want;
    S.pal = S.pal.map((col, i) => col.map((x, j) => x + (want[i][j] - x) * a));
  };
  S.draw = (w, h, poleW, dt, speed, warp, v) => {
    const fresh = size(w, h, poleW); palette(dt);
    S.t += dt * speed;
    if (fresh) { field(pola[0], S.t, warp); field(pola[1], S.t, warp); rata = 0; }
    if (rata === 0) { polT = S.t; polWarp = warp; }
    field(pola[2], polT, polWarp, rata, RATY);
    paint(rata / RATY, v);
    if (++rata === RATY) { rata = 0; pola = [pola[1], pola[2], pola[0]]; }
  };
  // Jedna nieruchoma klatka dla chwili T (porównanie rozdzielczości).
  S.still = (w, h, poleW, T, warp, v) => { size(w, h, poleW); palette(0); field(pola[0], T, warp); field(pola[1], T, warp); rata = 0; paint(0, v); };
  return S;
})();
