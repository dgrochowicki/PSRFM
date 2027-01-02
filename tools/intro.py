# Intro filmów na YouTube (projekt autora z Figmy, „psr . intro . #1–#3”, 26.12.2026). W rozmiarze filmu (od 27.12.2026 2560×1440;
# wymiary z Figmy są przy 1080 i mnożone przez U), 30 kl./s, ok. 15 s.
# Kolejność od autora (26.12.2026: „najpierw cisza i ostatnie”):
#   na ciszy, na samym niebie, hasło „There is no sound in space / So we make it!_”;
#   potem pojawia się pulsar z błyskiem i bitem (samo tykanie, Stopa) i od razu „This is a real pulsar / We turn its flashes into a beat_”;
#   potem dochodzi sama melodia z wiatru i „Melody is written by the solar wind / All data are real_”;
#   na błysk wchodzi film (od pierwszego błysku) z pełną muzyką i obrazem, już bez napisu na wizualizacji.
# Niebo wokół pulsara jak na mapie aplikacji (data/sky.js: prawdziwe gwiazdy i linie gwiazdozbiorów) wolno obraca się wokół pulsara
# i przybliża; świecący punkt błyska z każdym tyknięciem, a z nim lekko cały ekran (jak Marmur).
# Teksty wpisują się znak po znaku jak wiadomość z maszyny (ok. 40 znaków/s) z cichym stukaniem pod tykaniem (autor: „pośrednie,
# ale pod tykaniem”), potem chwila na przeczytanie i znikają (autor: „znikanie”). Krój jak w Figmie: JetBrains Mono Medium 22 px,
# biały, cień 0 3 10 rgba(0,0,0,.3), x = 40; wszystkie trzy w tym samym miejscu, linie na 642 i 671 (#3 z Figmy, 729 i 758,
# podniesione o 3 linie, autor: „całość, żeby zawsze napis był w tym samym miejscu”).
# Wejście: <film.mp4> <katalog tick> <katalog mel> <katalog full> <ra h> <dec °> <font Medium.ttf> <wyjście.mp4>
#   tick, mel, full: tools/render.mjs --audio-only --lufs off --data dane.json (te same dane co film), --solo Stopa / --solo Melodia / bez;
#   full służy do wyrównania głośności z filmem (film jest znormalizowany do −14 LUFS, rendery surowe) i daje chwilę pierwszego
#   błysku filmu: siatka kroków i błysków zależy tylko od pulsara, nie od losowania, więc jest ta sama co w filmie.
import glob, json, math, os, re, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

FILM, TICK, MEL, FULL, RA, DEC, FONT, OUT = sys.argv[1:9]
RA, DEC = float(RA), float(DEC)
FPS, SR = 30, 48000
_wh = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height", "-of", "csv=p=0", FILM],
                     capture_output=True, text=True, check=True).stdout.strip().split(",")
W, H = int(_wh[0]), int(_wh[1])  # intro w rozmiarze filmu
U = H / 1080  # projekt z Figmy jest przy 1080
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

Y = (729 - 3 * 29) * U  # wszystkie plansze w tym samym miejscu (autor: „całość, żeby zawsze napis był w tym samym miejscu”)
TEXTS = [
    (["There is no sound in space", "So we make it!"], Y),
    (["This is a real pulsar", "We turn its flashes into a beat"], Y),
    (["Melody is written by the solar wind", "All data are real"], Y),
]
CPS, HOLD, FADE, GAP = 40.0, 2.4, 0.3, 0.35  # znaki na sekundę, czas na przeczytanie, znikanie, przerwa między planszami
# INTRO_SHORT=1 (Short, autor 28.12.2026: „początek jest za wolny”): krótsza cisza i pauzy, szybsze wejście z czerni, lot przez
# pył w stronę pulsara (gwiazdy mijają kamerę), niebo szybciej się obraca i przybliża.
SHORT = os.environ.get("INTRO_SHORT") == "1"
if SHORT:
    HOLD = 1.8
