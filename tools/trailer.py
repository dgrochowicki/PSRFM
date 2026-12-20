# Zapowiedź kanału na YouTube i próba nowego początku filmów (autor, 20.12.2026: średnio 1:07 oglądania z godziny, widz nie
# wie, że to prawdziwa gwiazda). 1920×1080, ok. 43 s:
#   12 błysków  czarno, świecący punkt i samo tykanie B0329; od połowy dochodzi sama melodia z wiatru słonecznego
#   16 błysków  na błysk wchodzi cała muzyka i Marmur
#   7 s + 7 s   B1946 (Marmur) i J0437 (Lot): inna gwiazda, inna muzyka
#   6 błysków   znów czarno i tykanie, nazwa
# Wejście (tools/render.mjs --clean): full = B0329 z obrazem, tick = sam błysk pulsara (Stopa), mel = sama melodia (te same dane i --seed),
# b1946, j0437. Błyski z zdarzenia.json, więc cięcia trafiają dokładnie w uderzenie.
# Użycie: python3 tools/trailer.py <katalog z renderami> <czcionka.ttf> <wyjście.mp4>
import glob, json, os, re, subprocess, sys

IN, FONT, OUT = sys.argv[1:4]
TMP = os.path.join(os.path.dirname(os.path.abspath(OUT)), "trailer-tmp")
os.makedirs(TMP, exist_ok=True)
W, H, FPS = 1920, 1080, 30


def run(*a):
    subprocess.run(a, check=True)


def one(name, ext):
    f = [p for p in glob.glob(os.path.join(IN, name, "*." + ext)) if ".video." not in p]
    assert len(f) == 1, f"{name}: {f}"
    return f[0]


def events(name, kind):
    return [e[0] for e in json.load(open(os.path.join(IN, name, "zdarzenia.json"))) if e[1] == kind]


def pulses(name):
    return events(name, "pulse")


def loud(path, ss, dur):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-ss", str(ss), "-t", str(dur), "-i", path, "-af", "ebur128", "-f", "null", "-"], capture_output=True, text=True).stderr
    m = re.findall(r"I:\s+(-?[\d.]+) LUFS", r)
    v = float(m[-1]) if m else -70.0
    assert v > -60, f"cisza w {path} od {ss} s"
    return v


def text(s, y, a, b, size=60, col="white"):
    """Wyśrodkowany napis, wejście i zejście 0,3 s."""
    s = s.replace("\\", "\\\\").replace(":", "\\:").replace("'", "\u2019")
    al = f"if(lt(t,{a}),0,if(lt(t,{a}+0.3),(t-{a})/0.3,if(lt(t,{b}-0.3),1,if(lt(t,{b}),({b}-t)/0.3,0))))"
    return f"drawtext=fontfile={FONT}:text='{s}':fontsize={size}:fontcolor={col}:x=(w-text_w)/2:y={y}:alpha='{al}':shadowcolor=black@0.7:shadowx=0:shadowy=3"


# --- czasy ---
pf = pulses("full")
O = next(t for t in pf if t > 10) - 0.02  # muzyka po 10 s już się rozwinęła; cięcie tuż przed uderzeniem
i0 = next(i for i, t in enumerate(pf) if t > 10)
per = (pf[-1] - pf[i0]) / (len(pf) - 1 - i0)
fr = lambda d: round(d * FPS) / FPS
INTRO, HALF, MUS, OUTRO = fr(12 * per), fr(6 * per), fr(16 * per), fr(6 * per)
# Szybki pulsar (J0437) gra ton i nie zapisuje błysków: cięcie na zmianie akordu, a bez niej po prostu od danej sekundy.
start = lambda name, t, end: next((x for k in ("pulse", "chord") for x in events(name, k) if t < x < end), t) - 0.02
CLIP = 7.0
S1946, SJ = start("b1946", 22, 25), start("j0437", 17, 22.5)
full, tick, mel = one("full", "wav"), one("tick", "wav"), one("mel", "wav")

# --- dźwięk: tykanie ma tę samą głośność w całym początku, melodia dochodzi do niego ---
g_tick = -21 - loud(tick, O, INTRO)
# Stopa jest niska i na głośniku telefonu prawie znika, więc na każdym błysku dochodzi ciche, krótkie stuknięcie z szumu
# (jak pulsar w radioteleskopie). Tylko w początku i na końcu zapowiedzi, nie w muzyce.
def click(name, d):
    p = os.path.join(TMP, name + ".wav")
    run("ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"aevalsrc='(random(0)*2-1)*exp(-mod(t-0.02+{per:.6f}*100,{per:.6f})/0.012)':s=48000:d={d:.4f}",
        "-af", "highpass=f=700,lowpass=f=2600,volume=-13dB", "-ac", "2", p)
    return p
g_mel = -18 - loud(mel, O + HALF, INTRO - HALF)
def cut(name, f, ss, d, lufs, fi, fo):
    p = os.path.join(TMP, name + ".wav")
    run("ffmpeg", "-y", "-v", "error", "-ss", str(ss), "-t", str(d), "-i", f, "-af",
        f"volume={lufs - loud(f, ss, d):.2f}dB,afade=t=in:d={fi},afade=t=out:st={d - fo:.3f}:d={fo}", "-ar", "48000", "-ac", "2", p)
    return p
