# Short na YouTube z intro (autor, 28.12.2026: „na podstawie intro … po wejściu melodii pokażemy informacje, jaki to pulsar, i kilka
# różnych”; wybór: B0329, B2106, B1706, Vela, twarde cięcie na błysk, Marmur). Pion 1080×1920, ok. 40 s:
#   intro z tools/intro.py w pionie (hasło na ciszy, pulsar z bitem, melodia), na błysk pierwsza stacja, potem kolejne, każda
#   od własnego błysku (twarde cięcie, obraz i dźwięk), z informacją po lewej w miejscu napisów intro; na końcu cięcie w czerń,
#   żeby pętla Shorta wracała do początku intro (ono też wychodzi z czerni).
# Wejście: <intro.json z intro.py (INTRO_ONLY)> <font Regular.ttf> <wyjście.mp4> <katalog stacji 1> <katalog stacji 2> …
#   katalogi z tools/render.mjs (--size 1080x1920 --clean, Marmur, te same dane), w kolejności Shorta; pierwszy to ten z intro.
# Ustawienia z tools/short-intro.json: "sekundy" (ile trwa jedna stacja, cięcie na najbliższym błysku po tym czasie), "info"
# (linijki napisu dla każdej stacji, jak lewy blok na filmach: nazwa, gatunek, tempo, odległość).
import glob, json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

META, FONT, OUT, *DIRS = sys.argv[1:]
cfg = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "short-intro.json")))
meta = json.load(open(META))
SEG = float(cfg.get("sekundy", 7))
INFO = cfg["info"]
assert len(INFO) == len(DIRS), "tyle linijek informacji, ile stacji"
W, H, FPS = 1080, 1920, 30
U = H / 1080  # jak w intro: wymiary z Figmy przy 1080 razy U
TAIL = 0.35  # czerń na końcu (pętla)


def video_of(d):
    f = [p for p in glob.glob(os.path.join(d, "*.mp4"))]
    assert len(f) == 1, f"{d}: {f}"
    return f[0]


def flashes(d):
    ev = json.load(open(os.path.join(d, "zdarzenia.json")))
    p = sorted(e[0] for e in ev if e[1] == "pulse")
    return p or sorted(e[0] for e in ev if e[1] in ("beat", "cut"))


# Odcinki: pierwsza stacja od pierwszego błysku filmu z intro (f0), kolejne od pierwszego błysku po 1 s (Marmur już płynie);
# każdy kończy się na pierwszym błysku po SEG s, a tam wchodzi następna stacja na swoim błysku.
segs = []
for i, d in enumerate(DIRS):
    fl = flashes(d)
    a = meta["f0"] if i == 0 else next(x for x in fl if x >= 1.0)
    b = next((x for x in fl if x >= a + SEG), a + SEG)
    if b - (a + SEG) > 1.0:  # Vela: w zapisie co 64. błysk (5,7 s); prawdziwe błyski są co 0,09 s, więc tnie się po SEG s
        b = a + SEG
    segs.append((video_of(d), a, b))
    print(f"{os.path.basename(d)}: {a:.3f}–{b:.3f} s ({b - a:.2f} s)")


# Informacja po lewej (jak lewy blok na filmach: pierwsza linijka biała, reszta szara 72%), w miejscu napisów intro.
font = ImageFont.truetype(FONT, round(22 * U))
X, Y, LH = 40 * U, (729 - 3 * 29) * U, 29 * U
pngs = []
for i, lines in enumerate(INFO):
    im = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d, ds = ImageDraw.Draw(im), ImageDraw.Draw(sh)
    for k, t in enumerate(lines):
        col = (255, 255, 255, 255) if k == 0 else (255, 255, 255, 220)
        d.text((X, Y + k * LH), t, font=font, fill=col, anchor="lm")
        ds.text((X, Y + k * LH + 2 * U), t, font=font, fill=(0, 0, 0, 200), anchor="lm")  # cień mocniejszy niż w intro: jasny Marmur (B1706)
    out = Image.alpha_composite(sh.filter(ImageFilter.GaussianBlur(4 * U)), im)
    p = os.path.join(os.path.dirname(os.path.abspath(OUT)), f"info-{i}.png")
    out.save(p)
    pngs.append(p)

# Sklejenie: intro, potem odcinki z informacją; na styku 4 ms wyciszenia, żeby twarde cięcie nie trzaskało.
args = ["ffmpeg", "-v", "error", "-y", "-i", meta["intro"]]
for v, a, b in segs:
    args += ["-i", v]
for p in pngs:
    args += ["-loop", "1", "-i", p]
n = len(segs)
fc = ["[0:v]fps=30,format=yuv420p,setsar=1[v0]", "[0:a]aresample=48000,aformat=channel_layouts=stereo,afade=t=out:st=%.3f:d=0.004[a0]" % (meta["L"] - 0.004)]
for i, (v, a, b) in enumerate(segs):
    k, dur = i + 1, b - a
    fc.append(f"[{k}:v]trim=start={a:.4f}:end={b:.4f},setpts=PTS-STARTPTS,fps=30[s{k}]")
    fc.append(f"[{1 + n + i}:v]trim=duration={dur:.4f},format=rgba[i{k}]")
    fc.append(f"[s{k}][i{k}]overlay=0:0:shortest=1,format=yuv420p,setsar=1[v{k}]")
    fc.append(f"[{k}:a]atrim=start={a:.4f}:end={b:.4f},asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,"
              f"afade=t=in:d=0.004,afade=t=out:st={dur - 0.004:.4f}:d=0.004[a{k}]")
fc.append(f"color=c=black:s={W}x{H}:r=30:d={TAIL},format=yuv420p,setsar=1[vt]")
fc.append(f"anullsrc=r=48000:cl=stereo,atrim=duration={TAIL}[at]")
fc.append("".join(f"[v{k}][a{k}]" for k in range(n + 1)) + f"[vt][at]concat=n={n + 2}:v=1:a=1[v][ac]")
fc.append("[ac]alimiter=limit=0.89:attack=5:release=50:level=false[a]")
args += ["-filter_complex", ";".join(fc), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "slow",
         "-crf", os.environ.get("CRF", "18"), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", OUT]
subprocess.run(args, check=True)
print(f"gotowe: {OUT}, ok. {meta['L'] + sum(b - a for _, a, b in segs) + TAIL:.1f} s")