START, FADEIN = (0.3, 0.3) if SHORT else (0.9, 0.8)
# INTRO_ETAPY=<plik.json> (Short do filmu Liquid, autor 1.01.2027): zamiast hasła na ciszy pulsar od pierwszej klatki z samym
# impulsem (tick), potem po kolei plansze z „teksty”; na planszy „bit_od” wchodzi bit (INTRO_BEAT: render samej perkusji), na
# „melodia_od” melodia; na końcu pulsar rozbłyska na cały ekran (biel), z której wychodzi film. „czytanie”: czas na przeczytanie.
ETAPY = json.load(open(os.environ["INTRO_ETAPY"])) if os.environ.get("INTRO_ETAPY") else None
if ETAPY:
    TEXTS = [(l, Y) for l in ETAPY["teksty"]]
    HOLD = float(ETAPY.get("czytanie", HOLD))
    START = float(ETAPY.get("start", START))  # Short DnB: niebo wychodzi spod zaczepki przez przenikanie, pulsar dopiero po nim
# Linijka w nawiasach klamrowych („{Melodia}”) to miejsce na nuty tej warstwy, które tools/short_intro.py wpisuje, gdy grają: nie
# pisze się i nie stuka.
def typed_lines(lines):
    return [l for l in lines if not l.startswith("{")]
PY = float(ETAPY.get("pulsar_y", 0)) if ETAPY else 0.0  # pulsar wyżej niż środek (px filmu; Figma „First”, 2.01.2027: −50 przy 960)
GLOW_OD = ETAPY.get("poswiata_od") if ETAPY else None  # od tego etapu wokół pulsara rośnie poświata aż do błysku w film
BEZ_TEKSTU = os.environ.get("INTRO_BEZ_TEKSTU") == "1"
LH = 29 * U  # wysokość linii przy 22 px (jak napisy filmu)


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
    lines = typed_lines(lines)
    n = sum(len(l) for l in lines) + len(lines) - 1
    return (t, t + n / CPS, t + n / CPS + HOLD)  # start, koniec pisania, koniec planszy


if ETAPY and ETAPY.get("takty"):  # plansze w taktach (Short „warstwa po warstwie”, autor 2.01.2027): każda plansza to osobny etap
    # muzyki; etap zaczyna się na pierwszym błysku taktu (siatka liczona wstecz od L, gdzie wchodzi film), tekst pisze się od razu
    # i znika przed następnym etapem. Potrzebne P przed planem, więc z zapisu tykania.
    _tp = sorted(e[0] for e in json.load(open(os.path.join(TICK, "zdarzenia.json"))) if e[1] == "pulse")
    BAR = 4 * float(np.median(np.diff(_tp)))
    TK = ETAPY["takty"]
    assert len(TK) == len(TEXTS), "tyle etapów w „takty”, ile plansz"
    TP = START
    S_ = [START + 0.15 + sum(TK[:k]) * BAR for k in range(len(TK) + 1)]
    plan = []
    for k in range(len(TK)):
        a_, b_, _ = timing(TEXTS[k][0], S_[k] + 0.05)
        e_ = S_[k + 1] - FADE - 0.15
        assert e_ > b_ + 0.6, f"etap {k}: za mało czasu na przeczytanie"
        plan.append((a_, b_, e_))
    L = S_[-1]
    STAGE = S_
elif ETAPY:
    TP = START
    plan = [timing(TEXTS[0][0], START + 0.15)]
    for i_ in range(1, len(TEXTS)):
        plan.append(timing(TEXTS[i_][0], plan[-1][2] + FADE + GAP))
    L = plan[-1][2] + FADE + 0.25
else:
    plan = [timing(TEXTS[0][0], START)]  # hasło na ciszy
    TP = plan[0][2] + FADE + 0.3  # od pierwszego błysku po tej chwili: pulsar i bit
    plan.append(timing(TEXTS[1][0], TP + 0.55))  # „od razu tekst o pulsarze”
    plan.append(timing(TEXTS[2][0], plan[1][2] + FADE + GAP))
    L = plan[2][2] + FADE + 0.25  # tu, na błysku, wchodzi film
# INTRO_EXT=<s>: niebo z pulsarem trwa jeszcze tyle po L (Short przenika je z pierwszą stacją, autor, 28.12.2026: „płynnie”).
EXT = float(os.environ.get("INTRO_EXT", "0") or 0)
LE = L + EXT
WARSTWY = ETAPY.get("warstwy") if ETAPY else None  # [{"solo": …, "od": numer etapu}], rendery w INTRO_WARSTWY/w<k>
T2 = 1e9 if WARSTWY else plan[ETAPY.get("melodia_od", 2) if ETAPY else 2][0]  # melodia (przy warstwach jest jedną z nich)
TB = plan[ETAPY.get("bit_od", 1)][0] if ETAPY and not WARSTWY else None  # bit (tylko w etapach)
print(f"intro {L:.2f} s, hasło od {plan[0][0]:.2f}, pulsar od ok. {TP:.2f}, tekst o pulsarze od {plan[1][0]:.2f}, melodia od {T2:.2f}")

