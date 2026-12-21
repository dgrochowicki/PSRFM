# Zgranie obrazu z dźwiękiem transmisji (21.12.2026). Zmierzyć po każdej zmianie bufora, próbkowania albo wejść ffmpeg.
# 1. Usługa z PFM_SYNC=1 (drop-in w /run/systemd/system/pfm-broadcast.service.d/): biały kwadrat w rogu na każdy błysk (stopę),
#    dziesiąty dłuższy, bo stopa się powtarza i łatwo pomylić się o cały takt. Po teście drop-in usunąć.
# 2. Od razu po starcie nagrać 50 s do /tmp/m.mkv (ffv1 + pcm_s16le) z tymi samymi wejściami co tools/broadcast.mjs, razem z -isync 0,
#    tylko obraz 16x16 od :99.0+8,8.
# 3. ffmpeg -i /tmp/m.mkv -map 0:v -pix_fmt gray -r 30 -f rawvideo /tmp/v.raw -map 0:a -af aresample=async=1:first_pts=0 -ac 1 -f s16le /tmp/a.raw
# Po ok. 20 s ma wyjść blisko 0 ms (21.12.2026: do 25 ms); dziesiąty błysk przy dziesiątej stopie. Różnicę dodać do BC_LAG.
import numpy as np
v=np.fromfile('/tmp/v.raw',np.uint8); v=v[:len(v)//256*256].reshape(-1,256).mean(1); a=np.fromfile('/tmp/a.raw','<i2').astype(float)/32768
on=[i for i in range(1,len(v)) if v[i]>128>=v[i-1]]; on=np.array(on)/30
F=np.fft.rfft(a); f=np.fft.rfftfreq(len(a),1/48000); F[(f<30)|(f>120)]=0; e=np.abs(np.fft.irfft(F,len(a)))[:len(a)//240*240].reshape(-1,240).max(1); r=np.maximum(0,np.diff(np.convolve(e,np.ones(4)/4,'same')))
P=1.292241; k0=np.flatnonzero(e>.1)[0]*.005; k=[]
t=k0
while t<len(r)*.005-.1:
    i=int(t/.005); w=r[max(0,i-24):i+24]; j=max(0,i-24)+w.argmax()
    if w.max()>.3*r.max()*.3: t=j*.005; k.append(t-.02)
    t+=P
k=np.array(k); d=[round(1000*(x-on[np.abs(on-x).argmin()])) for x in k]
print('pierwsza stopa',round(k0,2),'błyski do niej',[float(round(x,2)) for x in on if x<k0+2]); print('dźwięk minus najbliższy błysk ms',d)
off=[i/30 for i in range(1,len(v)) if v[i]<=128<v[i-1]]
for x in on:
    y=[o for o in off if o>x]
    if y and y[0]-x>.7: n=len(k)>9 and k[0]+9*P; print('DZIESIĄTY błysk',round(x,2),'dziesiąta stopa',round(n,2),'dźwięk po obrazie ms',round(1000*(n-x)))
