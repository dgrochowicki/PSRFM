# Dziury i trzaski w dźwięku transmisji (21.12.2026). Głośność i spóźnione kroki ich nie pokazują.
#   na serwerze jako pfm, w czasie nadawania:
#   XDG_RUNTIME_DIR=/run/user/$(id -u) timeout 300 parec -d pfm.monitor --rate=48000 --channels=2 --format=s16le > /tmp/l.raw
#   nice -n 19 python3 tools/dziury.py /tmp/l.raw      (potrzebny python3-numpy) → oba liczniki mają być 0
import sys, numpy as np
x=np.fromfile(sys.argv[1],dtype='<i2').reshape(-1,2).astype(float)/32768
sr=48000; n=len(x); print(sys.argv[1],'s:',round(n/sr,1),'rms dB',round(20*np.log10(np.sqrt((x**2).mean())+1e-9),1))
z=(np.abs(x).max(1)<=1/32768).astype(int)
d=np.diff(np.r_[0,z,0]); a=np.where(d==1)[0]; b=np.where(d==-1)[0]
L=b-a; k=L>=48
print('dziury ciszy >=1 ms:',k.sum(),'suma ms',round(L[k].sum()/48,1),'dlugosci ms',[round(v/48,1) for v in L[k][:15]],'czas s',[round(v/sr,2) for v in a[k][:15]])
m=x.mean(1); e=np.abs(np.diff(m,3))
w=2400; q=len(e)//w; f=e[:q*w].reshape(q,w); loc=np.median(f,1)+1e-5
pk=f.max(1); r=pk/loc; hit=(r>25)&(pk>0.01)
print('okna 50 ms z ostrym skokiem:',hit.sum(),'z',q,'czas s',[round(i*w/sr,2) for i in np.where(hit)[0][:20]])