# ---------- Dźwięk ----------
tp, fp = pulses(os.path.join(TICK, "zdarzenia.json")), pulses(os.path.join(FULL, "zdarzenia.json"))
P = float(np.median(np.diff(tp)))
sK = next(x for x in tp if x >= L + 0.05)
if ETAPY and ETAPY.get("takty"):  # siatka etapów liczona od L: L musi być błyskiem taktu
    sK = next(x for k_, x in enumerate(tp) if x >= L + 0.05 and k_ % 4 == 0)
elif ETAPY:  # film wchodzi na pierwszym błysku taktu (błysk = ćwierćnuta), żeby bit w intro i w filmie szedł bez skoku
    sK = next(x for k_, x in enumerate(tp) if x >= L + 0.05 and k_ % 4 == 0)
off = sK - L  # czas renderu = czas intro + off; następny błysk po intro to pierwszy błysk filmu
f0 = fp[0]
fullw = wav_of(FULL)
gain = 10 ** ((lufs(FILM, f0, 20) - lufs(fullw, f0, 20)) / 20)
n = int(round(LE * SR))
tick, mel = read_wav(wav_of(TICK)), read_wav(wav_of(MEL))
def seg(a):
    o = int(off * SR)
    out = np.zeros((n, 2), np.float32)
    part = a[o:o + n]
    out[: len(part)] = part
    return out


tick_raw, mel = tick, seg(mel) * gain
tt = np.arange(n) / SR
tick_t = [x - off for x in tp if 0 <= x - off < LE]
T1 = next(x for x in tick_t if x >= TP)  # pierwszy błysk pulsara w intro; wcześniej cisza
# Tykanie od samego początku nagrania (pierwsze uderzenie po ciszy), przesunięte tak, żeby to uderzenie wypadło na T1; siatka
# błysków ta sama (co P od pierwszego). Wcześniej brane od „off”, a w B0329 stopa brzmi 1,5 s przy odstępie 0,71 s: dźwięk
# wchodził w ogon poprzedniego uderzenia i pierwszy bit był podwójny i zniekształcony (autor, 28.12.2026).
if os.environ.get("TICK_OD_POCZATKU") == "1":  # przy długiej stopie (B0329); przy B0329 autor i tak słyszał „blachę”
    sh = int(round((T1 - tp[0]) * SR))
    tick = np.zeros((n, 2), np.float32)
    part = tick_raw[: max(0, n - sh)]
    tick[sh: sh + len(part)] = part
    tick *= gain
else:  # jak w intro filmów (B0626, autorowi pasowało): to samo miejsce nagrania co film
    tick = seg(tick_raw) * gain
# Surowy sygnał (Short „warstwa po warstwie”, autor 2.01.2027: „nie ma dźwięku, jak pulsar miga na początku”): w wolnych stacjach
# bez warstwy z samym błyskiem (B2255: stopa tylko na 2 z 4 błysków, „Impuls pulsara” gra tylko w szybkich) tykanie liczone tu,
# na prawdziwych czasach błysków, jak nagrania pulsarów z radioteleskopu: krótki klik z szumu i głuche uderzenie, pod nim cichy
# szum odbiornika. Od wejścia pierwszej warstwy ciszej (zostaje jako puls pod muzyką), szum gaśnie.
if ETAPY and ETAPY.get("sygnal"):
    rs = np.random.default_rng(3)
    sig = np.zeros(n)
    ln = int(0.09 * SR)
    u = np.arange(ln) / SR
    for x in tick_t:
        if x < T1 - 0.001 or x >= L:
            continue
        z = np.diff(rs.standard_normal(ln), prepend=0) * np.exp(-u / 0.006) * 0.5
        ph = 2 * np.pi * np.cumsum(55 + 110 * np.exp(-u / 0.012)) / SR
        th = np.sin(ph) * np.exp(-u / 0.03) * np.minimum(1, u / 0.0015)
        k = int(round(x * SR))
        sig[k:k + ln] += (z + th)[: max(0, n - k)]
    hiss = np.convolve(rs.standard_normal(n), np.ones(8) / 8, "same")
    hiss *= 0.02 / (np.sqrt(np.mean(hiss ** 2)) or 1)
    first = STAGE[min(w["od"] for w in WARSTWY)] if WARSTWY else L
    duck_ = np.clip((tt - first) / 0.3, 0, 1)
    sig = sig / (np.max(np.abs(sig)) or 1) * 0.75 * (1 - 0.55 * duck_)
    sig += hiss * np.clip((tt - (T1 - 0.2)) / 0.2, 0, 1) * (1 - np.clip((tt - first) / 1.5, 0, 1))
    tick = np.stack([sig, sig], 1).astype(np.float32)
