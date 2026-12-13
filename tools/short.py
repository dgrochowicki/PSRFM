# Short na YouTube „przed i po” (pomysł autora, 13.12.2026: Short zachęcający do kanału, nie kawałek filmu).
# Skleja gotowe rendery w pionie (1080×1920) w ok. 25 s:
#   0 s       czarno, jeden świecący punkt błyska z pulsarem, słychać samo tykanie B0329 (napisy: martwa gwiazda, 1,4 obrotu na s)
#   8 błysków muzyka B0329 wchodzi dokładnie na błysk, marmur („So we made it the beat.”)
#   20 błysków Vela (11 na s), potem J0437 (174 na s), każdy od razu w swojej muzyce
#   koniec    znów czarno i tykanie („Every pulsar is a station.”), więc koniec przechodzi w początek (pętla Shorta)
# Wejście: katalogi renderów z tools/render.mjs (--size 1080x1920 --clean): pełny B0329 (film + WAV, --lufs off),
# B0329 z samym impulsem pulsara (--audio-only, reszta warstw wyciszona, --lufs off), Vela i J0437 (film + WAV).
# Użycie: python3 tools/short.py <b0329> <b0329-tykanie> <vela> <j0437> <czcionka.ttf> <wyjście.mp4>
import glob, json, math, os, re, struct, subprocess, sys

B, BT, VELA, J0437, FONT, OUT = sys.argv[1:7]
TMP = os.path.join(os.path.dirname(os.path.abspath(OUT)), "short-tmp")
os.makedirs(TMP, exist_ok=True)
W, H, FPS = 1080, 1920, 30
P = 0.714520  # okres B0329+54 (js/pulsars.js)


def run(*a):
    print("$", " ".join(a)[:300], flush=True)
    subprocess.run(a, check=True)


def one(d, ext):
    f = [p for p in glob.glob(os.path.join(d, "*." + ext)) if ".video." not in p]
    assert f, f"brak *.{ext} w {d}"
    return f[0]


