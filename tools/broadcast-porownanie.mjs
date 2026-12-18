// Ta sama klatka Marmuru po staremu i w dwóch przebiegach (js/broadcast-marble.js), do wyboru przez autora (18.12.2026). Liczy się w chmurze
// (workflow „Broadcast – porównanie”): node tools/broadcast-porownanie.mjs, pliki w out/.
import { chromium } from "playwright";
import { spawn } from "child_process";
import fs from "fs";
const PORT = 8123, PSR = process.env.PSR || "B0809";
const srv = spawn("python3", ["-m", "http.server", String(PORT)], { stdio: "ignore" });
await new Promise((ok) => setTimeout(ok, 1500));
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("console", (m) => { if (m.type() !== "log") console.log("::warning::" + m.text().slice(0, 900)); });
page.on("pageerror", (e) => console.log("::error::" + e.message));
await page.goto(`http://127.0.0.1:${PORT}/broadcast.html?psr=${PSR}&style=ridges`);
await page.waitForTimeout(6000); // dane NOAA, krój napisów
const res = await page.evaluate(() => {
  if (!MARBLE) return null;
  if (!SHARP) return { err: "SHARP nie ruszył" };
  const make = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const T0 = 37, warp = map(cur.dens, 1, 20, 1.5, 3.2), full = {}, ms = {};
  // Czas liczenia klatki: readPixels czeka na koniec pracy (procesor zamiast karty graficznej).
  const px = new Uint8Array(4), time = (gl, n, f) => { const end = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); for (let i = 0; i < 4; i++) f(); end(); const a = performance.now(); for (let i = 0; i < n; i++) f(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return Math.round((performance.now() - a) / n); };
  const keep = (name, src) => {
    const c = make(1280, 720), g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, 1280, 720);
    ovNext = 0; drawBcOverlay(performance.now() / 1000); g.drawImage(document.getElementById("ov"), 0, 0, 1280, 720); full[name] = c;
  };
  for (const w of [960, 1280]) {
    const f = () => { MARBLE.t = T0; shaderFrame(MARBLE, w, Math.round(w * 9 / 16), 0, 0, (gl, U) => { gl.uniform1f(U.beat, 0.35); gl.uniform1f(U.warp, warp); gl.uniform1f(U.dark, 0); gl.uniform1f(U.flare, 0); }); };
    f(); ms["stary-" + w] = time(MARBLE.gl, 10, f); f(); keep("stary-" + w, MARBLE.c);
  }
  const v = { beat: 0.35, dark: 0, flare: 0 };
  for (const [w, mid] of [[320, 0.5], [480, 0.5], [480, 0.375], [640, 0.5]]) {
    SHARP.mid = mid; const name = `nowy-${w}-${1280 * mid}`;
    SHARP.still(1280, 720, w, T0, warp, v);
    ms[name] = time(SHARP.gl, 30, () => SHARP.draw(1280, 720, w, 0.033, 0.4, warp, v));
    SHARP.still(1280, 720, w, T0, warp, v); keep(name, SHARP.c);
  }
  // Zestawienie: to samo zbliżenie (jeden piksel filmu = dwa na obrazku).
  const names = Object.keys(full), cw = 640, ch = 480, cols = 3, s = make(cols * cw, Math.ceil(names.length / cols) * (ch + 40)), g = s.getContext("2d");
  g.fillStyle = "#0a0b12"; g.fillRect(0, 0, s.width, s.height); g.imageSmoothingEnabled = false;
  names.forEach((n, i) => {
    const x = (i % cols) * cw, y = Math.floor(i / cols) * (ch + 40);
    g.drawImage(full[n], 480, 200, cw / 2, ch / 2, x, y + 40, cw - 6, ch);
    g.fillStyle = "#fff"; g.font = "22px JetBrains Mono, monospace"; g.textBaseline = "middle"; g.fillText(`${n.replace("-", " ")} px · ${ms[n]} ms`, x + 10, y + 20);
  });
  const out = { porownanie: s.toDataURL("image/jpeg", 0.93) };
  for (const n of names) out["marmur-" + n] = full[n].toDataURL("image/jpeg", 0.93);
  return { out, ms, gl: [SHARP.gl.getError(), SHARP.lost] };
});
if (!res?.out) { console.log("::error::" + (res?.err || "brak WebGL")); process.exit(1); }
console.log("::notice title=ms na klatkę::" + JSON.stringify(res.ms) + " błąd GL, utracony: " + res.gl);
fs.mkdirSync("out", { recursive: true });
for (const [k, v] of Object.entries(res.out)) fs.writeFileSync(`out/${k}.jpg`, Buffer.from(v.split(",")[1], "base64"));
await browser.close(); srv.kill(); process.exit(0);