env_in = np.clip((tt - (T1 - 0.025)) / 0.02, 0, 1)  # ogon wcześniejszego uderzenia wyciszony, zanim pulsar się pojawi
env_mel = np.clip((tt - T2) / 0.4, 0, 1)
music = tick * env_in[:, None] + mel * env_mel[:, None]
if ETAPY and os.environ.get("INTRO_BEAT"):
    beat = seg(read_wav(wav_of(os.environ["INTRO_BEAT"]))) * gain
    TBk = next(x for x in tick_t if x >= TB - 0.05)  # bit wchodzi na błysku
    music += beat * np.clip((tt - (TBk - 0.01)) / 0.01, 0, 1)[:, None]
    print(f"bit od {TBk:.2f} s")
if WARSTWY:  # warstwy wchodzą po kolei na początku swojego etapu (błysk taktu), łagodnie, bo trzymane nuty wchodzą w trakcie
    for k_, w in enumerate(WARSTWY):
        st_ = STAGE[w["od"]]
        lay = seg(read_wav(wav_of(os.path.join(os.environ["INTRO_WARSTWY"], f"w{k_}")))) * gain
        PB = ETAPY.get("podbicie")  # {"db": 6, "do": 3}: warstwy głośniej, dopóki nie wejdzie etap „do” (autor, 2.01.2027: same bębny
        # i melodia były o ok. 11 dB cichsze niż pełna muzyka); przy wejściu etapu „do” wracają do miksu stacji w 0,3 s
        if PB and w["od"] < PB["do"]:
            g_ = 10 ** (PB["db"] / 20)
            lay *= (1 + (g_ - 1) * (1 - np.clip((tt - (STAGE[PB["do"]] - 0.05)) / 0.3, 0, 1)))[:, None]
        music += lay * np.clip((tt - (st_ - 0.03)) / 0.03, 0, 1)[:, None]
        print(f"warstwa {w['solo']} od {st_:.2f} s")

# Stukanie przy każdym znaku: krótki szum (6 ms) z ostrym narastaniem, każdy trochę inny; przy nowej linii niżej i dłużej.
rng = np.random.default_rng(7)


def clicks_for(items, n):
    out = np.zeros(n)
    for lines, (a, b, _) in items:
        lines = typed_lines(lines)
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


clicks = clicks_for([(TEXTS[i][0], plan[i]) for i in range(len(TEXTS))], n)
ref = np.sqrt(np.mean(tick[int(T1 * SR):] ** 2)) or 0.05
act = clicks[np.abs(clicks) > 1e-6]
cscale = 0.32 * float(os.environ.get("KLIK", "1") or 1) * ref / (np.sqrt(np.mean(act ** 2)) if len(act) else 1)  # ok. −10 dB pod tykaniem; KLIK: mnożnik (Short, autor 28.12.2026: „głośniejsze pisanie”)
clicks *= cscale
intro_audio = music + np.stack([clicks, clicks], 1) * np.array([0.95, 1.0])
pk = float(np.max(np.abs(intro_audio))) or 1
if ETAPY and ETAPY.get("podbicie"):  # podbite etapy: szczyty miękko obcięte powyżej 0,84 zamiast ściszania całego intro
    a_ = np.abs(intro_audio)
    over = a_ > 0.84
    intro_audio[over] = np.sign(intro_audio[over]) * (0.84 + 0.16 * np.tanh((a_[over] - 0.84) / 0.16))
    print(f"podbicie: szczyt przed {20 * math.log10(pk):+.1f} dBFS, obcięte próbki {int(over.sum())}")
