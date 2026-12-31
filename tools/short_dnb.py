# Short „163 BPM” do filmu Liquid drum and bass (pomysł autora, 31.12.2026, pierwsza wersja do oceny): najpierw samo tykanie
# pulsara B2255+58 na szarym obrazie Strun i duża liczba od pierwszej klatki, na błysku drop (biały błysk, kolor, pełna muzyka),
# kilka krótkich plansz po lewej w bloku jak w Short_04, na końcu znów samo tykanie na szarym obrazie, więc koniec przechodzi
# w początek (pętla Shorta). Drop wypada na takcie, w którym wraca perkusja po dwóch taktach przerwy (Liquid co 32 takty).
# Wejście: render pełny (film + WAV + zdarzenia.json) i render samego impulsu (--audio-only --solo, te same dane).
# Użycie: python3 tools/short_dnb.py <zamówienie.json> <render-pełny> <render-tykanie> <Regular.ttf> <Medium.ttf> <wyjście.mp4>
import glob, json, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

CFG, FULL, TICK, FR, FM, OUT = sys.argv[1:7]
cfg = json.load(open(CFG))
W, H, FPS, SR = 1080, 1920, 30, 48000
TMP = os.path.join(os.path.dirname(os.path.abspath(OUT)), "dnb-tmp")
os.makedirs(TMP, exist_ok=True)


def one(d, ext):
    f = [p for p in glob.glob(os.path.join(d, "*." + ext)) if ".video." not in p]
    assert len(f) == 1, f"{d}: {f}"
    return f[0]


def read_wav(p):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, "<f4").reshape(-1, 2).copy()


def lufs(p, ss, dur):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-ss", str(ss), "-t", str(dur), "-i", p, "-af", "ebur128", "-f", "null", "-"],
                       capture_output=True, text=True).stderr
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", r)
    return float(m[-1]) if m else -70.0


# ---------- Plan w czasie renderu ----------
ev = json.load(open(os.path.join(FULL, "zdarzenia.json")))
fl = sorted(e[0] for e in ev if e[1] == "pulse")
beats = sorted(e[0] for e in ev if e[1] == "beat")
assert fl and beats, "brak błysków albo taktów w zdarzeniach"
P = float(np.median(np.diff(fl)))
BAR = float(np.median(np.diff(beats)))
HOOK, BARS, TAIL = int(cfg.get("hook_blyski", 10)), int(cfg.get("takty", 12)), int(cfg.get("ogon_blyski", 4))
need = BARS * BAR + TAIL * P + 1


def ok(i):  # takt i: przed nim przerwa (perkusja milkła), po nim BARS taktów bez dziur, a przed nim miejsce na tykanie
    b = beats[i]
    if b < HOOK * P + 1 or b + need > fl[-1]:
        return False
    nxt = [x for x in beats if b <= x < b + BARS * BAR - 0.1]
    return len(nxt) >= BARS and max(np.diff(nxt)) < BAR * 1.5


cands = [i for i in range(1, len(beats)) if beats[i] - beats[i - 1] > BAR * 2.5 and ok(i)]
if cands:
    drop = beats[cands[0]]
    why = "powrót perkusji po przerwie"
else:
    drop = next(beats[i] for i in range(len(beats)) if ok(i))
    why = "UWAGA: bez przerwy w perkusji, pierwszy pełny takt"
kd = min(range(len(fl)), key=lambda k: abs(fl[k] - drop))
drop = fl[kd]  # drop dokładnie na błysku
s0 = fl[kd - HOOK]
mend = drop + BARS * BAR  # koniec pełnej muzyki (na takcie)
ke = min(range(len(fl)), key=lambda k: abs(fl[k] - mend))
mend = fl[ke]
end = fl[ke + TAIL]
D, M, T = drop - s0, mend - s0, end - s0  # w czasie Shorta
print(f"okres {P:.4f} s, takt {BAR:.3f} s; drop {drop:.3f} s w renderze ({why}); tykanie od {s0:.3f}; Short {T:.2f} s, drop w {D:.2f} s")

# ---------- Dźwięk ----------
full, tick = read_wav(one(FULL, "wav")), read_wav(one(TICK, "wav"))
gl = lufs(one(TICK, "wav"), s0, end - s0)
assert gl > -60, f"tykanie ciche ({gl} LUFS): zła warstwa w „tick”?"
gT = 10 ** ((float(cfg.get("tick_lufs", -17)) - gl) / 20)
n = int(round(T * SR))
a0 = int(round(s0 * SR))
seg = lambda x: np.pad(x[a0:a0 + n], ((0, max(0, n - len(x[a0:a0 + n]))), (0, 0)))
F, K = seg(full), seg(tick) * gT
t = np.arange(n) / SR
up = np.clip((t - D) / 0.005, 0, 1)  # wejście dropu: 5 ms
down = np.clip((M + 0.12 - t) / 0.12, 0, 1)  # pełna muzyka gaśnie w 120 ms po ostatnim takcie
mf = (up * down)[:, None]
mk = np.clip(1 - mf * 1.0, 0, 1)
mix = F * mf + K * mk
aw = os.path.join(TMP, "audio.f32")
mix.astype("<f4").tofile(aw)

