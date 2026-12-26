# Intro filmów na YouTube (projekt autora z Figmy, „psr . intro . #1–#3”, 26.12.2026). 1920×1080, 30 kl./s, ok. 13 s:
#   mapa nieba jak w aplikacji wokół pulsara (data/sky.js: Droga Mleczna, gwiazdy, gwiazdozbiory, znaczniki innych stacji) i świecący
#   punkt, który błyska z każdym tyknięciem, a z nim lekko cały ekran (jak Marmur);
#   #1 „This is a real pulsar / We turn its flashes into a beat_”  — słychać samo tykanie (Stopa);
#   #2 „Melody is written by the solar wind / All data are real_”  — dochodzi sama melodia z wiatru;
#   na błysk wchodzi film (od pierwszego błysku), z pełną muzyką i obrazem, a na nim wpisuje się
#   #3 „There is no sound in space / So we make it!_” i znika (autor: „podnieść o 3 linie, jak wchodzi wizualizacja, dać je,
#   a potem zniknąć”; trzy linie nad napisami filmu z nazwą pulsara, więc na siebie nie wchodzą).
# Teksty wpisują się znak po znaku jak wiadomość z maszyny (ok. 40 znaków/s) z cichym stukaniem pod tykaniem (autor: „pośrednie,
# ale pod tykaniem”), potem chwila na przeczytanie i znikają (autor: „znikanie”). Krój jak w Figmie: JetBrains Mono Medium 22 px,
# biały, cień 0 3 10 rgba(0,0,0,.3), x = 40; wszystkie trzy w tym samym miejscu, linie na 642 i 671 (#3 z Figmy, 729 i 758,
# podniesione o 3 linie nad napisy filmu).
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