elif pk > 0.84:  # szczyt najwyżej −1,5 dBFS (próba 26.12.2026: +0,5 dBFS po wyrównaniu głośności)
    intro_audio *= 0.84 / pk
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
FOVW = math.radians(78)  # szerzej, bo przy obrocie kadr jest przybliżony o ok. 1,3 (widać ok. 64°)
fpx = (max(W, H) / 2) / math.tan(FOVW / 2)  # kąt na dłuższym boku (w pionie, w Shorcie, na wysokości)
S2 = 2  # niebo liczone dwa razy większe, żeby powolne przybliżanie było gładkie
base = Image.new("RGB", (W * S2, H * S2), (8, 8, 13))
dr = ImageDraw.Draw(base)
for _ in range(int(2600 * W * H / (1920 * 1080))):  # gęstość pyłu jak przy 1920×1080  # słabe tło jak w projekcie (pył drobnych gwiazd)
    x, y, a = rng.uniform(0, W * S2), rng.uniform(0, H * S2), rng.uniform(0.08, 0.32)
    r = rng.uniform(0.6, 1.3) * U * S2 / 2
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
    r = max(0.7, 2.6 - mag * 0.38) * U * S2 / 2
    col = (255, 244, 230) if bv > 0.6 else (230, 238, 255) if bv < 0.1 else (248, 248, 252)
    c = tuple(int(v * a) for v in col)
    dr.ellipse([px - r, py - r, px + r, py + r], fill=c)
    if mag < 2.5:
        R = r * 4
        dg.ellipse([px - R, py - R, px + R, py + R], fill=tuple(int(v * 0.25) for v in c))
def proj(raH, decD):  # rzut gnomoniczny wokół pulsara → piksele obrazu W×H (None za krawędzią sfery)
    ra, de = math.radians(raH * 15), math.radians(decD)
    cosc = math.sin(de0) * math.sin(de) + math.cos(de0) * math.cos(de) * math.cos(ra - ra0)
    if cosc < 0.2:
        return None
    x = math.cos(de) * math.sin(ra - ra0) / cosc
    y = (math.cos(de0) * math.sin(de) - math.sin(de0) * math.cos(de) * math.cos(ra - ra0)) / cosc
    return W / 2 - x * fpx, H / 2 - y * fpx


# Mapa nieba jak w aplikacji (autor, 26.12.2026: „w tle dać mapę nieba, żeby jeszcze bardziej podkreślić, o co chodzi”):
# linie gwiazdozbiorów jak na kuli (rgba(215,220,235,.13)). Drogę Mleczną i znaczniki innych stacji autor po podglądzie odrzucił
# („rozmazana i nie wygląda dobrze”, „innego pulsara bym nie pokazywał, bo rozprasza”); wersja z nimi w historii gita (594346d).
cons = Image.new("RGB", (W * S2, H * S2), (0, 0, 0))
dc = ImageDraw.Draw(cons)
for line in json.loads(s[: s.rindex("}") + 1])["lines"]:
    pp = [proj(ra, de) for ra, de in line]
    for a, b in zip(pp, pp[1:]):
        if a and b:
            dc.line([(a[0] * S2, a[1] * S2), (b[0] * S2, b[1] * S2)], fill=(int(215 * .16), int(220 * .16), int(235 * .16)), width=max(2, round(2 * U)))
base = np.asarray(base, np.float32) + np.asarray(cons, np.float32) \
    + np.asarray(glow.filter(ImageFilter.GaussianBlur(6 * U * S2)), np.float32)
base = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))

DOT = 2 * round(80 * U)  # bok warstwy punktu (160 przy 1080)
SS = 4  # punkt rysowany 4× większy i zmniejszany, żeby był gładki


# Punkt pulsara: rdzeń 13 px i poświata, błysk przy każdym tyknięciu. Rysowany 4× większy i zmniejszany (autor: punkt był w złej
# jakości; brzegi i poświata bez schodków).
def dot_layer(q):
    D = DOT * SS
    im = Image.new("L", (D, D), 0)
    d = ImageDraw.Draw(im)
    d.ellipse([D / 2 - 30 * U * SS, D / 2 - 30 * U * SS, D / 2 + 30 * U * SS, D / 2 + 30 * U * SS], fill=int(min(255, 70 * q)))
    im = im.filter(ImageFilter.GaussianBlur(14 * U * SS))
    d = ImageDraw.Draw(im)
    d.ellipse([D / 2 - 6.5 * U * SS, D / 2 - 6.5 * U * SS, D / 2 + 6.5 * U * SS, D / 2 + 6.5 * U * SS], fill=255)
    return im.filter(ImageFilter.GaussianBlur(0.8 * U * SS)).resize((DOT, DOT), Image.LANCZOS)


