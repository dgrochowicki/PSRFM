# Intro filmów na YouTube (projekt autora z Figmy, „psr . intro . #1–#3”, 26.12.2026). 1920×1080, 30 kl./s, ok. 13 s:
#   niebo z prawdziwymi gwiazdami wokół pulsara (data/sky.js) i świecący punkt, który błyska z każdym tyknięciem;
#   #1 „This is a real pulsar / We turn its flashes into a beat_”  — słychać samo tykanie (Stopa);
#   #2 „Melody is written by the solar wind / All data are real_”  — dochodzi sama melodia z wiatru;
#   #3 „There is no sound in space / So we make it!_”               — punkt gaśnie, muzyka cichnie, zostaje samo stukanie;
#   na błysk wchodzi film (od pierwszego błysku), z pełną muzyką i obrazem.
# Teksty wpisują się znak po znaku jak wiadomość z maszyny (ok. 40 znaków/s) z cichym stukaniem pod tykaniem (autor: „pośrednie,
# ale pod tykaniem”), potem chwila na przeczytanie i znikają (autor: „znikanie”). Krój jak w Figmie: JetBrains Mono Medium 22 px,
# biały, cień 0 3 10 rgba(0,0,0,.3), x = 40; #1 i #2 linie na 699 i 728, #3 linię niżej (729, 758).
# Wejście: <film.mp4> <katalog tick> <katalog mel> <katalog full> <ra h> <dec °> <font Medium.ttf> <wyjście.mp4>
#   tick, mel, full: tools/render.mjs --audio-only --lufs off --data dane.json (te same dane co film), --solo Stopa / --solo Melodia / bez;
#   full służy do wyrównania głośności z filmem (film jest znormalizowany do −14 LUFS, rendery surowe) i daje chwilę pierwszego
#   błysku filmu: siatka kroków i błysków zależy tylko od pulsara, nie od losowania, więc jest ta sama co w filmie.
import glob, json, math, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FILM, TICK, MEL, FULL, RA, DEC, FONT, OUT = sys.argv[1:9]
RA, DEC = float(RA), float(DEC)
W, H, FPS, SR = 1920, 1080, 30, 48000
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

TEXTS = [
    (["This is a real pulsar", "We turn its flashes into a beat"], 699),
    (["Melody is written by the solar wind", "All data are real"], 699),
    (["There is no sound in space", "So we make it!"], 729),
]
CPS, HOLD, FADE, GAP = 40.0, 2.4, 0.3, 0.35  # znaki na sekundę, czas na przeczytanie, znikanie, przerwa między planszami
LH = 29  # wysokość linii przy 22 px (jak napisy filmu)


def run(*a, **k):
    return subprocess.run(a, check=True, **k)


def wav_of(d):
    f = [p for p in glob.glob(os.path.join(d, "*.wav"))]
    assert len(f) == 1, f"{d}: {f}"
    return f[0]


def pulses(path):
    return sorted(e[0] for e in json.load(open(path)) if e[1] == "pulse")


def read_wav(path):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, "<f4").reshape(-1, 2).copy()


def lufs(path, ss, dur):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-ss", str(ss), "-t", str(dur), "-i", path, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", r)
    v = float(m[-1]) if m else -70.0
    assert v > -60, f"cisza w {path} od {ss} s"
    return v


# ---------- Plan w czasie ----------
plan, t = [], 0.9  # (start, koniec pisania, koniec planszy)
for lines, y in TEXTS:
    n = sum(len(l) for l in lines) + len(lines) - 1
    typed = t + n / CPS
    hold = HOLD if len(plan) < 2 else 1.1  # po #3 od razu film
    plan.append((t, typed, typed + hold))
    t = typed + hold + FADE + GAP
L = plan[2][2]  # tu, na błysku, wchodzi film
T2, T3 = plan[1][0], plan[2][0]
print(f"intro {L:.2f} s, plansze od {[round(p[0], 2) for p in plan]}")

# ---------- Dźwięk ----------
tp, fp = pulses(os.path.join(TICK, "zdarzenia.json")), pulses(os.path.join(FULL, "zdarzenia.json"))
P = float(np.median(np.diff(tp)))
sK = next(x for x in tp if x >= L + 0.05)
off = sK - L  # czas renderu = czas intro + off; następny błysk po intro to pierwszy błysk filmu
f0 = fp[0]
fullw = wav_of(FULL)
gain = 10 ** ((lufs(FILM, f0, 20) - lufs(fullw, f0, 20)) / 20)
n = int(round(L * SR))
tick, mel = read_wav(wav_of(TICK)), read_wav(wav_of(MEL))
def seg(a):
    o = int(off * SR)
    out = np.zeros((n, 2), np.float32)
    part = a[o:o + n]
    out[: len(part)] = part
    return out


