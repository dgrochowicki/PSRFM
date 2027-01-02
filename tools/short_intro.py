# Short na YouTube z intro (autor, 28.12.2026: „na podstawie intro … po wejściu melodii pokażemy informacje, jaki to pulsar, i kilka
# różnych”; „ma być dynamiczne, zachęcające, to Short”). Pion 1080×1920, ok. 45 s:
#   intro z tools/intro.py w pionie (hasło na ciszy, pulsar z bitem, melodia); niebo z pulsarem przenika się z pierwszą stacją, a
#   reszta jej muzyki wchodzi płynnie na tym samym bicie (autor: „po pierwszych nutach melodii jest ucięcie, a powinno być płynnie,
#   żeby oglądający zrozumiał cały kontekst”); dalej stacje twardym cięciem na błysk (obraz i dźwięk), każda z informacją po lewej
#   w miejscu napisów intro; ostatnia przygasa w zakończenie na tym samym niebie co początek intro, z tekstem (autor: „całość nijak
#   się kończy, urywa się”), i pętla wraca do intro.
# Wejście: <intro.json z intro.py (INTRO_ONLY, INTRO_EXT, OUTRO)> <font Regular.ttf> <wyjście.mp4> <katalog stacji 1> …
#   katalogi z tools/render.mjs (--size 1080x1920 --clean, te same dane), w kolejności z tools/short-intro.json; pierwszy to ten z intro.
import glob, json, os, subprocess, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

META, FONT, OUT, *DIRS = sys.argv[1:]
cfg = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "short-intro.json")))
meta = json.load(open(META))
ST = cfg["stacje"]
assert len(ST) == len(DIRS), "tyle katalogów, ile stacji"
SEG = float(cfg.get("sekundy", 7))
L, XF, OUTRO = meta["L"], meta["ext"], meta["outro"]  # XF: przenikanie intro → pierwsza stacja
# "bez_intro": true (Short „od najszybszego do najwolniejszego”, autor 29.12.2026: „odwrotnie, wówczas przykujemy uwagę, a na koniec
# wyjaśnimy, o co chodzi”): od razu pierwsza stacja, bez intro; odcinki z ciecie.json (render ze skrętem kamery).
BEZ = bool(cfg.get("bez_intro"))
if BEZ:
    XF = 0
XO = 1.0  # przenikanie ostatniej stacji w zakończenie; dźwięk gaśnie przez FO
FO = 1.4
W, H, FPS = 1080, 1920, 30
U = H / 1080  # jak w intro: wymiary z Figmy przy 1080 razy U


def video_of(d):
    f = [p for p in glob.glob(os.path.join(d, "*.mp4"))]
    assert len(f) == 1, f"{d}: {f}"
    return f[0]


def flashes(d):
    ev = json.load(open(os.path.join(d, "zdarzenia.json")))
    p = sorted(e[0] for e in ev if e[1] == "pulse")
    return p or sorted(e[0] for e in ev if e[1] in ("beat", "cut"))


# Odcinki: pierwsza stacja od pierwszego błysku filmu z intro (f0) i dłużej o przenikanie; kolejne od pierwszego błysku po 1 s;
# każdy kończy się na pierwszym błysku po swoim czasie, a tam wchodzi następna stacja na swoim błysku. Ostatnia dłużej o XO.
segs, n = [], len(ST)
for i, d in enumerate(DIRS):
    fl = flashes(d)
    a = meta["f0"] if i == 0 else next((x for x in fl if x >= 1.0), 1.0)  # J0437: bez bitu i bez cięć w zapisie, więc od 1 s
    want = float(ST[i].get("sekundy", SEG)) + (XF if i == 0 else 0) + (XO if i == n - 1 else 0)
    b = next((x for x in fl if x >= a + want), a + want)
    if b - (a + want) > 1.0:  # Vela: w zapisie co 64. błysk (5,7 s); prawdziwe błyski są co 0,09 s, więc tnie się po czasie
        b = a + want
    cf = os.path.join(d, "ciecie.json")  # render ze skrętem kamery (--skret-…) policzył odcinek sam i tam skręca kamera
    if os.path.exists(cf):
        c = json.load(open(cf))
        a, b = (a if i == 0 and not BEZ else c["a"]), c["b"]
    vd = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video_of(d)],
                              capture_output=True, text=True, check=True).stdout)
    # odcinek dłuższy niż render: obraz urywa się przed dźwiękiem i stoi ostatnia klatka (Short „odległość”, 30.12.2026)
    assert b <= vd - 0.05, f"{ST[i]['psr']}: odcinek do {b:.2f} s, a render ma {vd:.2f} s"
    segs.append((video_of(d), a, b))
    print(f"{ST[i]['psr']}: {a:.3f}–{b:.3f} s ({b - a:.2f} s)")