# Błysk na cały ekran jak w Marmurze (autor: „delikatne pulsowanie na cały ekran”): przy każdym tyknięciu cały obraz na chwilę
# lekko jaśnieje, a od pulsara rozchodzi się szeroka, słaba poświata.
ry, rx = np.mgrid[0:H, 0:W].astype(np.float32)
RADIAL = (np.exp(-(((rx - W / 2) ** 2 + (ry - H / 2 - PY) ** 2) / (620.0 * min(W, H) / 1080) ** 2)) * 16)[..., None] * np.array([1.0, 1.0, 1.06], np.float32)
# Poświata przed błyskiem (Figma „First”, plansza „Drum and bass from space”): miękka biała kula wokół pulsara, ok. 300 px promienia.
HALO = np.exp(-(((rx - W / 2) ** 2 + (ry - H / 2 - PY) ** 2) / (230.0 * min(W, H) / 1080) ** 2))[..., None] * np.array([1.0, 1.0, 1.03], np.float32)
del rx, ry

dot_cache = {}
font = ImageFont.truetype(FONT, round(22 * U))
adv = font.getlength("M") * 0.98  # tracking −2%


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
            d.text((40 * U + j * adv, y0 + li * LH), ch, font=font, fill=(255, 255, 255, int(255 * alpha)), anchor="lm")
    m = Image.new("L", img.size, 0)
    m.paste(layer.split()[3], (0, round(3 * U)))  # cień 3 px niżej, 30% czerni, rozmyty
    sh = Image.new("RGBA", img.size, (0, 0, 0, 0))
    sh.putalpha(m.point(lambda v: int(v * 0.3)).filter(ImageFilter.GaussianBlur(5 * U)))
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
ROT = 10.0  # stopni przez całe intro (autor: ruch „mógłby być szybszy”; wcześniej 4)
Z1 = 0.05  # o ile przybliża się niebo przez całe intro
if SHORT:
    ROT, Z1 = 16.0, 0.55  # 1,30 → 1,85: niebo wyraźnie najeżdża (S2 = 2, więc dalej ostre)
# Pył, przez który leci kamera (tylko w Shorcie): punkty w przestrzeni przed kamerą, rzut perspektywiczny, im bliżej, tym większe
# i jaśniejsze, z krótką smugą ruchu. Kamera leci stałą prędkością w stronę pulsara.
DN, DSPD = 700, 0.32


def new_dust():
    x, y, z = rng.uniform(-1.4, 1.4, DN), rng.uniform(-1.4, 1.4, DN), rng.uniform(0.08, 1.0, DN)
    if W >= H:
        y *= H / W
    else:
        x *= W / H
    return [x, y, z]


def sky_frame(t, span, dust, fadein, boost=0.0):
    """Niebo w chwili t z obrotem i przybliżeniem rozłożonym na span sekund, w Shorcie z pyłem (dust zmienia się w miejscu).
    boost 0–1: najazd na pulsar przed błyskiem w film (niebo przybliża się coraz szybciej, pył przyspiesza)."""
    # Niebo wolno obraca się wokół pulsara (autor: „ruch nieba wokół pulsara”) i przybliża; od 1,30, żeby przy obrocie
    # rogi kadru nie wychodziły poza niebo (1,30 > cos 10° + 16/9 · sin 10° = 1,294).
    z, th = (1.30 + Z1 * t / span) * (1 + 5 * boost ** 3), math.radians(ROT * t / span)
    k = 1 / z  # piksele nieba (S2) na piksel klatki S2
    a_, b_ = k * math.cos(th), k * math.sin(th)
    cx, cy = W * S2 / 2, H * S2 / 2
    oy = cy + PY * S2  # pulsar (środek nieba) w kadrze na tej wysokości
    fr = base.transform((W * S2, H * S2), Image.AFFINE, (a_, b_, cx - a_ * cx - b_ * oy, -b_, a_, cy + b_ * cx - a_ * oy), Image.BILINEAR)
    cy = oy
    if SHORT:
        dx, dy, dz = dust
        dd = ImageDraw.Draw(fr)
        z0 = dz.copy()
        dz -= DSPD * (1 + 14 * boost ** 2) / FPS
        back = dz < 0.06
        dz[back] += 0.94
        z0[back] = dz[back]
        fp_ = max(W, H) * S2 * 0.5
        for i in range(DN):
            x1, y1 = cx + dx[i] / dz[i] * fp_, cy + dy[i] / dz[i] * fp_
            if not (-40 < x1 < W * S2 + 40 and -40 < y1 < H * S2 + 40):
                continue
            x0, y0 = cx + dx[i] / z0[i] * fp_, cy + dy[i] / z0[i] * fp_
            near = 1 - dz[i]
            c = int(255 * min(1, 0.08 + near ** 2.2 * 0.85) * min(1, t / fadein if fadein else 1))
            wd = max(1, round((0.6 + 2.6 * near ** 3) * U * S2))
            dd.line([(x0, y0), (x1, y1)], fill=(c, c, int(min(255, c * 1.04))), width=wd)
    return fr