intro = os.path.join(TMP, "intro.wav")
run("ffmpeg", "-y", "-v", "error", "-ss", str(O), "-t", str(INTRO), "-i", tick, "-ss", str(O), "-t", str(INTRO), "-i", mel, "-i", click("c-intro", INTRO), "-filter_complex",
    f"[0:a]volume={g_tick:.2f}dB[a];[1:a]volume={g_mel:.2f}dB,afade=t=in:st={HALF - 0.4:.3f}:d=0.8[b];[a][b][2:a]amix=inputs=3:normalize=0,afade=t=out:st={INTRO - 0.02:.3f}:d=0.02",
    "-ar", "48000", "-ac", "2", intro)
o0 = cut("outro0", tick, O + INTRO + MUS, OUTRO, -21, 0.004, 0.05)
outro = os.path.join(TMP, "outro.wav")
run("ffmpeg", "-y", "-v", "error", "-i", o0, "-i", click("c-outro", OUTRO), "-filter_complex",
    f"amix=inputs=2:normalize=0,afade=t=out:st={OUTRO - 1:.3f}:d=1", "-ar", "48000", "-ac", "2", outro)
parts = [intro, cut("mus", full, O + INTRO, MUS, -14, 0.004, 0.25), cut("b1946", one("b1946", "wav"), S1946, CLIP, -14, 0.02, 0.25),
         cut("j0437", one("j0437", "wav"), SJ, CLIP, -14, 0.15, 0.5), outro]
lst = os.path.join(TMP, "a.txt")
open(lst, "w").write("".join(f"file '{os.path.abspath(p)}'\n" for p in parts))
audio = os.path.join(TMP, "audio.wav")
run("ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", lst, "-af", "alimiter=limit=0.89:level=disabled", audio)

# --- obraz ---
ENC = ["-c:v", "libx264", "-crf", "17", "-pix_fmt", "yuv420p", "-r", str(FPS)]
def dot(name, d, txt, fade=0.0):
    p = os.path.join(TMP, name + ".mp4")
    w, h = W // 4, H // 4  # poświata jest gładka: ćwiartka rozdzielczości, 16 razy szybciej
    r2 = f"((X-{w // 2})^2+(Y-{int(h * 0.45)})^2)"
    k = f"(0.12+0.88*exp(-mod(T-0.02+{per:.6f}*100,{per:.6f})/0.13))"
    vf = f"geq=lum='min(255,255*{k}*(exp(-{r2}/(2*1.8^2))+0.35*exp(-{r2}/(2*15^2))))':cb=128:cr=128,scale={W}:{H}:flags=bicubic,format=yuv420p,{txt}"
    if fade: vf += f",fade=t=out:st={d - fade:.3f}:d={fade}"
    run("ffmpeg", "-y", "-v", "error", "-f", "lavfi", "-i", f"color=black:s={w}x{h}:r={FPS}:d={d:.4f}", "-vf", vf, *ENC, p)
    return p
def clip(name, src, ss, d, txt):
    p = os.path.join(TMP, name + ".mp4")
    run("ffmpeg", "-y", "-v", "error", "-ss", f"{ss:.4f}", "-t", f"{d:.4f}", "-i", one(src, "mp4"), "-an", "-vf", f"scale={W}:{H},{txt}", *ENC, p)
    return p
Y = int(H * 0.72)
def star(a, b): return text(a, Y, 0.2, CLIP - 0.2, 60) + "," + text(b, Y + 84, 0.2, CLIP - 0.2, 36, "white@0.75")
q = HALF / 2
vids = [
    dot("v-intro", INTRO, ",".join([text("This is a real star.", Y, 0.2, q), text("Every beat is one turn of it.", Y, q, HALF),
                                    text("The melody is written by the solar wind.", Y, HALF + 0.2, INTRO)])),
    clip("v-mus", "full", O + INTRO, MUS, text("Dead stars, turned into music.", Y, 1.2, MUS - 3)),
    clip("v-b1946", "b1946", S1946, CLIP, star("PSR B1946+35", "25,000 light-years away")),
    clip("v-j0437", "j0437", SJ, CLIP, star("PSR J0437\u22124715", "174 turns every second")),
    dot("v-outro", OUTRO, text("Every pulsar sounds different.", Y, 0.2, OUTRO - 0.3, 60) + "," + text("PSR.fm", Y + 84, 0.2, OUTRO - 0.3, 36, "white@0.75"), 0.3),
]
vl = os.path.join(TMP, "v.txt")
open(vl, "w").write("".join(f"file '{os.path.abspath(p)}'\n" for p in vids))
run("ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", vl, "-i", audio, "-map", "0:v", "-map", "1:a", *ENC, "-c:a", "aac", "-b:a", "320k", "-movflags", "+faststart", OUT)
print(json.dumps({"razem_s": round(INTRO + MUS + 2 * CLIP + OUTRO, 2), "muzyka_od": INTRO, "tykanie_dB": round(g_tick, 1), "melodia_dB": round(g_mel, 1)}, ensure_ascii=False))
