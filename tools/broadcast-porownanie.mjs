// Ta sama klatka Marmuru w kilku rozdzielczościach wzoru, do wyboru przez autora (18.12.2026). Liczy się w chmurze
// (workflow „Broadcast – porównanie”): node tools/broadcast-porownanie.mjs, pliki w out/.
import { chromium } from "playwright";
import { spawn } from "child_process";
import fs from "fs";
const WIDTHS = [240, 320, 480, 640, 960, 1280], PORT = 8123, PSR = process.env.PSR || "B0809";
const srv = spawn("python3", ["-m", "http.server", String(PORT)], { stdio: "ignore" });
await new Promise((ok) => setTimeout(ok, 1500));
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
page.on("pageerror", (e) => console.log("::error::" + e.message));
await page.goto(`http://127.0.0.1:${PORT}/broadcast.html?psr=${PSR}&style=ridges&smooth=low`);
await page.waitForTimeout(6000); // dane NOAA, krój napisów
const res = await page.evaluate((widths) => {
  if (!MARBLE) return null;
  const make = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
  const full = {}, T0 = 37;
  for (const w of widths) {
    MARBLE.t = T0;
    shaderFrame(MARBLE, w, Math.round(w * 9 / 16), 0, 0, (gl, U) => {
      gl.uniform1f(U.beat, 0.35); gl.uniform1f(U.warp, map(cur.dens, 1, 20, 1.5, 3.2)); gl.uniform1f(U.dark, 0); gl.uniform1f(U.flare, 0);
    });
    const c = make(1280, 720), g = c.getContext("2d");
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = "low";
    g.save(); g.translate(0, 720); g.scale(1, -1); g.drawImage(shaderPixels(MARBLE), 0, 0, 1280, 720); g.restore();
    ovNext = 0; drawBcOverlay(performance.now() / 1000);
    g.drawImage(document.getElementById("ov"), 0, 0, 1280, 720);
    full[w] = c;
  }
  // Zestawienie: to samo zbliżenie (jeden piksel filmu = dwa na obrazku) z każdej rozdzielczości.
  const cw = 640, ch = 480, cols = 3, rows = Math.ceil(widths.length / cols), s = make(cols * cw, rows * (ch + 40)), g = s.getContext("2d");
  g.fillStyle = "#0a0b12"; g.fillRect(0, 0, s.width, s.height); g.imageSmoothingEnabled = false;
  widths.forEach((w, i) => {
    const x = (i % cols) * cw, y = Math.floor(i / cols) * (ch + 40);
    g.drawImage(full[w], 480, 200, cw / 2, ch / 2, x, y + 40, cw - 6, ch);
    g.fillStyle = "#fff"; g.font = "22px JetBrains Mono, monospace"; g.textBaseline = "middle"; g.fillText(`${w} px${w === 960 ? " (jak w aplikacji)" : ""}`, x + 10, y + 20);
  });
  const out = { porownanie: s.toDataURL("image/jpeg", 0.93) };
  for (const w of widths) out["marmur-" + w] = full[w].toDataURL("image/jpeg", 0.93);
  return out;
}, WIDTHS);
if (!res) { console.log("::error::brak WebGL"); process.exit(1); }
fs.mkdirSync("out", { recursive: true });
for (const [k, v] of Object.entries(res)) fs.writeFileSync(`out/${k}.jpg`, Buffer.from(v.split(",")[1], "base64"));
await browser.close(); srv.kill(); process.exit(0);