dust = new_dust()
NF = int(round(LE * FPS))
for f in range(NF):
    t = f / FPS
    # Najazd na pulsar (autor, 2.01.2027: „szybko lecimy w stronę pulsara, aż ekran jest biały na ułamek sekundy, jakby to był
    # jednocześnie zoom na pulsara i jego błysk, po czym szybko fejdujemy do muzyki”): ostatnie 0,8 s przed L.
    bo = min(1.0, max(0.0, (t - (L - 0.8)) / 0.8)) if ETAPY else 0.0
    fr = sky_frame(t, LE, dust, FADEIN, bo)
    fr = fr.resize((W, H), Image.BILINEAR)
    vis = 0 if t < T1 - 0.01 else min(1, (t - T1 + 0.01) / 0.12)  # pulsar pojawia się na pierwszym błysku
    last = max([x for x in tick_t if x <= t], default=-9)
    if vis > 0:
        q = round(1 + 1.6 * math.exp(-(t - last) / 0.12), 2)
        dl = dot_cache.setdefault(q, dot_layer(q))
        a = dl.point(lambda v: int(v * vis))
        yc = H // 2 + round(PY)
        fr.paste((255, 255, 255), (W // 2 - DOT // 2, yc - DOT // 2, W // 2 + DOT // 2, yc + DOT // 2), a)
    fr = fr.convert("RGBA")
    if not BEZ_TEKSTU:  # INTRO_BEZ_TEKSTU=1: plansze w bloku z Figmy dokłada tools/short_intro.py (jak zakończenie)
        for (lines, y0), (a0, b0, e0) in zip(TEXTS, plan):
            fr = text_at(fr, lines, y0, (a0, b0, e0), t)
    fade = min(1, t / FADEIN)
    pe = math.exp(-(t - last) / 0.18) * vis  # błysk na cały ekran
    arr = np.asarray(fr.convert("RGB"), np.float32) * (1 + 0.10 * pe) + RADIAL * pe
    if GLOW_OD is not None and vis > 0:  # poświata rośnie od początku etapu do najazdu, z każdym błyskiem lekko jaśnieje
        g = min(1.0, max(0.0, (t - STAGE[GLOW_OD]) / max(0.1, (L - 0.8) - STAGE[GLOW_OD])))
        if g > 0:
            arr = arr + HALO * (175 * g ** 1.6 + 45 * pe * g)
    if ETAPY:  # pulsar rozbłyska na cały ekran: poświata rośnie, obraz przechodzi w biel, z której wychodzi film
        w = min(1.0, max(0.0, (t - (L - 0.35)) / 0.35))
        if w > 0:
            arr = (arr + RADIAL * (w * 14)) * (1 - w ** 2) + 255 * w ** 2
    arr = arr * fade + rng.uniform(-0.6, 0.6, arr.shape[:2])[..., None]  # lekki szum, żeby ciemne przejścia nie robiły pasów
    enc.stdin.write(np.clip(arr + 0.5, 0, 255).astype(np.uint8).tobytes())
enc.stdin.close()
assert enc.wait() == 0

# ---------- Intro + film od pierwszego błysku ----------
# Jakość: film przechodzi tu drugi raz przez kompresję, więc CRF 18 i preset medium (26.12.2026 przy CRF 27 i „fast” autor widział
# artefakty w tle i przy napisach). PODGLAD=<s>: tylko tyle sekund filmu po intro (szybki podgląd, zanim skleimy całość).
# INTRO_ONLY=<plik.json>: samo intro bez doklejania filmu (Short z kilku stacji, tools/short_intro.py skleja dalej).
# OUTRO='["linia 1", "linia 2"]': zakończenie Shorta na tym samym niebie co początek intro (bez pulsara, bez obrotu), tekst
# wpisuje się jak w intro, na końcu obraz gaśnie do czerni, a pętla wraca do intro, które z czerni wychodzi (autor, 28.12.2026:
# „całość nijak się kończy, urywa się”).
outro = None
if os.environ.get("OUTRO"):
    olines = json.loads(os.environ["OUTRO"])
    opl = timing(olines, 1.2)  # dopiero po przenikaniu ze stacją (1 s), żeby nie nakładał się na informację (autor, 28.12.2026)
    opl = (opl[0], opl[1], opl[2] + float(os.environ.get("OUTRO_HOLD", "0")))  # OUTRO_HOLD: tekst dłużej do przeczytania (autor, 30.12.2026)
    LO = opl[2] + FADE + 0.9
    no = int(round(LO * SR))
    oc = clicks_for([(olines, opl)], no) * cscale
    oa = np.stack([oc, oc], 1) * np.array([0.95, 1.0])
    oaw = os.path.join(tmp, "outro.f32")
    oa.astype("<f4").tofile(oaw)
    outro = os.path.join(tmp, "outro.mp4")
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                            "-f", "f32le", "-ar", str(SR), "-ac", "2", "-i", oaw, "-c:v", "libx264", "-preset", "slow", "-crf", "10",
                            "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-shortest", outro], stdin=subprocess.PIPE)
    # Niebo w ruchu jak w intro (autor, 28.12.2026: „ostatnia plansza powinna być też animowana”): obrót i najazd w tym samym
    # tempie co w intro, w Shorcie z lecącym pyłem; zaczyna od kadru pierwszej klatki intro.
    odust = new_dust()
    for f in range(int(round(LO * FPS))):
        t = f / FPS
        sky = sky_frame(t, LE, odust, 0).resize((W, H), Image.BILINEAR)
        # OUTRO_BEZ_TEKSTU=1: samo niebo i pisanie w dźwięku; tekst w układzie bloku z Figmy dokłada tools/short_intro.py (autor, 31.12.2026)
        fr = sky.convert("RGBA") if os.environ.get("OUTRO_BEZ_TEKSTU") else text_at(sky.convert("RGBA"), olines, Y, opl, t)
        fade = min(1, (LO - t) / 0.5)
        arr = np.asarray(fr.convert("RGB"), np.float32) * fade + rng.uniform(-0.6, 0.6, (H, W))[..., None]
        enc.stdin.write(np.clip(arr + 0.5, 0, 255).astype(np.uint8).tobytes())
    enc.stdin.close()
    assert enc.wait() == 0
    print(f"zakończenie {LO:.2f} s")