# ---------- Plansze (blok po lewej jak w Short_04: x 72, od y 1000, opis 34, wartość Medium 54/94, światło liter −2%) ----------
FONTS = {"L": ImageFont.truetype(FR, 34), "M": ImageFont.truetype(FM, 54), "XL": ImageFont.truetype(FM, 94)}
ALPHA = {"L": 204, "M": 230, "XL": 230}


def lh(f):
    a_, d_ = f.getmetrics()
    return a_ + d_


def tm(s):
    s = str(s).replace(" ", "")
    if s == "end": return T
    if s.startswith("drop"): return D + (float(s[4:]) if len(s) > 4 else 0)
    if s.startswith("muzyka"): return M + (float(s[6:]) if len(s) > 6 else 0)
    return float(s)


CPS = 36.0
PL = [(tm(p["od"]), tm(p["do"]), p["linie"], bool(p.get("od_razu"))) for p in cfg["plansze"]]


def frame(tt):
    im, sh = Image.new("RGBA", (W, H), (0, 0, 0, 0)), Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d, ds = ImageDraw.Draw(im), ImageDraw.Draw(sh)
    for a, b, lines, now in PL:
        if not (a <= tt < b):
            continue
        mul = 1.0 if b >= T - 1e-6 else min(1.0, (b - tt) / 0.2)
        k = int((tt - a) * CPS)  # liter napisanych (bez linii „od razu”, które stoją od początku planszy)
        y = 1000
        for j, (kind, txt) in enumerate(lines):
            f = FONTS[kind]
            if now and kind == "XL":
                shown = txt
            else:
                shown = txt[:max(0, k)] + ("_" if 0 <= k < len(txt) else "")
                k -= len(txt) + 1
            x = 72
            for ch in shown:
                ds.text((x, y + 3), ch, font=f, fill=(0, 0, 0, round(170 * mul)), anchor="la")
                d.text((x, y), ch, font=f, fill=(255, 255, 255, round(ALPHA[kind] * mul)), anchor="la")
                x += f.getlength(ch) - 0.02 * f.size
            nk = lines[j + 1][0] if j + 1 < len(lines) else None
            y += lh(f) + (6 if kind == "L" and nk not in (None, "L") else 12 if kind == "L" else 24)
    box = (0, 900, W, 1700)
    sh.paste(sh.crop(box).filter(ImageFilter.GaussianBlur(8)), box[:2])
    return Image.alpha_composite(sh, im), repr([(a, b) for a, b, _, _ in PL if a <= tt < b] + [int((tt - a) * CPS) for a, b, _, _ in PL if a <= tt < b] +
                                              [round(min(1.0, (b - tt) / 0.2), 2) for a, b, _, _ in PL if a <= tt < b])


fdir = os.path.join(TMP, "napisy")
os.makedirs(fdir, exist_ok=True)
last_png, last_key = None, None
NF = int(T * FPS) + 3
for f in range(NF):
    img, key = frame(f / FPS)
    q = os.path.join(fdir, f"{f:05d}.png")
    if key == last_key:
        os.link(last_png, q)
    else:
        img.save(q, compress_level=1); last_png, last_key = q, key
print(f"napisy: {NF} klatek")

# ---------- Obraz: szary przed dropem i w ogonie, na dropie biały błysk i kolor ----------
V = "fps=30,format=yuv420p,setsar=1,settb=AVTB"
GREY = "hue=s=0,eq=brightness=-0.05:contrast=1.05"
vid = one(FULL, "mp4")
fc = [f"[0:v]trim=start={s0:.4f}:end={end:.4f},setpts=PTS-STARTPTS,{V},split=3[p0][p1][p2]",
      f"[p0]trim=end={D:.4f},setpts=PTS-STARTPTS,{GREY}[va]",
      f"[p1]trim=start={D:.4f}:end={M:.4f},setpts=PTS-STARTPTS,fade=t=in:st=0:d=0.35:color=white[vb]",
      f"[p2]trim=start={M:.4f},setpts=PTS-STARTPTS,{GREY}[vc]",
      "[va][vb][vc]concat=n=3:v=1:a=0[vv]",
      "[1:v]format=rgba[tx]",
      f"[vv][tx]overlay=0:0:shortest=1,{V}[v]",
      "[2:a]alimiter=limit=0.89:attack=5:release=50:level=false[a]"]
subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", vid, "-framerate", str(FPS), "-i", os.path.join(fdir, "%05d.png"),
                "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", aw, "-filter_complex", ";".join(fc), "-map", "[v]", "-map", "[a]",
                "-t", f"{T:.4f}", "-c:v", "libx264", "-preset", "slow", "-crf", os.environ.get("CRF", "18"), "-pix_fmt", "yuv420p",
                "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", OUT], check=True)
print("gotowe:", OUT)
