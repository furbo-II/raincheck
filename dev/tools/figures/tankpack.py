# packs the spider tank for the game: assets/tank/tank.bin and pictures at 2048 px (computers) and 1024 px (phones)
import sys,os,json,pickle; import numpy as np, meshoptimizer as mo
from PIL import Image
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True); K=pickle.load(open(os.path.join(os.environ.get('FIG','.'),'dump/tank.pkl'),'rb')); head={}; P=[];N=[];T=[];I=[]; v0=i0=0
def lod(v,ix,r,e):
    if r==1: q=ix.copy()
    else: d=np.zeros_like(ix); n=mo.simplify(d,ix.copy(),v.copy(),target_index_count=int(len(ix)*r)//3*3,target_error=e,options=0); q=d[:n].copy()
    c=np.zeros_like(q); mo.optimize_vertex_cache(c,q,vertex_count=len(v)); return c
for q in K['parts']:
    v=(q['p'][q['m']]*4).astype(np.float32); ix=q['ix'].astype(np.uint32).ravel(); L=[]
    for r,e in ((1,0),(.36,.02),(.12,.06)): c=lod(v,ix,r,e); I.append(c.astype(np.uint16)); L.append([i0,len(c)]); i0+=len(c)
    P.append(np.round(v*8000).astype(np.int16)); N.append(np.round(q['n']*127).astype(np.int8)); T.append(np.clip(np.round(q['uv']*65535),0,65535).astype(np.uint16)); head[q['name']]=dict(v=[v0,len(v)],i=L); v0+=len(v); print(q['name'],len(v),[l[1]//3 for l in L])
arr=[np.concatenate(P).ravel(),np.concatenate(T).ravel(),np.concatenate(I),np.concatenate(N).ravel()]; off=[];o=0
for a in arr: off.append([o,len(a)]); o+=a.nbytes; o+=(-o)%4
h=json.dumps(dict(parts=head,off=off),separators=(',',':')).encode(); h+=b' '*((-len(h))%4)
with open(OUT+'/tank.bin','wb') as f:
    f.write(np.array([len(h)],np.uint32).tobytes()+h)
    for a in arr: b=a.tobytes(); f.write(b+b'\0'*((-len(b))%4))
u=lambda x:(np.clip(x,0,1)*255+.5).astype(np.uint8); F=len(K['A'])
for tag,s,g in(('l',F,80),('s',min(1024,F),74)):
    Image.fromarray(u(K['C'])).resize((s,s),Image.LANCZOS).save(f'{OUT}/{tag}.webp',quality=g,method=5); st=Image.new('L',(s,s*5))
    for j,c in enumerate([K['N'][...,0],K['N'][...,1],K['N'][...,2],K['N'][...,3],K['A']]): st.paste(Image.fromarray(u(c)).resize((s,s),Image.LANCZOS),(0,s*j))
    st.save(f'{OUT}/{tag}-n.webp',quality=g-6,method=5)
print({f:os.path.getsize(OUT+'/'+f)//1024 for f in sorted(os.listdir(OUT))})