if os.environ.get("INTRO_ONLY"):
    json.dump({"intro": iv, "f0": f0, "L": L, "ext": EXT, "outro": outro, "outro_plan": list(opl) if outro else None,
               "outro_len": LO if outro else None, "outro_lines": olines if outro else None, "cps": CPS, "fade": FADE,
               "intro_plan": [list(x) for x in plan], "intro_lines": [x[0] for x in TEXTS], "etapy_t": STAGE if ETAPY and ETAPY.get("takty") else None,
               "off": off, "full": FULL, "cscale": cscale, "klik_seed": 11},
              open(os.environ["INTRO_ONLY"], "w"))
    print(f"samo intro: {iv}, film od {f0:.3f} s")
    sys.exit(0)
cut = ["-t", os.environ["PODGLAD"]] if os.environ.get("PODGLAD") else []
run("ffmpeg", "-v", "error", "-y", "-i", iv, "-ss", f"{f0:.4f}", *cut, "-i", FILM, "-filter_complex",
    "[0:v]fps=30,format=yuv420p,setsar=1[v0];"
    "[1:v]fps=30,setpts=PTS-STARTPTS,format=yuv420p,setsar=1[v1];"
    "[0:a]aresample=48000,aformat=channel_layouts=stereo[a0];"
    "[1:a]aresample=48000,aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS[a1];"
    "[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][ac];[ac]alimiter=limit=0.89:attack=5:release=50:level=false[a]",
    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", os.environ.get("CRF", "18"),
    "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", OUT)
print(f"gotowe: {OUT}")