Y = 729 - 3 * 29  # wszystkie plansze w tym samym miejscu (autor: „całość, żeby zawsze napis był w tym samym miejscu”)
TEXTS = [
    (["This is a real pulsar", "We turn its flashes into a beat"], Y),
    (["Melody is written by the solar wind", "All data are real"], Y),
    (["There is no sound in space", "So we make it!"], Y),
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
def timing(lines, t):
    n = sum(len(l) for l in lines) + len(lines) - 1
    return (t, t + n / CPS, t + n / CPS + HOLD)  # start, koniec pisania, koniec planszy


plan, t = [], 0.9  # #1 i #2 w czasie intro
for lines, y in TEXTS[:2]:
    plan.append(timing(lines, t))
    t = plan[-1][2] + FADE + GAP
L = plan[1][2] + FADE + 0.25  # tu, na błysku, wchodzi film
plan3 = timing(TEXTS[2][0], 0.7)  # #3 w czasie filmu: chwilę po wejściu obrazu
T2 = plan[1][0]
print(f"intro {L:.2f} s, #1 od {plan[0][0]:.2f}, #2 od {T2:.2f}, #3 w filmie od {plan3[0]:.2f} do {plan3[2] + FADE:.2f}")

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
music = tick * env_in[:, None] + mel * env_mel[:, None]

# Stukanie przy każdym znaku: krótki szum (6 ms) z ostrym narastaniem, każdy trochę inny; przy nowej linii niżej i dłużej.
rng = np.random.default_rng(7)


def clicks_for(items, n):
    out = np.zeros(n)
    for lines, (a, b, _) in items:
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
                out[k:k + ln] += (z * e)[: max(0, n - k)]
    return out


clicks = clicks_for([(TEXTS[0][0], plan[0]), (TEXTS[1][0], plan[1])], n)
ref = np.sqrt(np.mean(tick ** 2)) or 0.05
act = clicks[np.abs(clicks) > 1e-6]
cscale = 0.32 * ref / (np.sqrt(np.mean(act ** 2)) if len(act) else 1)  # ok. −10 dB pod tykaniem
clicks *= cscale
intro_audio = music + np.stack([clicks, clicks], 1) * np.array([0.95, 1.0])
pk = float(np.max(np.abs(intro_audio))) or 1
if pk > 0.84:  # szczyt najwyżej −1,5 dBFS (próba 26.12.2026: +0,5 dBFS po wyrównaniu głośności)
    intro_audio *= 0.84 / pk
# Stukanie #3 na filmie: ta sama siła (na pełnej muzyce słychać je mniej, i dobrze).
n3 = int(round((plan3[2] + FADE + 0.5) * SR))
c3 = clicks_for([(TEXTS[2][0], plan3)], n3) * cscale
tmp = os.path.join(os.path.dirname(os.path.abspath(OUT)), "intro-tmp")
os.makedirs(tmp, exist_ok=True)
aw = os.path.join(tmp, "intro.f32")
intro_audio.astype("<f4").tofile(aw)
klik3 = os.path.join(tmp, "klik3.f32")
np.stack([c3 * 0.95, c3], 1).astype("<f4").tofile(klik3)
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
def proj(raH, decD):  # rzut gnomoniczny wokół pulsara → piksele obrazu 1920×1080 (None za krawędzią sfery)
    ra, de = math.radians(raH * 15), math.radians(decD)
    cosc = math.sin(de0) * math.sin(de) + math.cos(de0) * math.cos(de) * math.cos(ra - ra0)
    if cosc < 0.2:
        return None
    x = math.cos(de) * math.sin(ra - ra0) / cosc
    y = (math.cos(de0) * math.sin(de) - math.sin(de0) * math.cos(de) * math.cos(ra - ra0)) / cosc
    return W / 2 - x * fpx, H / 2 - y * fpx


# Mapa nieba jak w aplikacji (autor, 26.12.2026: „w tle dać mapę nieba, żeby jeszcze bardziej podkreślić, o co chodzi”):
# Droga Mleczna z tych samych 5 płatów (data/sky.js, każdy 20% bieli, rozmyte; js/skysphere.js) i ten sam kolor tła z shadera kuli,
# linie gwiazdozbiorów jak na kuli (rgba(215,220,235,.13)), poniżej znaczniki innych stacji.
TW, TH = 2048, 1024
mwtex = np.zeros((TH, TW), np.float32)
for polys in json.loads(s[: s.rindex("}") + 1])["mw"]:
    m = np.zeros((TH, TW), bool)
    for rings in polys:
        for ring in rings:
            pts, px = [], None
            for ra, de in ring:
                x = (24 - ra) / 24 * TW
                if px is not None:
                    while x - px > TW / 2: x -= TW
                    while px - x > TW / 2: x += TW
                pts.append((x, (90 - de) / 180 * TH)); px = x
            if abs(pts[-1][0] - pts[0][0]) > TW / 2:  # pierścień dookoła nieba domykamy przez biegun, jak w aplikacji
                pts += [(pts[-1][0], -4), (pts[0][0], -4)]
            im = Image.new("1", (TW, TH), 0)
            d = ImageDraw.Draw(im)
            for dx in (-TW, 0, TW):
                d.polygon([(x + dx, y) for x, y in pts], fill=1)
            m ^= np.asarray(im, bool)  # evenodd
    mwtex += 0.2 * (1 - mwtex) * m
mwtex = np.asarray(Image.fromarray((mwtex * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2)), np.float32) / 255
yy, xx = np.mgrid[0:H * S2, 0:W * S2].astype(np.float32)
gx, gy = (W / 2 - xx / S2) / fpx, (H / 2 - yy / S2) / fpx
rho = np.maximum(np.hypot(gx, gy), 1e-9); cc = np.arctan(rho)
dec_ = np.arcsin(np.cos(cc) * math.sin(de0) + gy * np.sin(cc) * math.cos(de0) / rho)
ra_ = ra0 + np.arctan2(gx * np.sin(cc), rho * math.cos(de0) * np.cos(cc) - gy * math.sin(de0) * np.sin(cc))
u = (((24 - np.degrees(ra_) / 15) % 24) / 24 * TW).astype(np.int32) % TW
v = np.clip(((90 - np.degrees(dec_)) / 180 * TH).astype(np.int32), 0, TH - 1)
mw = mwtex[v, u][..., None]
del yy, xx, gx, gy, rho, cc, dec_, ra_, u, v
skyc = (np.array([.018, .019, .026]) + np.array([.62, .64, .74]) * mw * .4 + np.array([.3, .28, .36]) * mw * mw * .45) * 255
cons = Image.new("RGB", (W * S2, H * S2), (0, 0, 0))
dc = ImageDraw.Draw(cons)
for line in json.loads(s[: s.rindex("}") + 1])["lines"]:
    pp = [proj(ra, de) for ra, de in line]
    for a, b in zip(pp, pp[1:]):
        if a and b:
            dc.line([(a[0] * S2, a[1] * S2), (b[0] * S2, b[1] * S2)], fill=(int(215 * .16), int(220 * .16), int(235 * .16)), width=2)
del mw
base = np.asarray(base, np.float32) - np.array([8, 8, 13], np.float32) + skyc + np.asarray(cons, np.float32) \
    + np.asarray(glow.filter(ImageFilter.GaussianBlur(6 * S2)), np.float32)
base = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
del skyc

# Znaczniki innych stacji w kadrze, jak na mapie aplikacji: kropka i okrąg z kreską, wolne błyskają złotym światłem
# w prawdziwym rytmie, szybkie (< 0,2 s) mają drżącą gwiazdkę. Stacje spod ?dev (dev: true) pomijamy.
marks = []
for e in open(os.path.join(ROOT, "js", "pulsars.js")).read().split('{ id: "')[1:]:
    m = re.search(r'P: ([\d.e\-]+), ra: ([\d.\-]+), dec: ([\d.\-]+)', e)
    if not m or re.search(r"\bdev: true", e.split("desc:")[0]):
        continue
    Pm, ra, de = map(float, m.groups())
    q = proj(ra, de)
    if q and 30 < q[0] < W - 30 and 30 < q[1] < H - 30 and math.hypot(q[0] - W / 2, q[1] - H / 2) > 40:
        marks.append((q, Pm))
SS = 4  # znaczniki rysowane 4× większe i zmniejszane, żeby były gładkie


def sprite(kind, ang=0.0):
    D = 48 * SS
    im = Image.new("L", (D, D), 0)
    d = ImageDraw.Draw(im)
    c = D / 2
    if kind == "ring":  # okrąg 14 px z kreską 2 px i kropka 4 px (×1,4 przy 1080)
        R = 9.8 * SS
        d.ellipse([c - R, c - R, c + R, c + R], outline=255, width=int(2.4 * SS))
        d.ellipse([c - 2.8 * SS, c - 2.8 * SS, c + 2.8 * SS, c + 2.8 * SS], fill=255)
    elif kind == "star":
        for k in range(4):
            a = ang + k * math.pi / 4
            r = (9.8 if k % 2 == 0 else 6) * SS
            d.line([(c - r * math.cos(a), c - r * math.sin(a)), (c + r * math.cos(a), c + r * math.sin(a))], fill=255, width=int(2 * SS))
        d.ellipse([c - 2.8 * SS, c - 2.8 * SS, c + 2.8 * SS, c + 2.8 * SS], fill=255)
    else:  # złota poświata błysku
        d.ellipse([c - 10 * SS, c - 10 * SS, c + 10 * SS, c + 10 * SS], fill=255)
        im = im.filter(ImageFilter.GaussianBlur(6 * SS))
    return im.resize((48, 48), Image.LANCZOS)


SPR_RING, SPR_GLOW = sprite("ring"), sprite("glow")
SPR_STAR = [sprite("star", k * math.pi / 24) for k in range(6)]


def draw_marks(fr, t, z, vis):
    for (x, y), Pm in marks:
        X, Y = int(round(W / 2 + (x - W / 2) * z)) - 24, int(round(H / 2 + (y - H / 2) * z)) - 24
        if Pm < 0.2:
            fr.paste((255, 255, 255), (X, Y, X + 48, Y + 48), SPR_STAR[int(t * 30) % 6].point(lambda v: int(v * 0.55 * vis)))
        else:
            e = math.exp(-((t % Pm) / 0.09))
            fr.paste((255, 205, 120), (X, Y, X + 48, Y + 48), SPR_GLOW.point(lambda v: int(v * 0.7 * e * vis)))
            fr.paste((255, 255, 255), (X, Y, X + 48, Y + 48), SPR_RING.point(lambda v: int(v * (0.5 + 0.35 * e) * vis)))


# Punkt pulsara: rdzeń 13 px i poświata, błysk przy każdym tyknięciu. Rysowany 4× większy i zmniejszany (autor: punkt był w złej
# jakości; brzegi i poświata bez schodków).
def dot_layer(q):
    D = 160 * SS
    im = Image.new("L", (D, D), 0)
    d = ImageDraw.Draw(im)
    d.ellipse([D / 2 - 30 * SS, D / 2 - 30 * SS, D / 2 + 30 * SS, D / 2 + 30 * SS], fill=int(min(255, 70 * q)))
    im = im.filter(ImageFilter.GaussianBlur(14 * SS))
    d = ImageDraw.Draw(im)
    d.ellipse([D / 2 - 6.5 * SS, D / 2 - 6.5 * SS, D / 2 + 6.5 * SS, D / 2 + 6.5 * SS], fill=255)
    return im.filter(ImageFilter.GaussianBlur(0.8 * SS)).resize((160, 160), Image.LANCZOS)


# Błysk na cały ekran jak w Marmurze (autor: „delikatne pulsowanie na cały ekran”): przy każdym tyknięciu cały obraz na chwilę
# lekko jaśnieje, a od pulsara rozchodzi się szeroka, słaba poświata.
ry, rx = np.mgrid[0:H, 0:W].astype(np.float32)
RADIAL = (np.exp(-(((rx - W / 2) ** 2 + (ry - H / 2) ** 2) / 620.0 ** 2)) * 16)[..., None] * np.array([1.0, 1.0, 1.06], np.float32)
del rx, ry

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


def text_at(img, lines, y0, pl, t):
    a0, b0, e0 = pl
    if t < a0 or t > e0 + FADE:
        return img
    shown = int((t - a0) * CPS) if t < b0 else 10 ** 6
    cur = t < b0 or ((t - b0) % 1.06) < 0.6  # kursor stoi przy pisaniu, potem miga
    return draw_text(img, lines, y0, shown, cur, 1 if t <= e0 else 1 - (t - e0) / FADE)


iv = os.path.join(tmp, "intro.mp4")
enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                        "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", aw, "-c:v", "libx264", "-preset", "slow", "-crf", "10",
                        "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-shortest", iv], stdin=subprocess.PIPE)
