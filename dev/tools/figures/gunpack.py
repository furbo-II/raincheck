# packs the weapons for the game: assets/guns/guns.bin and one picture set per weapon, 1024 px (computers) and 512 px (phones)
import sys,os,json,pickle; import numpy as np, meshoptimizer as mo
from PIL import Image
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True); P=[];N=[];T=[];J=[];I=[]; v0=i0=0; guns=[]; u=lambda x:(np.clip(x,0,1)*255+.5).astype(np.uint8)
for g in range(4):
    K=pickle.load(open(os.path.join(os.environ.get('FIG','.'),'dump/gun%d.pkl'%g),'rb')); a=v0; L=[[],[]]; b=0
    for q in K['parts']:
        v=(q['p'][q['m']]/2).astype(np.float32); ix=q['ix'].astype(np.uint32).ravel(); P.append(np.round(v*24000).astype(np.int16)); n=np.round(np.nan_to_num(q['n'])*127).astype(np.int8); N.append(np.concatenate([n,n[:,:1]*0],1)); T.append(np.clip(np.round(q['uv']*65535),0,65535).astype(np.uint16)); J.append(np.full(len(v),q['bone'],np.uint8))
        d=np.zeros_like(ix); k=mo.simplify(d,ix.copy(),v.copy(),target_index_count=len(ix)//2//3*3,target_error=.01,options=0)
        for l,x in enumerate((ix,d[:k].copy())): c=np.zeros_like(x); mo.optimize_vertex_cache(c,x,vertex_count=len(v)); L[l].append(c+b)
        b+=len(v)
    v0+=b; R=[]
    for l in L: x=np.concatenate(l).astype(np.uint16); I.append(x); R.append([i0,len(x)]); i0+=len(x)
    guns.append(dict(v=[a,b],i=R)); print(g,b,[r[1]//3 for r in R]); F=len(K['A'])
    for tag,s,c in(('l',1024,76),('s',512,72)):
        im=lambda x: Image.fromarray(u(np.nan_to_num(x))).resize((s,s),Image.LANCZOS); im(K['C']).save(f'{OUT}/{tag}-{g}.webp',quality=c,method=5); st=Image.new('L',(s,s*5))
        for j,ch in enumerate([K['N'][...,0],K['N'][...,1],K['N'][...,2],K['N'][...,3],K['A']]): st.paste(im(ch),(0,s*j))
        st.save(f'{OUT}/{tag}-{g}-n.webp',quality=c-22,method=5)
A=[np.concatenate(P).ravel(),np.concatenate(T).ravel(),np.concatenate(I),np.concatenate(N).ravel(),np.concatenate(J)]; off=[];o=0
for a in A: off.append([o,len(a)]); o+=a.nbytes; o+=(-o)%4
h=json.dumps(dict(guns=guns,off=off),separators=(',',':')).encode(); h+=b' '*((-len(h))%4)
with open(OUT+'/guns.bin','wb') as f:
    f.write(np.array([len(h)],np.uint32).tobytes()+h)
    for a in A: b=a.tobytes(); f.write(b+b'\0'*((-len(b))%4))
print(sum(os.path.getsize(OUT+'/'+f) for f in os.listdir(OUT) if f[0] in 'lg')//1024,'KB computers')
