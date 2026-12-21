# Stały dozór dźwięku transmisji (21.12.2026): każda przerwa ≥ 1 ms z godziną, a co 10 s stan wątku dźwięku Chrome.
#   liczy = ile % rdzenia zużył sam wątek, czeka = ile % czasu stał gotowy, ale bez procesora, steal = zabrane przez hosta.
# Na serwerze (działa po rozłączeniu): sudo systemd-run --unit=pfm-dozor -p User=pfm -p Nice=10 \
#   -E XDG_RUNTIME_DIR=/run/user/$(id -u pfm) python3 /home/pfm/pulsarfm/tools/dozor.py
# Podgląd: journalctl -u pfm-dozor -o cat | grep PRZERWA ; koniec: sudo systemctl stop pfm-dozor
import glob, subprocess, time
import numpy as np
SR, N = 48000, 4800
def watek():
    for c in glob.glob("/proc/[0-9]*/task/[0-9]*/comm"):
        try:
            if open(c).read().startswith(("AudioOutputDev", "Realtime Audio")):
                p = c[:-4] + "schedstat"
                if int(open(p).read().split()[0]) > 2e9: yield p
        except OSError: pass
def stan(ps):
    r = w = 0
    for p in ps:
        try: a = open(p).read().split(); r += int(a[0]); w += int(a[1])
        except OSError: return None
    return r / 1e9, w / 1e9, int(open("/proc/stat").readline().split()[8]) / 100
def teraz(): return time.strftime("%H:%M:%S")
while True:
    rec = subprocess.Popen(["parec", "-d", "pfm.monitor", f"--rate={SR}", "--channels=2", "--format=s16le", "--latency-msec=100"], stdout=subprocess.PIPE)
    cisza, blok, ile, suma = 0, 0, 0, 0.0
    ps = list(watek()); s0, t0 = stan(ps) if ps else None, time.time()
    while True:
        b = rec.stdout.read(N * 4)
        if len(b) < N * 4: break
        z = np.abs(np.frombuffer(b, "<i2").reshape(-1, 2)).max(1) <= 1
        i = 0; gr = np.flatnonzero(np.diff(np.r_[2, z.astype(int), 2]))
        for a, e in zip(gr[:-1], gr[1:]):
            if z[a]: cisza += e - a
            if not z[a] or e < N:
                if cisza >= 48: print(f"{teraz()} PRZERWA {cisza / 48:.0f} ms", flush=True); ile += 1; suma += cisza / 48
                cisza = 0
        blok += 1
        if blok % 100 == 0:
            s1, t1 = stan(ps) if ps else None, time.time()
            if s0 and s1:
                d = t1 - t0; print(f"{teraz()} liczy {100*(s1[0]-s0[0])/d:.1f}% czeka {100*(s1[1]-s0[1])/d:.1f}% steal {100*(s1[2]-s0[2])/d:.1f}% przerw razem {ile} ({suma:.0f} ms)", flush=True)
            else: ps = list(watek())
            s0, t0 = (stan(ps) if ps else None), t1
    rec.wait(); print(f"{teraz()} dźwięk zniknął (restart transmisji?), próbuję dalej", flush=True); time.sleep(5)