tick, mel = seg(tick) * gain, seg(mel) * gain
tt = np.arange(n) / SR
env_in = np.clip(tt / 0.5, 0, 1)
env_mel = np.clip((tt - T2) / 0.4, 0, 1)
env_out = np.clip(1 - (tt - T3) / 1.4, 0, 1)  # „There is no sound in space”: muzyka cichnie, zostaje samo stukanie
music = (tick * env_in[:, None] + mel * env_mel[:, None]) * env_out[:, None]

# Stukanie przy każdym znaku: krótki szum (6 ms) z ostrym narastaniem, każdy trochę inny; przy nowej linii niżej i dłużej.
rng = np.random.default_rng(7)
clicks = np.zeros(n)
for (lines, _), (a, b, _) in zip(TEXTS, plan):
    i = 0
    for li, line in enumerate(lines):
        for ch in line + ("\n" if li < len(lines) - 1 else ""):
            at = a + i / CPS
            i += 1
            if ch == " ":
                continue
            ln = int(SR * (0.012 if ch == "\n" else 0.006))
            z = rng.standard_normal(ln)
            z = np.diff(z, prepend=0) if ch != "\n" else np.convolve(z, np.ones(6) / 6, "same")  # jaśniej albo ciemniej
            e = np.exp(-np.arange(ln) / (ln / 4)) * rng.uniform(0.7, 1.0)
            k = int(at * SR)
            clicks[k:k + ln] += (z * e)[: max(0, n - k)]
ref = np.sqrt(np.mean(tick[: int(T3 * SR)] ** 2)) or 0.05
act = clicks[np.abs(clicks) > 1e-6]
clicks *= 0.32 * ref / (np.sqrt(np.mean(act ** 2)) if len(act) else 1)  # ok. −10 dB pod tykaniem
intro_audio = music + np.stack([clicks, clicks], 1) * np.array([0.95, 1.0])
tmp = os.path.join(os.path.dirname(os.path.abspath(OUT)), "intro-tmp")
os.makedirs(tmp, exist_ok=True)
aw = os.path.join(tmp, "intro.f32")
intro_audio.astype("<f4").tofile(aw)
print(f"P {P:.4f} s, przesunięcie {off:.2f} s, pierwszy błysk filmu {f0:.3f} s, wyrównanie {20 * math.log10(gain):+.1f} dB")

# ---------- Niebo ----------
t = open(os.path.join(ROOT, "data", "sky.js")).read()
s = t[t.index("SKYDATA=") + 8:]
sky = json.loads(s[: s.rindex("}") + 1])["stars"]
ra0, de0 = math.radians(RA * 15), math.radians(DEC)
FOVW = math.radians(64)
fpx = (W / 2) / math.tan(FOVW / 2)
S2 = 2  # niebo liczone dwa razy większe, żeby powolne przybliżanie było gładkie
base = Image.new("RGB", (W * S2, H * S2), (8, 8, 13))
dr = ImageDraw.Draw(base)
for _ in range(2600):  # słabe tło jak w projekcie (pył drobnych gwiazd)
    x, y, a = rng.uniform(0, W * S2), rng.uniform(0, H * S2), rng.uniform(0.08, 0.32)
    r = rng.uniform(0.6, 1.3) * S2 / 2
    c = int(255 * a)
    dr.ellipse([x - r, y - r, x + r, y + r], fill=(c, c, int(c * 1.05)))
glow = Image.new("RGB", base.size, (0, 0, 0))
dg = ImageDraw.Draw(glow)
for ra, de, mag, bv in sky:
    ra, de = math.radians(ra * 15), math.radians(de)
    cosc = math.sin(de0) * math.sin(de) + math.cos(de0) * math.cos(de) * math.cos(ra - ra0)
    if cosc < 0.3:
        continue
    x = math.cos(de) * math.sin(ra - ra0) / cosc
    y = (math.cos(de0) * math.sin(de) - math.sin(de0) * math.cos(de) * math.cos(ra - ra0)) / cosc
    px, py = (W / 2 - x * fpx) * S2, (H / 2 - y * fpx) * S2  # RA rośnie w lewo, jak na niebie
    if not (-20 < px < W * S2 + 20 and -20 < py < H * S2 + 20):
        continue
    a = max(0.18, min(1.0, 1.15 - mag * 0.15))
    r = max(0.7, 2.6 - mag * 0.38) * S2 / 2
    col = (255, 244, 230) if bv > 0.6 else (230, 238, 255) if bv < 0.1 else (248, 248, 252)
    c = tuple(int(v * a) for v in col)
    dr.ellipse([px - r, py - r, px + r, py + r], fill=c)
    if mag < 2.5:
        R = r * 4
        dg.ellipse([px - R, py - R, px + R, py + R], fill=tuple(int(v * 0.25) for v in c))