# Zaczepka (autor, 2.01.2027: „mocniejszy, atrakcyjniejszy początek, muzyka z wizualką, i po chwili się wyłącza i wyjaśniamy, co
# to było”): kilka sekund pełnej muzyki i obrazu pierwszej stacji od błysku „blysk” (B2255: 128 = powrót perkusji po przerwie),
# z tekstem na górze, potem twarde cięcie w ciszę intro. Kończy się na błysku.
ZA = cfg.get("zaczepka")
if ZA:
    fl0 = flashes(DIRS[0])
    za = fl0[int(ZA["blysk"])]
    zb = next(x for x in fl0 if x >= za + float(ZA.get("sekundy", 4)))
    vd0 = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video_of(DIRS[0])],
                               capture_output=True, text=True, check=True).stdout)
    assert zb <= vd0 - 0.05, f"zaczepka do {zb:.2f} s, a render ma {vd0:.2f} s"
    print(f"zaczepka: {za:.3f}–{zb:.3f} s ({zb - za:.2f} s)")

# Informacja po lewej (jak lewy blok na filmach: pierwsza linijka biała, reszta lekko szara), w miejscu napisów intro.
font = ImageFont.truetype(FONT, round(22 * U))
X, Y, LH = 40 * U, (729 - 3 * 29) * U, 29 * U
pngs = []
big = ImageFont.truetype(FONT.replace("Regular", "Medium"), round(float(cfg.get("rozmiar", 52)) * U))
UNIT = cfg.get("jednostka", "BPM")
# Pytanie na górze od pierwszej klatki (autor 29.12.2026 po danych Short_03: „pytanie na ekranie od pierwszej klatki”), tylko w
# pierwszym odcinku; dwie linijki, wyśrodkowane.
HOOK = cfg.get("pytanie", [])
hookF = ImageFont.truetype(FONT.replace("Regular", "Medium"), round(34 * U))
for i, st in enumerate(ST):
    im, sh = Image.new("RGBA", (W, H), (0, 0, 0, 0)), Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d, ds = ImageDraw.Draw(im), ImageDraw.Draw(sh)
    if "liczba" in st:  # tempo dużo, liczba razem z „BPM” jednym rozmiarem, po lewej jak informacja w innych Shortach, pod nim nazwa
        # (autor, 29.12.2026: „duża liczba nic nie mówi, a dopiero potem mamy malutkie BPM”, „wolę do lewej”)
        for t, f_, al, dy in [(f"{st['liczba']} {UNIT}", big, 255, 0), (st.get("podpis", ""), font, 215, 62 * U), (st.get("epoka", ""), font, 215, 62 * U + LH)]:
            d.text((X, Y + dy), t, font=f_, fill=(255, 255, 255, al), anchor="lm")
            ds.text((X, Y + dy + 3 * U), t, font=f_, fill=(0, 0, 0, 170), anchor="lm")
    for k, t in enumerate(st.get("info", [])):
        d.text((X, Y + k * LH), t, font=font, fill=(255, 255, 255, 255 if k == 0 else 215), anchor="lm")
        ds.text((X, Y + k * LH + 2 * U), t, font=font, fill=(0, 0, 0, 150), anchor="lm")
    if i == 0:
        for k, t in enumerate(HOOK):
            y = 330 * U + k * 50 * U
            ds.text((W / 2, y + 3 * U), t, font=hookF, fill=(0, 0, 0, 170), anchor="mm")
            d.text((W / 2, y), t, font=hookF, fill=(255, 255, 255, 255), anchor="mm")
    p = os.path.join(os.path.dirname(os.path.abspath(OUT)), f"info-{i}.png")
    Image.alpha_composite(sh.filter(ImageFilter.GaussianBlur(4 * U)), im).save(p)
    pngs.append(p)

