// ---------- Strona startowa (landing) ----------
// Projekt autora z Figmy (24.12.2026), szkic: docs/research/szkic-landing.html. Warstwa nad aplikacją, a nie osobna strona:
// przeglądarki (zwłaszcza Safari) pozwalają włączyć dźwięk tylko w tym samym kliknięciu, a po przejściu na inny adres
// trzeba by kliknąć Play drugi raz. Autor (24.12.2026): kliknięcie Play albo stacji przenosi na mapę i od razu gra.
// Pokazuje się przy pierwszym wejściu bez parametrów (js/ui.js) i po kliknięciu domku w przełączniku mapa | obraz.
(() => {
  const L = $("landing");
  let open = false, raf = 0;
  const NS = "http://www.w3.org/2000/svg", el = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };

  // Marmur (ten sam szum co js/visual/marble.js, bez danych): tło pierwszego ekranu i miniatury stacji.
  const FRAG = `precision highp float;
uniform vec2 R; uniform float T, beat; uniform vec3 c0, c1, c2, c3;
float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p), u = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), u.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; mat2 m = mat2(1.6, 1.2, -1.2, 1.6); for (int i = 0; i < 6; i++) { v += a * n(p); p = m * p; a *= .5; } return v; }
void main(){
  vec2 uv = (gl_FragCoord.xy - .5*R) / R.y, p = uv * 2.2 + 1.3;
  vec2 q = vec2(fbm(p + .07*T), fbm(p + vec2(5.2, 1.3) - .05*T));
  vec2 r = vec2(fbm(p + 3.8*q + vec2(1.7, 9.2) + .11*T), fbm(p + 3.8*q + vec2(8.3, 2.8) - .09*T));
  float f = fbm(p + 4.*r);
  vec3 col = mix(c0, c1, clamp(f*f*3.2, 0., 1.));
  col = mix(col, c2, clamp(length(q)*q.x*1.1, 0., 1.));
  col = mix(col, c3, clamp(r.x*r.x*r.x*1.6, 0., 1.));
  col *= .5 + .85*f + .2*beat;
  col = smoothstep(0., 1., col*1.08);
  gl_FragColor = vec4(col, 1.);
}`;
  function shader(cv) {
    const gl = cv.getContext("webgl", { preserveDrawingBuffer: true, antialias: false }); if (!gl) return null;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, "attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }")); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const U = {}; for (const k of ["R", "T", "beat", "c0", "c1", "c2", "c3"]) U[k] = gl.getUniformLocation(pr, k);
    return { draw(w, h, pal, T, beat) {
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; gl.viewport(0, 0, w, h); }
      pal.forEach((c, i) => gl.uniform3fv(U["c" + i], hexRGB(c)));
      gl.uniform2f(U.R, w, h); gl.uniform1f(U.T, T); gl.uniform1f(U.beat, beat); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    } };
  }

  // Wejście do aplikacji: zamknij landing, wybierz stację i graj w tym samym kliknięciu.
  function go(p, auto) {
    close();
    if (auto) setPlayMode("auto"); else if (p) selectPulsar(p, true);
    if (!playing) $("play").onclick();
  }
  $("lpPlay").onclick = () => go(null, true);
  $("lpMap").onclick = $("lpOpen").onclick = () => close();
  L.querySelector(".lp-logo").onclick = (e) => { e.preventDefault(); L.scrollTo({ top: 0, behavior: "smooth" }); };
  for (const a of L.querySelectorAll('.lp-nav a')) a.onclick = (e) => { e.preventDefault(); $(a.getAttribute("href").slice(1)).scrollIntoView({ behavior: "smooth" }); };

  // Stacje: z PULSARS, kolory z MARBLE_PAL, ułożone wg barwy koloru przewodniego (autor: „poukładaj miniatury kolorami”),
  // od pomarańczu przez czerwień, fiolet, błękit i zieleń do złota; szare na końcu. Miniatury statyczne (autor).
  const hue = (hx) => { const [r, g, b] = hexRGB(hx), mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    if (d / (mx || 1) < .25) return 1000;
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360;
    return (360 - h + 30) % 360; };
  const pal = (p) => MARBLE_PAL[p.genre] || MARBLE_PAL.ambient;
  const rot = (P) => P >= 0.5 ? fmt(P, 2) + " s" : P >= 0.01 ? fmt(P * 1000, 1) + " ms" : fmt(P * 1000, 2) + " ms";
  const tempo = (P) => P >= 0.2 ? Math.round(60 / P) + " BPM" : fmt(1 / P, P >= 0.01 ? 1 : 0) + " flashes/s";
  const row = $("lpRow"), list = PULSARS.filter((p) => !GENRES[p.genre].silent).sort((a, b) => hue(pal(a)[2]) - hue(pal(b)[2]));
  $("lpCount").textContent = `${list.length} stations on the sky`;
  let built = false;
  function buildCards() { // przy pierwszym otwarciu, nie przy każdym wejściu do aplikacji
    if (built) return; built = true;
    const cv = document.createElement("canvas"), off = shader(cv);
    list.forEach((p, i) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "lp-card"; b.dataset.i = i;
      b.dataset.t = 7 + i * 9.3;
      if (off) { off.draw(240, 480, pal(p), +b.dataset.t, 0); b.style.setProperty("--img", `url(${cv.toDataURL("image/jpeg", 0.85)})`); }
      else b.style.setProperty("--img", `linear-gradient(${pal(p)[2]}, ${pal(p)[0]})`);
      b.innerHTML = `<b>${psrTitle(p)}</b><div class="lp-info"><div>${GENRES[p.genre].label}</div><div>${tempo(p.P)}</div><div>Rotation: ${rot(p.P)}</div></div><span class="lp-hov"><i><img src="img/play-ciemny.svg" alt=""></i></span>`;
      b.onclick = () => go(p, false);
      row.appendChild(b);
    });
    hoverLive();
  }
  // Po najechaniu: jedno płótno WebGL wędruje do karty pod kursorem i rusza od tej samej klatki co miniatura;
  // wolne pulsary rozjaśniają się w rytmie błysków, szybkie płyną bez błysku.
  function hoverLive() {
    if (!matchMedia("(hover: hover)").matches) return;
    const cv = document.createElement("canvas"); cv.className = "lp-live-cv";
    const live = shader(cv); if (!live) return;
    let card = null, t0 = 0, running = false;
    row.addEventListener("mouseover", (e) => {
      const c = e.target.closest(".lp-card"); if (!c || c === card) return;
      card = c; t0 = performance.now(); c.prepend(cv);
      if (!running) { running = true; requestAnimationFrame(loop); }
    });
    row.addEventListener("mouseleave", () => { card = null; });
    function loop(now) {
      if (!card || !open) { running = false; return; }
      const t = Math.max(0, now - t0) / 1000, p = list[+card.dataset.i];
      live.draw(240, 480, pal(p), +card.dataset.t + t * 0.6, p.P >= 0.2 ? Math.exp(-((t % p.P) / p.P) * 6) : 0);
      requestAnimationFrame(loop);
    }
  }
  // Strzałka: o tyle kart, ile widać, zawsze w prawo i bez końca (karty, które wyjechały z lewej, idą na koniec).
  let moving = false;
  $("lpNext").onclick = () => {
    const cards = [...row.children]; if (moving || cards.length < 2) return;
    const step = cards[1].offsetLeft - cards[0].offsetLeft, n = Math.max(1, Math.round(row.clientWidth / step));
    moving = true; row.style.scrollSnapType = "none";
    while (row.scrollWidth - row.clientWidth - row.scrollLeft < n * step - 1) { row.append(row.firstElementChild); row.scrollLeft -= step; }
    const from = row.scrollLeft, dist = n * step, t0 = performance.now();
    (function slide(now) {
      const u = Math.min(1, (now - t0) / 600), e = 1 - Math.pow(1 - u, 3);
      row.scrollLeft = from + dist * e;
      if (u < 1) return requestAnimationFrame(slide);
      const out = Math.min(n, Math.floor((from + dist) / step + 0.01));
      for (let i = 0; i < out; i++) row.append(row.firstElementChild);
      row.scrollLeft = from + dist - out * step;
      row.style.scrollSnapType = ""; moving = false;
    })(t0);
  };

  // „Above you now”: tylko gdy przeglądarka ma już zgodę na lokalizację (bez pytania na landingu); ten sam rachunek co Auto.
  async function aboveYou() {
    try {
      if (!navigator.permissions || !navigator.geolocation) return;
      if ((await navigator.permissions.query({ name: "geolocation" })).state !== "granted") return;
      navigator.geolocation.getCurrentPosition((pos) => {
        const best = highestPulsarAboveHorizon({ lat: pos.coords.latitude, lon: pos.coords.longitude });
        if (!best) return;
        const p = best.pulsar;
        $("lpNowPsr").textContent = `${psrTitle(p)} · ${GENRES[p.genre].label} · ${tempo(p.P)}`; $("lpNow").hidden = false;
      }, () => {}, { maximumAge: 600000, timeout: 8000 });
    } catch (e) {}
  }

  // Dane na żywo: te same, które pobiera aplikacja (cur), odświeżane co 10 s, dopóki landing jest otwarty.
  function showData() {
    if (!open) return;
    if (Number.isFinite(cur.wind)) {
      $("lpSpd").textContent = Math.round(cur.wind) + " km/s"; $("lpDen").textContent = fmt(cur.dens, 1) + " p/cm³";
      $("lpBz").textContent = (cur.bz > 0 ? "+" : "") + fmt(cur.bz, 1) + " nT"; $("lpKp").textContent = fmt(cur.kp, 1);
      $("lpAt").textContent = typeof lastLive !== "undefined" && lastLive ? lastLive.time.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" }) : "–";
    }
  }

  // Ikony w „How it plays”: białe, cienkie, techniczne (autor).
  const beam = $("lpBeam"), echo = $("lpEcho"), P = 0.7145, LIFE = 4 * P, rings = [];
  for (let i = 0; i < 4; i++) { const c = el("circle", { cx: 20, cy: 20, fill: "none", stroke: "#fff" }); echo.append(c); rings.push(c); }
  const sun = $("lpSun"), N = 8, dots = [];
  for (let i = 0; i < N; i++) { const c = el("circle", { cx: 20 + i * 20, cy: 20, r: 4.5, fill: "none", stroke: "#fff", "stroke-opacity": 0.8 }); sun.append(c); dots.push(c); }
  const wind = $("lpWind"), sat = $("lpSat"), parts = [];
  for (let i = 0; i < 4; i++) { const c = el("circle", { cy: 20, r: 1, fill: "#fff" }); wind.append(c); parts.push(c); }
  const bgCv = $("lpBg"), bg = shader(bgCv);
  function frameL(now) {
    if (!open) return;
    const t = now / 1000;
    // Tło: marmur w kolorach B0329, rozjaśnia się w rytmie jego błysków; tylko gdy pierwszy ekran jest widoczny.
    if (bg && L.scrollTop < innerHeight) { const k = Math.min(1, 960 / innerWidth); bg.draw(Math.round(innerWidth * k), Math.round(innerHeight * k), MARBLE_PAL.ambient2 || MARBLE_PAL.ambient, 20 + t * 0.6, Math.exp(-((t % P) / P) * 6)); }
    // 1. Pulsar: oś obraca się w środku raz na okres, co obrót odchodzi pierścień jak echo.
    beam.setAttribute("transform", `rotate(${((t % P) / P) * 360} 20 20)`);
    rings.forEach((c, i) => { const u = ((t + i * P) % LIFE) / LIFE; c.setAttribute("r", 6 + u * 24); c.setAttribute("stroke-opacity", 0.6 * (1 - u)); });
    // 2. Słońce: nuty z wiatru, wysokość wolno faluje, zapala się jedna po drugiej.
    const step = Math.floor(t / 0.36) % N;
    dots.forEach((c, i) => { c.setAttribute("cy", 22 + 10 * Math.sin(i * 0.9 + t * 0.15) * Math.cos(i * 0.37 - t * 0.05)); c.setAttribute("fill", i === step ? "#fff" : "none"); });
    // 3. Na żywo: kropki wiatru od Słońca do Ziemi, sonda rozjaśnia się, gdy któraś ją mija.
    let near = 0;
    parts.forEach((c, i) => {
      const u = (t / 4 + i / parts.length) % 1, x = 44 + u * (148 - 44);
      c.setAttribute("cx", x); c.setAttribute("opacity", Math.min(1, u * 6, (1 - u) * 6) * 0.7);
      near = Math.max(near, 1 - Math.abs(x - 127.67) / 8);
    });
    sat.setAttribute("opacity", 0.5 + 0.5 * Math.max(0, near));
    raf = requestAnimationFrame(frameL);
  }

  let dataTimer = 0;
  function show() {
    if (open) return;
    open = true; L.hidden = false; L.scrollTop = 0; document.body.classList.add("lp-open");
    buildCards(); aboveYou(); showData(); dataTimer = setInterval(showData, 10000);
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frameL);
  }
  function close() {
    if (!open) return;
    open = false; L.hidden = true; document.body.classList.remove("lp-open");
    clearInterval(dataTimer); cancelAnimationFrame(raf);
  }
  window.openLanding = show;
  window.closeLanding = close;
  document.addEventListener("keydown", (e) => { if (open && e.key === "Escape") { e.stopImmediatePropagation(); close(); } }, true);
  if (window.__lpFirst) show();
})();