base = Image.fromarray(np.minimum(255, np.asarray(base, np.uint16) + np.asarray(glow.filter(ImageFilter.GaussianBlur(6 * S2)), np.uint16)).astype(np.uint8))

# Punkt pulsara: rdzeń 13 px i poświata, błysk przy każdym tyknięciu.
def dot_layer(q):
    D = 160
    im = Image.new("L", (D, D), 0)
    d = ImageDraw.Draw(im)
    d.ellipse([D / 2 - 30, D / 2 - 30, D / 2 + 30, D / 2 + 30], fill=int(min(255, 70 * q)))
    im = im.filter(ImageFilter.GaussianBlur(14))
    d = ImageDraw.Draw(im)
    d.ellipse([D / 2 - 6.5, D / 2 - 6.5, D / 2 + 6.5, D / 2 + 6.5], fill=255)
    return im.filter(ImageFilter.GaussianBlur(0.8))

dot_cache = {}
font = ImageFont.truetype(FONT, 22)
adv = font.getlength("M") * 0.98  # tracking −2%
tick_t = [x - off for x in tp if 0 <= x - off < L]


def draw_text(img, lines, y0, shown, cursor_on, alpha):
    if alpha <= 0:
        return img
    layer = Image.new("RGBA", img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    left, pos = shown, []
    for li, line in enumerate(lines):
        k = max(0, min(len(line), left))
        pos.append((li, line[:k]))
        left -= len(line) + 1
        if left < 0:
            break
    last = (len(pos) - 1, pos[-1][1]) if pos else (0, "")
    for li, txt in pos:
        txt = txt + ("_" if cursor_on and li == last[0] else "")
        for j, ch in enumerate(txt):
            d.text((40 + j * adv, y0 + li * LH), ch, font=font, fill=(255, 255, 255, int(255 * alpha)), anchor="lm")
    m = Image.new("L", img.size, 0)
    m.paste(layer.split()[3], (0, 3))  # cień 3 px niżej, 30% czerni, rozmyty
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
    sh.putalpha(m.point(lambda v: int(v * 0.3)).filter(ImageFilter.GaussianBlur(5)))
    img = Image.alpha_composite(img, sh)
    return Image.alpha_composite(img, layer)


iv = os.path.join(tmp, "intro.mp4")
enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                        "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", aw, "-c:v", "libx264", "-preset", "medium", "-crf", "18",
                        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-shortest", iv], stdin=subprocess.PIPE)
NF = int(round(L * FPS))
for f in range(NF):
    t = f / FPS
    z = 1.0 + 0.035 * t / L  # bardzo powolne przybliżanie
    cw, ch = W * S2 / z, H * S2 / z
    fr = base.crop((int((W * S2 - cw) / 2), int((H * S2 - ch) / 2), int((W * S2 + cw) / 2), int((H * S2 + ch) / 2))).resize((W, H), Image.BILINEAR)
    vis = min(1, t / 0.8) * max(0, min(1, 1 - (t - T3) / 0.8))  # punkt gaśnie przy #3
    if vis > 0:
        last = max([x for x in tick_t if x <= t], default=-9)
        q = round(1 + 1.6 * math.exp(-(t - last) / 0.12), 2)
        dl = dot_cache.setdefault(q, dot_layer(q))
        a = dl.point(lambda v: int(v * vis))
        fr.paste((255, 255, 255), (W // 2 - 80, H // 2 - 80, W // 2 + 80, H // 2 + 80), a)
    fr = fr.convert("RGBA")
    for (lines, y0), (a0, b0, e0) in zip(TEXTS, plan):
        if t < a0 or t > e0 + FADE:
            continue
        shown = int((t - a0) * CPS) if t < b0 else 10 ** 6
        cur = t < b0 or ((t - b0) % 1.06) < 0.6  # kursor stoi przy pisaniu, potem miga
        al = 1 if t <= e0 else 1 - (t - e0) / FADE
        fr = draw_text(fr, lines, y0, shown, cur, al)
    fade = min(1, t / 0.8)
    arr = np.asarray(fr.convert("RGB"))
    if fade < 1:
        arr = (arr * fade).astype(np.uint8)
    enc.stdin.write(arr.tobytes())
enc.stdin.close()
assert enc.wait() == 0

# ---------- Intro + film od pierwszego błysku ----------
run("ffmpeg", "-v", "error", "-y", "-i", iv, "-ss", f"{f0:.4f}", "-i", FILM, "-filter_complex",
    "[0:v]fps=30,format=yuv420p,setsar=1[v0];[1:v]fps=30,format=yuv420p,setsar=1[v1];"
    "[0:a]aresample=48000,aformat=channel_layouts=stereo[a0];[1:a]aresample=48000,aformat=channel_layouts=stereo[a1];"
    "[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]",
    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "fast", "-crf", os.environ.get("CRF", "27"),
    "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", OUT)
print(f"gotowe: {OUT}")