def ticks(wav):
    """Chwile uderzeń w nagraniu samego impulsu (obwiednia, próg, przerwa co najmniej pół okresu)."""
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", wav, "-ac", "1", "-ar", "8000", "-f", "s16le", "-"], capture_output=True, check=True).stdout
    x = struct.unpack("<%dh" % (len(raw) // 2), raw)
    hop = 40  # 5 ms
    env = [max(abs(v) for v in x[i:i + hop]) for i in range(0, len(x) - hop, hop)]
    th = max(env) * 0.25
    out, last = [], -1e9
    for i, e in enumerate(env):
        t = i * hop / 8000
        if e > th and t - last > P * 0.5:
            out.append(t); last = t
    return out


def loud(path, ss, dur):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-ss", str(ss), "-t", str(dur), "-i", path, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", r)
    return float(m[-1]) if m else -30.0


def esc(s):
    return s.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\u2019").replace("%", "\\%")


def text(lines, y, a, b, size=62):
    """Napis wyśrodkowany, wejście i zejście 0,3 s (czas w obrębie kawałka)."""
    al = f"if(lt(t,{a}),0,if(lt(t,{a}+0.3),(t-{a})/0.3,if(lt(t,{b}-0.3),1,if(lt(t,{b}),({b}-t)/0.3,0))))"
    out = []
    for k, s in enumerate(lines):
        sz = size if k == 0 else int(size * 0.62)
        yy = y + (0 if k == 0 else int(size * 1.35 + (k - 1) * size * 0.9))
        col = "white" if k == 0 else "white@0.72"
        out.append(f"drawtext=fontfile={FONT}:text='{esc(s)}':fontsize={sz}:fontcolor={col}:x=(w-text_w)/2:y={yy}:alpha='{al}':shadowcolor=black@0.6:shadowx=0:shadowy=3")
    return ",".join(out)


# --- czasy ---------------------------------------------------------------------------------------------------------
bw, btw = one(B, "wav"), one(BT, "wav")
tk = ticks(btw)
print("uderzenia:", len(tk), "pierwsze", [round(t, 3) for t in tk[:4]], flush=True)
O = next(t for t in tk if t > 12) - 0.02          # muzyka po 12 s już się rozwinęła; cięcie 20 ms przed uderzeniem
per = (tk[-1] - tk[0]) / (len(tk) - 1)
fr = lambda d: round(d * FPS) / FPS                 # długości w pełnych klatkach, żeby obraz i dźwięk szły równo
INTRO, MUS, OUTRO = fr(8 * per), fr(12 * per), fr(4 * per)
SEG = [  # (nazwa, plik dźwięku, początek, długość)
    ("intro", btw, O, INTRO),
    ("b0329", bw, O + INTRO, MUS),
    ("vela", one(VELA, "wav"), 15.0, 4.0),
    ("j0437", one(J0437, "wav"), 15.0, 4.0),
    ("outro", btw, O + INTRO + MUS, OUTRO),
]

# --- dźwięk: każdy kawałek do swojej głośności (tykanie ciszej niż muzyka), krótkie wejścia i zejścia, sklejenie ----
TARGET = {"intro": -21, "outro": -21, "b0329": -14, "vela": -14, "j0437": -14}
parts = []
for name, f, ss, d in SEG:
    g = TARGET[name] - loud(f, ss, d)
    fi = 0.004 if name != "intro" else 0.0
    fo = 0.25 if name in ("vela", "j0437") else 0.03
    if name == "outro": fo = 0.6
    p = os.path.join(TMP, name + ".wav")
    run("ffmpeg", "-y", "-v", "error", "-ss", str(ss), "-t", str(d), "-i", f, "-af",
        f"volume={g:.2f}dB,afade=t=in:d={fi or 0.001},afade=t=out:st={d - fo:.3f}:d={fo}", "-ar", "48000", "-ac", "2", p)
    parts.append(p)
lst = os.path.join(TMP, "a.txt")
open(lst, "w").write("".join(f"file '{p}'\n" for p in parts))
audio = os.path.join(TMP, "audio.wav")
run("ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-af", "alimiter=limit=0.89", audio)

# --- obraz ----------------------------------------------------------------------------------------------------------
# Czarne tło ze świecącym punktem, który błyska z pulsarem: jasność opada wykładniczo od każdego uderzenia (okres stały).
def dot(name, d, t0, txt):
    p = os.path.join(TMP, name + ".mp4")
    k = f"(0.12+0.88*exp(-mod(T-{t0:.4f}+{per:.6f}*100,{per:.6f})/0.13))"
    # liczone w ćwiartce rozdzielczości i powiększone (poświata jest gładka), 16 razy szybciej
    w, h = W // 4, H // 4
    g = f"255*{k}*(exp(-((X-{w // 2})^2+(Y-{h // 2})^2)/(2*1.8^2))+0.35*exp(-((X-{w // 2})^2+(Y-{h // 2})^2)/(2*15^2)))"
    vf = f"geq=lum='min(255,{g})':cb=128:cr=128,scale={W}:{H}:flags=bicubic,format=yuv420p" + ("," + txt if txt else "")
    run("ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"color=black:s={w}x{h}:r={FPS}:d={d:.4f}", "-vf", vf,
        "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", p)
    return p


def clip(name, d, ss, dur, txt, fade_out=0.0):
    p = os.path.join(TMP, name + ".mp4")
    vf = f"scale={W}:{H},fps={FPS}" + ("," + txt if txt else "") + (f",fade=t=out:st={dur - fade_out:.3f}:d={fade_out}" if fade_out else "")
    run("ffmpeg", "-y", "-v", "error", "-ss", str(ss), "-t", f"{dur:.4f}", "-i", one(d, "mp4"), "-an", "-vf", vf,
        "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", p)
    return p


Y = int(H * 0.62)
half = INTRO / 2
vids = [
    dot("v-intro", INTRO, 0.02, text(["This is a dead star."], Y, 0.25, half) + "," + text(["It spins 1.4 times a second."], Y, half, INTRO)),
    clip("v-b0329", B, O + INTRO, MUS, text(["So we made it the beat."], Y, 0.6, MUS - 0.4)),
    clip("v-vela", VELA, 15.0, 4.0, text(["Vela", "spins 11 times a second"], Y, 0.15, 3.9)),
    clip("v-j0437", J0437, 15.0, 4.0, text(["J0437\u22124715", "spins 174 times a second"], Y, 0.15, 3.9), fade_out=0.3),
    dot("v-outro", OUTRO, 0.02, text(["Every pulsar is a station.", "PSR.fm"], Y, 0.1, OUTRO - 0.35)),
]
vl = os.path.join(TMP, "v.txt")
open(vl, "w").write("".join(f"file '{p}'\n" for p in vids))
run("ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", vl, "-i", audio, "-map", "0:v", "-map", "1:a",
    "-c:v", "libx264", "-crf", "18", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-shortest", "-movflags", "+faststart", OUT)
print(json.dumps({"plik": OUT, "kawałki": [(n, round(d, 2)) for n, _, _, d in SEG], "razem_s": round(sum(d for *_, d in SEG), 2)}, ensure_ascii=False))