ZPNG = None
if ZA:  # tekst zaczepki jak cienki napis na miniaturach (autor, 2.01.2027: „do lewej, cienki, jak robimy w miniaturach, a na dole
    # nazwa pulsara z danymi”): JetBrains Mono Light 74 px od x 72, y 250, co 100 px, z rozmytym cieniem; na dole blok: nazwa
    # (Medium 34) i dane (Regular 34, lekko szare), nad paskiem YouTube.
    im, sh = Image.new("RGBA", (W, H), (0, 0, 0, 0)), Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d, ds = ImageDraw.Draw(im), ImageDraw.Draw(sh)
    thin = ImageFont.truetype(FONT.replace("Regular", "Light"), 74)
    for k, t in enumerate(ZA.get("tekst", [])):
        ds.text((72, 250 + k * 100 + 3), t, font=thin, fill=(0, 0, 0, 190))
        d.text((72, 250 + k * 100), t, font=thin, fill=(255, 255, 255, 255))
    dm_, dr_ = ImageFont.truetype(FONT.replace("Regular", "Medium"), 34), ImageFont.truetype(FONT, 34)
    for k, t in enumerate(ZA.get("dane", [])):
        y = int(ZA.get("dane_y", 1420)) + k * 46
        ds.text((72, y + 3), t, font=dm_ if k == 0 else dr_, fill=(0, 0, 0, 170))
        d.text((72, y), t, font=dm_ if k == 0 else dr_, fill=(255, 255, 255, 230 if k == 0 else 204))
    ZPNG = os.path.join(os.path.dirname(os.path.abspath(OUT)), "zaczepka.png")
    Image.alpha_composite(sh.filter(ImageFilter.GaussianBlur(7)), im).save(ZPNG)