NF = int(round(L * FPS))
for f in range(NF):
    t = f / FPS
    z = 1.0 + 0.035 * t / L  # bardzo powolne przybliżanie
    cw, ch = W * S2 / z, H * S2 / z
    fr = base.crop((int((W * S2 - cw) / 2), int((H * S2 - ch) / 2), int((W * S2 + cw) / 2), int((H * S2 + ch) / 2))).resize((W, H), Image.BILINEAR)
    vis = min(1, t / 0.8)
    last = max([x for x in tick_t if x <= t], default=-9)
    if vis > 0:
        draw_marks(fr, t, z, vis)
        q = round(1 + 1.6 * math.exp(-(t - last) / 0.12), 2)
        dl = dot_cache.setdefault(q, dot_layer(q))
        a = dl.point(lambda v: int(v * vis))
        fr.paste((255, 255, 255), (W // 2 - 80, H // 2 - 80, W // 2 + 80, H // 2 + 80), a)
    fr = fr.convert("RGBA")
    for (lines, y0), (a0, b0, e0) in zip(TEXTS[:2], plan):
        fr = text_at(fr, lines, y0, (a0, b0, e0), t)
    fade = min(1, t / 0.8)
    pe = math.exp(-(t - last) / 0.18) * vis  # błysk na cały ekran
    arr = np.asarray(fr.convert("RGB"), np.float32) * (1 + 0.10 * pe) + RADIAL * pe
    arr = arr * fade + rng.uniform(-0.6, 0.6, arr.shape[:2])[..., None]  # lekki szum, żeby ciemne przejścia nie robiły pasów
    enc.stdin.write(np.clip(arr + 0.5, 0, 255).astype(np.uint8).tobytes())
enc.stdin.close()
assert enc.wait() == 0

# ---------- #3 na filmie: przezroczyste klatki tekstu ----------
tv = os.path.join(tmp, "tekst3.mov")
enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                        "-c:v", "png", tv], stdin=subprocess.PIPE)
empty = Image.new("RGBA", (W, H), (0, 0, 0, 0))
for f in range(int((plan3[2] + FADE + 0.2) * FPS)):
    enc.stdin.write(text_at(empty, TEXTS[2][0], TEXTS[2][1], plan3, f / FPS).tobytes())
enc.stdin.close()
assert enc.wait() == 0

# ---------- Intro + film od pierwszego błysku (z #3 i jego stukaniem) ----------
# Jakość: film przechodzi tu drugi raz przez kompresję, więc CRF 18 i preset medium (26.12.2026 przy CRF 27 i „fast” autor widział
# artefakty w tle i przy napisach). PODGLAD=<s>: tylko tyle sekund filmu po intro (szybki podgląd, zanim skleimy całość).
cut = ["-t", os.environ["PODGLAD"]] if os.environ.get("PODGLAD") else []
run("ffmpeg", "-v", "error", "-y", "-i", iv, "-ss", f"{f0:.4f}", *cut, "-i", FILM, "-i", tv,
    "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", klik3, "-filter_complex",
    "[0:v]fps=30,format=yuv420p,setsar=1[v0];"
    "[1:v]fps=30,setpts=PTS-STARTPTS[f];[f][2:v]overlay=eof_action=pass,format=yuv420p,setsar=1[v1];"
    "[0:a]aresample=48000,aformat=channel_layouts=stereo[a0];"
    "[1:a]aresample=48000,aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS[fa];[3:a]aformat=channel_layouts=stereo[ka];"
    "[fa][ka]amix=inputs=2:duration=first:normalize=0[a1];"
    "[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][ac];[ac]alimiter=limit=0.89:attack=5:release=50:level=false[a]",
    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", os.environ.get("CRF", "18"),
    "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", OUT)
print(f"gotowe: {OUT}")