# Układ „odległość” (projekt autora z Figmy, ramka „First”, 30.12.2026, druga wersja; ramka 540×960, tu razy 2): blok po lewej od
# x 72, od y 1000; trzy pary: mały opis (34 px, biel 70–80%, „Distance” półgrubo) nad wartością: nazwa (Medium 34, 90%),
# odległość (Medium 94, 90%, jednostka w opisie), epoka (Medium 54, 90%); odstęp w parze 6, między parami 24, światło liter −2%.
# Pierwszy pulsar: pary piszą się po kolei na błysk (autor: „szybko pisać”); kolejne: opisy stoją, nazwa i epoka piszą się od
# nowa, a odległość odlicza się jak licznik od poprzedniej (autor, 30.12.2026). Każda stacja to sekwencja klatek PNG nad filmem.
# „blok” (Short DnB, autor 2.01.2027: „mamy już układy, więc trzymajmy się, nie twórzmy nowych”): ten sam blok, ale napisy są na
# niebie z intro (plansze z intro.py, INTRO_BEZ_TEKSTU) i w zakończeniu, a stacje bez napisów.
LAYOUT = cfg.get("uklad") in ("odleglosc", "blok")
SEQ = {}  # stacja → wzór plików klatek napisów
if LAYOUT:
    FM, FR = FONT.replace("Regular", "Medium"), FONT
    fts = {}
    def ft(path, size):
        return fts.setdefault((path, size), ImageFont.truetype(path, size))
    L34, M34, M94, M54 = ft(FR, 34), ft(FM, 34), ft(FM, 94), ft(FM, 54)
    def lh(f):
        a_, d_ = f.getmetrics()
        return a_ + d_
    def run(d, ds, x, y, parts, alpha, mul=1.0):  # parts: [(font, tekst)], litera po literze ze światłem −2%; mul: znikanie
        alpha = round(alpha * mul)
        for f, t in parts:
            for ch in t:
                ds.text((x, y + 3), ch, font=f, fill=(0, 0, 0, round(160 * mul)), anchor="la")
                d.text((x, y), ch, font=f, fill=(255, 255, 255, alpha), anchor="la")
                x += f.getlength(ch) - 0.02 * f.size
    def typed(parts, n):  # pierwsze n liter (z kursorem „_”, dopóki pisze)
        out, left = [], n
        total = sum(len(t) for _, t in parts)
        for f, t in parts:
            out.append((f, t[:max(0, left)])); left -= len(t)
        if 0 < n < total: out[-1] = (out[-1][0], out[-1][1] + "_")
        return out
    def draw(rows, mul=1.0):  # rows: [(etykieta, wartość) jako listy (font, tekst)] dla trzech par
        im, sh = Image.new("RGBA", (W, H), (0, 0, 0, 0)), Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d, ds = ImageDraw.Draw(im), ImageDraw.Draw(sh)
        y = 1000
        for g, (lab, val, la, vf) in enumerate(rows):
            run(d, ds, 72, y, lab, la, mul); y += lh(L34) + 6
            run(d, ds, 72, y, val, 230, mul); y += lh(vf) + 24
        box = (0, 900, W, 1800)
        sh.paste(sh.crop(box).filter(ImageFilter.GaussianBlur(7)), box[:2])
        return Image.alpha_composite(sh, im)
    def cnt(x):
        return f"{int(round(x)):,}"
    CPS = 1 / 0.028  # liter na sekundę przy pisaniu
    dirp = os.path.dirname(os.path.abspath(OUT))
    prev = None
    for i, st in enumerate(ST if cfg.get("uklad") == "odleglosc" else []):
        v, a_, b_ = segs[i]; dur = b_ - a_
        fdir = os.path.join(dirp, f"napisy-{i}"); os.makedirs(fdir, exist_ok=True)
        dist = float(st["liczba"].replace(",", ""))
        labs = [[(L34, "This is a pulsar" if i == 0 else "")], [(M34, "Distance"), (L34, " from Earth (light years)")], [(L34, "Its signal left")]]
        vals = [[(M34, st["podpis"])], [(M94, st["liczba"])], [(M54, st["epoka"])]]
        las, vfs = [179, 204, 204], [M34, M94, M54]
        if i == 0:
            fl = [x - a_ for x in flashes(DIRS[0])]
            starts = [0.0] + [next((x for x in fl if x >= w - 0.05), w) for w in (1.8, 3.6)]
        last_png, last_key = None, None
        for f in range(int(dur * FPS) + 3):
            t = f / FPS
            rows = []
            for g in range(3):
                if i == 0:
                    tt = t - starts[g]
                    nl = sum(len(x) for _, x in labs[g])
                    if tt < 0: rows.append(([], [], las[g], vfs[g])); continue
                    k = int(tt * CPS)
                    rows.append((typed(labs[g], k), typed(vals[g], k - nl), las[g], vfs[g]))
                else:
                    if g == 1:  # licznik: od poprzedniej odległości do tej w 0,8 s, zwalnia pod koniec
                        u = min(1, t / 0.8); e = 1 - (1 - u) ** 3
                        rows.append((labs[g], [(M94, cnt(prev + (dist - prev) * e))], las[g], vfs[g]))
                    else:
                        rows.append((labs[g], typed(vals[g], int(t * CPS)), las[g], vfs[g]))
            key = repr([(r[0], r[1]) for r in rows])
            q = os.path.join(fdir, f"{f:05d}.png")
            if key == last_key: os.link(last_png, q)
            else:
                draw(rows).save(q, compress_level=1); last_png, last_key = q, key
        SEQ[i] = os.path.join(fdir, "%05d.png")
        prev = dist
        print(f"napisy {st['psr']}: {int(dur * FPS) + 3} klatek")

    # Zakończenie w tym samym bloku (autor, 31.12.2026: „napisy końcowe jak blok z Figmy”): „koniec” to pary opis i wartość
    # (opis 34 px, wartość Medium 54), piszą się w tym samym czasie co pisanie w dźwięku zakończenia z intro.py (OUTRO_BEZ_TEKSTU),
    # potem znikają jak tam (FADE), a na końcu gaśnie całe niebo.
    OSEQ = None
    if meta.get("outro_plan"):
        a0, b0, e0 = meta["outro_plan"]
        LO, OL, OCPS, OF = meta["outro_len"], meta["outro_lines"], meta["cps"], meta["fade"]
        assert len(OL) % 2 == 0, "koniec w układzie „odległość”: pary opis i wartość"
        st0 = [sum(len(x) + 1 for x in OL[:j]) for j in range(len(OL))]  # indeks pierwszej litery linijki (\n liczy się jak w dźwięku)
        fdir = os.path.join(dirp, "napisy-koniec"); os.makedirs(fdir, exist_ok=True)
        last_png, last_key = None, None
        for f in range(int(LO * FPS) + 3):
            t = f / FPS
            k = int((t - a0) * OCPS) if t >= a0 else -1
            mul = 0.0 if t < a0 else 1.0 if t <= e0 else max(0.0, 1 - (t - e0) / OF)
            lines = []
            for j, x in enumerate(OL):
                nshow = max(0, min(len(x), k - st0[j]))
                lines.append(x[:nshow] + ("_" if 0 <= k - st0[j] < len(x) else ""))
            rows = [([(L34, lines[j])], [(M54, lines[j + 1])], 204, M54) for j in range(0, len(OL), 2)]
            key = repr((lines, round(mul, 3)))
            q = os.path.join(fdir, f"{f:05d}.png")
            if key == last_key: os.link(last_png, q)
            else:
                draw(rows, mul).save(q, compress_level=1); last_png, last_key = q, key
        OSEQ = os.path.join(fdir, "%05d.png")
        print(f"napisy zakończenia: {int(LO * FPS) + 3} klatek")

    # Plansze intro w bloku (układ „blok”): każda plansza to pary opis i wartość, pisane w czasie pisania w dźwięku intro, potem
    # znikają przed następnym etapem. „rozmiary” w etapach: wielkość wartości w każdej parze (jak w Short_04: nazwa 34, liczba 94).
    ISEQ = None
    if cfg.get("uklad") == "blok" and meta.get("intro_plan"):
        IP, IL, ICPS, IFD = meta["intro_plan"], meta["intro_lines"], meta["cps"], meta["fade"]
        SZ = cfg.get("etapy", {}).get("rozmiary", [])
        def lab_parts(x):  # „Distance” półgrubo jak w Short_04
            return [(M34, "Distance"), (L34, x[8:])] if x.startswith("Distance") else [(L34, x)]
        fdir = os.path.join(dirp, "napisy-intro"); os.makedirs(fdir, exist_ok=True)
        last_png, last_key = None, None
        for f in range(int(L * FPS) + 3):
            t = f / FPS
            rows, key = [], None
            for k, (a0, b0, e0) in enumerate(IP):
                if not (a0 <= t < e0 + IFD):
                    continue
                ln_ = IL[k]
                assert len(ln_) % 2 == 0, "plansze w bloku: pary opis i wartość"
                st0 = [sum(len(x) + 1 for x in ln_[:j]) for j in range(len(ln_))]
                c = int((t - a0) * ICPS)
                mul = 1.0 if t <= e0 else max(0.0, 1 - (t - e0) / IFD)
                sz = SZ[k] if k < len(SZ) else [54] * (len(ln_) // 2)
                for j in range(0, len(ln_), 2):
                    vf = ft(FM, sz[j // 2])
                    rows.append((typed(lab_parts(ln_[j]), c - st0[j]), typed([(vf, ln_[j + 1])], c - st0[j + 1]), 179 if k == 0 and j == 0 else 204, vf))
                key = repr((k, c if t <= b0 + 0.1 else -1, round(mul, 3)))
            q = os.path.join(fdir, f"{f:05d}.png")
            if key == last_key and last_png: os.link(last_png, q)
            else:
                (draw(rows, mul) if rows else Image.new("RGBA", (W, H), (0, 0, 0, 0))).save(q, compress_level=1); last_png, last_key = q, key
        ISEQ = os.path.join(fdir, "%05d.png")
        print(f"napisy intro: {int(L * FPS) + 3} klatek")

# Rozmyty błysk (autor 30.12.2026: „jak odległość przekłada się na muzykę”): im dalej pulsar, tym więcej gazu między gwiazdami
# i tym bardziej błysk rozciąga się w opadający ton: f(t) = 2000/√(1/1,96 + t/K) Hz, K = 4,15 ms × DM (pasmo 1,4 → 0,4 GHz
# przeniesione na 2800 → 800 Hz), faza to całka z f. Raz na początku odcinka (cięcie jest na błysku), z krótkim echem.
SWEEP_GAIN = float(cfg.get("blysk", 0.22))


def sweep(dm, dur):
    K = 4.15e-3 * float(dm)
    span = K * (1 / 0.16 - 1 / 1.96)
    e = (f"{SWEEP_GAIN}*sin(2*PI*4000*{K:.6f}*(sqrt(0.5102+t/{K:.6f})-0.71429))*exp(-2.5*t/{span:.4f})"
         f"*min(1\\,t/0.002)*lt(t\\,{span:.4f})")
    return (f"aevalsrc=exprs={e}|{e}:s=48000:d={dur:.4f},aformat=channel_layouts=stereo,"
            f"aecho=0.8:0.6:140|230:0.3|0.2")


args = ["ffmpeg", "-v", "error", "-y", "-i", meta["intro"]]
for v, a, b in segs:
    args += ["-i", v]
args += ["-i", OUTRO]
io = n + 1
for i_, p in enumerate(pngs):
    args += (["-framerate", str(FPS), "-i", SEQ[i_]] if i_ in SEQ else ["-loop", "1", "-i", p])
EXTRA = {}
OIN = None
if LAYOUT and OSEQ:
    OIN = io + 1 + len(pngs)
    args += ["-framerate", str(FPS), "-i", OSEQ]
IIN = None
if LAYOUT and ISEQ:
    IIN = len([a for a in args if a == "-i"])
    args += ["-framerate", str(FPS), "-i", ISEQ]
ZIN = None
if ZA:
    ZIN = len([a for a in args if a == "-i"])
    args += ["-i", video_of(DIRS[0]), "-loop", "1", "-i", ZPNG]
V = "fps=30,format=yuv420p,setsar=1,settb=AVTB"
A = "aresample=48000,aformat=channel_layouts=stereo"
fc = [f"[0:v]{V},split[ia][ib]", f"[ia]trim=end={L:.4f},setpts=PTS-STARTPTS[v0]" if IIN is None else
      f"[ia]trim=end={L:.4f},setpts=PTS-STARTPTS[v0p];[{IIN}:v]format=rgba[itx];[v0p][itx]overlay=0:0:shortest=1,{V}[v0]",
      f"[ib]trim=start={L:.4f},setpts=PTS-STARTPTS,format=yuva420p,fade=t=out:st=0:d={XF:.3f}:alpha=1[itail]",
      f"[0:a]{A},asplit[aa][ab]", f"[aa]atrim=end={L:.4f},asetpts=PTS-STARTPTS[{'a0p' if ZA and ZA.get('przyduszenie') else 'a0'}]",
      f"[ab]atrim=start={L:.4f},asetpts=PTS-STARTPTS,afade=t=out:d={XF:.3f}[atail]"]
if BEZ:  # intro nieużywane (wejście 0 zostaje tylko dla numeracji)
    fc = []
for i, (v, a, b) in enumerate(segs):
    k, dur = i + 1, b - a
    first, last = i == 0 and not BEZ, i == n - 1
    fc.append(f"[{k}:v]trim=start={a:.4f}:end={b:.4f},setpts=PTS-STARTPTS,{V}[s{k}]")
    fc.append(f"[{io + 1 + i}:v]trim=duration={dur:.4f},format=rgba[i{k}]")
    if first:  # niebo z pulsarem gaśnie nad stacją, informacja dopiero po przenikaniu
        fc.append(f"[s{k}][itail]overlay=0:0:eof_action=pass[s{k}x]")
        fc.append(f"[s{k}x][i{k}]overlay=0:0:shortest=1:enable='gte(t,{XF:.3f})',{V}[v{k}]")
    elif last:  # informacja gaśnie przed przenikaniem w zakończenie, żeby nie nakładała się na jego tekst
        # układ „odległość”: napisy ostatniego pulsara zostają do przenikania w zakończenie (autor, 30.12.2026: „za krótko”)
        fo = (dur - XO, XO * 0.6) if LAYOUT else (dur - XO - 0.4, 0.4)
        fc.append(f"[i{k}]fade=t=out:st={fo[0]:.4f}:d={fo[1]:.3f}:alpha=1[i{k}f]")
        fc.append(f"[s{k}][i{k}f]overlay=0:0:shortest=1,{V}[v{k}]")
    elif i in EXTRA:
        cur = f"[s{k}][i{k}]overlay=0:0:shortest=1"
        for j, (inp, t0) in enumerate(EXTRA[i]):
            fc.append(f"{cur}[s{k}e{j}]")
            fc.append(f"[{inp}:v]trim=duration={dur:.4f},format=rgba[i{k}e{j}]")
            cur = f"[s{k}e{j}][i{k}e{j}]overlay=0:0:shortest=1:enable='gte(t,{t0:.3f})'"
        fc.append(f"{cur},{V}[v{k}]")
    else:
        fc.append(f"[s{k}][i{k}]overlay=0:0:shortest=1,{V}[v{k}]")
    at = f"[{k}:a]atrim=start={a:.4f}:end={b:.4f},asetpts=PTS-STARTPTS,{A}"
    if "dm" in ST[i]:  # błysk po podróży: ton opada 2800 → 800 Hz w czasie z prawdziwej dyspersji (jak impuls w Dubie, bez przycięcia)
        at = f"{at}[r{k}];{sweep(ST[i]['dm'], dur)}[w{k}];[r{k}][w{k}]amix=inputs=2:normalize=0:duration=first"
    if first:  # reszta muzyki wchodzi płynnie pod tykaniem i melodią z intro
        fc.append(f"{at},afade=t=in:d={XF:.3f},afade=t=out:st={dur - 0.004:.4f}:d=0.004[x{k}]")
        fc.append(f"[x{k}][atail]amix=inputs=2:normalize=0:duration=first[a{k}]")
    elif last:
        fc.append(f"{at},afade=t=in:d=0.004,afade=t=out:st={dur - FO:.4f}:d={FO:.3f}[a{k}]")
    else:
        fc.append(f"{at},afade=t=in:d=0.004,afade=t=out:st={dur - 0.004:.4f}:d=0.004[a{k}]")
lastk, ldur = n, segs[-1][2] - segs[-1][1]
if OIN is not None:  # napisy zakończenia w bloku nad niebem z intro.py
    fc.append(f"[{io}:v]{V}[ob]")
    fc.append(f"[{OIN}:v]format=rgba[ot]")
    fc.append(f"[ob][ot]overlay=0:0:shortest=1,{V}[ov]")
else:
    fc.append(f"[{io}:v]{V}[ov]")
fc.append(f"[v{lastk}][ov]xfade=transition=fade:duration={XO}:offset={ldur - XO:.4f}[vend]")
fc.append(f"[{io}:a]{A}[oa]")
fc.append(f"[a{lastk}][oa]acrossfade=d={XO}:c1=nofade:c2=nofade[aend]")
ks = list(range(1, n) if BEZ else range(n))
if ZA:
    zd = zb - za
    fc.append(f"[{ZIN}:v]trim=start={za:.4f}:end={zb:.4f},setpts=PTS-STARTPTS,{V}[zs]")
    fc.append(f"[{ZIN + 1}:v]trim=duration={zd:.4f},format=rgba[zt]")
    fc.append(f"[zs][zt]overlay=0:0:shortest=1,{V}[vz]")
    PD = ZA.get("przyduszenie")
    fc.append(f"[{ZIN}:a]asplit[zA][zB]")
    fc.append(f"[zA]atrim=start={za:.4f}:end={zb:.4f},asetpts=PTS-STARTPTS,{A},afade=t=in:d=0.004" + ("[az]" if PD else f",afade=t=out:st={zd - 0.03:.4f}:d=0.03[az]"))
    if PD:  # przyduszenie (autor, 2.01.2027: „nie całkowite odcięcie, by było gdzieś głęboko w tle cicho, jakby ktoś wyciął na mikserze”):
        # muzyka gra dalej pod surowym sygnałem przez dolnoprzepustowy i ciszej, a gaśnie, gdy wchodzi pierwsza warstwa
        ET = meta.get("etapy_t") or [0, 4.0]
        mend = ET[1] + 1.6
        fc.append(f"[zB]atrim=start={zb:.4f}:end={zb + mend:.4f},asetpts=PTS-STARTPTS,{A},lowpass=f={PD.get('hz', 350)},lowpass=f={PD.get('hz', 350)},"
                  f"volume={PD.get('db', -14)}dB,afade=t=out:st={ET[1] - 0.2:.4f}:d=1.6[mu]")
        fc.append("[a0p][mu]amix=inputs=2:normalize=0:duration=first[a0]")
    else:
        fc.append("[zB]anullsink")
    ks = ["z"] + ks
fc.append("".join(f"[v{k}][a{k}]" for k in ks) + f"[vend][aend]concat=n={len(ks) + 1}:v=1:a=1[v][ac]")
fc.append("[ac]alimiter=limit=0.72:attack=5:release=50:level=false[a]")  # 0,84 dało +0,3 dBFS (Short „odległość”, 30.12.2026)  # 0,89 dawało przy twardych cięciach +0,2 dBFS po AAC (29.12.2026)
args += ["-filter_complex", ";".join(fc), "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "slow",
         "-crf", os.environ.get("CRF", "18"), "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", OUT]
subprocess.run(args, check=True)
print("gotowe:", OUT)
