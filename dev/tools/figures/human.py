# people: bodies, heads and headgear from Microsoft Rocketbox (MIT), all on one skeleton
import numpy as np, os
from PIL import Image, ImageFilter
from figlib import *
AV=WORK+'/microsoft-rocketbox/Assets/Avatars/'
WHERE={'Police_Male_02':('Professions','m158'),'Male_Adult_04':('Adults','m006'),'Military_Male_03':('Professions','sm004'),'Police_Male_06':('Professions','m175'),'Male_Adult_11':('Adults','m001'),'Male_Adult_17':('Adults','m022')}
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
# ---- hands: fingers are set into a grip once and then belong to the hand
def grip(d,B,side,curl,thumb):
    M={}; P=lambda n: C@d['rest'][B.index(f'Bip01 {side} {n}')][:3,3]; R0=lambda n: d['rest'][B.index(f'Bip01 {side} {n}')]
    base=[P('Finger1'),P('Finger2'),P('Finger3'),P('Finger4')]; lat=base[0]-base[3]; lat/=np.linalg.norm(lat); wrist=P('Hand'); mid=(base[1]+base[2])/2; fwd=mid-wrist; fwd-=lat*(fwd@lat); fwd/=np.linalg.norm(fwd)
    s=0
    for f in '1234': a,b,c=P('Finger'+f),P('Finger'+f+'1'),P('Finger'+f+'2'); s+=np.cross(b-a,c-b)@lat
    ax=lat*np.sign(s) # turning about this axis closes the fist
    palm=np.cross(ax,fwd) # points out of the palm
    for k,f in enumerate('1234'):
        a,b,c=P('Finger'+f),P('Finger'+f+'1'),P('Finger'+f+'2'); d0=(b-a)/np.linalg.norm(b-a); A=ax-d0*(ax@d0); A/=np.linalg.norm(A); q=[np.radians(x) for x in curl[k]]
        R=axis(A,q[0]); T=np.eye(4); T[:3,:3]=R; T[:3,3]=a-R@a; M['Finger'+f]=T
        R1=axis(A,q[1]); T1=np.eye(4); T1[:3,:3]=R1; T1[:3,3]=b-R1@b; T1=T@T1; M['Finger'+f+'1']=T1
        R2=axis(A,q[2]); T2=np.eye(4); T2[:3,:3]=R2; T2[:3,3]=c-R2@c; M['Finger'+f+'2']=T1@T2
    a,b,c=P('Finger0'),P('Finger01'),P('Finger02'); (ya,yp),t1,t2=thumb; R=axis(fwd,np.radians(ya)*np.sign(s)*(1 if side=='L' else 1))@axis(palm,np.radians(yp)*np.sign(s)); T=np.eye(4); T[:3,:3]=R; T[:3,3]=a-R@a; M['Finger0']=T
    A=np.cross(b-a,palm); A/=np.linalg.norm(A); R1=axis(A,np.radians(t1)); T1=np.eye(4); T1[:3,:3]=R1; T1[:3,3]=b-R1@b; M['Finger01']=T@T1; R2=axis(A,np.radians(t2)); T2=np.eye(4); T2[:3,:3]=R2; T2[:3,3]=c-R2@c; M['Finger02']=T@T1@T2
    return {f'Bip01 {side} {k}':v for k,v in M.items()},dict(wrist=wrist,fwd=fwd,lat=lat,palm=palm,mid=mid)
CURL={'R':([[38,40,25],[62,72,45],[66,74,48],[70,72,48]],((30,-10),25,30)),'L':([[52,46,28],[54,50,30],[56,52,32],[58,54,34]],((10,-15),10,10))}
FRAME={}
def avatar(name):
    d=np.load(f'{WORK}/dump/{name}.npz',allow_pickle=True); B=list(d['bones']); par=d['parent']; mp=np.zeros(len(B),int); inv={'Bip01 '+v:IX[k] for k,v in RB.items()}
    for i,b in enumerate(B):
        j=i
        while B[j] not in inv: j=par[j]
        mp[i]=inv[B[j]]
    co=d['m0_co']@C.T; W=d['m0_w'].astype(float); W/=W.sum(1,keepdims=True); nv=len(co); T=np.tile(np.eye(4),(len(B),1,1))
    for s in 'LR':
        M,f=grip(d,B,s,*CURL[s]); FRAME[s]=f
        for k,v in M.items(): T[B.index(k)]=v
    BT=np.einsum('vb,bij->vij',W,T); co2=np.einsum('vij,vj->vi',BT[:,:3,:3],co)+BT[:,:3,3]
    w=np.zeros((nv,NB)); 
    for i in range(len(B)): w[:,mp[i]]+=W[:,i]
    # forearms and upper arms twist along their length
    for s in 'LR':
        a,b=BIND[IX['fore'+s]],BIND[IX['hand'+s]]; t=np.clip(((co2-a)@(b-a))/((b-a)@(b-a)),0,1); k=sm(.10,.92,t); f=w[:,IX['fore'+s]].copy(); w[:,IX['fore'+s]]=f*(1-k); w[:,IX['twFore'+s]]=f*k
        a,b=BIND[IX['upper'+s]],BIND[IX['fore'+s]]; t=np.clip(((co2-a)@(b-a))/((b-a)@(b-a)),0,1); k=1-sm(.05,.70,t); f=w[:,IX['upper'+s]].copy(); w[:,IX['upper'+s]]=f*(1-k); w[:,IX['twUp'+s]]=f*k
    lv=d['m0_lv']; ln=np.einsum('lij,lj->li',BT[lv][:,:3,:3],d['m0_ln']@C.T); uv=d['m0_uv'].astype(float).copy(); uv[:,1]=1-uv[:,1]
    return dict(co=co2,w=w,lv=lv,ln=ln,uv=uv,tri=d['m0_tri'],tm=d['m0_tm'],mats=[m.split('_',1)[1] for m in d['m0_mat']])
def top4(w):
    i=np.argsort(-w,axis=1)[:,:4]; v=np.take_along_axis(w,i,1); v/=v.sum(1,keepdims=True); q=np.round(v*255).astype(int); q[:,0]+=255-q.sum(1); return i.astype(np.uint8),q.astype(np.uint8)
def piece(a,parts,keep=None):
    """parts: material -> (layer, u offset, v offset, u scale, v scale)"""
    K={}; P=[];N=[];U=[];L=[];W=[];T=[]
    for m,(layer,ou,ov,su,sv) in parts.items():
        sel=np.where(a['tm']==a['mats'].index(m))[0]
        for t in sel:
            ls=a['tri'][t]
            if keep is not None and not keep(m,a['uv'][ls].mean(0),a['co'][a['lv'][ls]].mean(0)): continue
            r=[]
            for l in ls:
                u=a['uv'][l]; n=a['ln'][l]; v=a['lv'][l]; k=(v,layer,round(u[0],5),round(u[1],5),*(n*24).round().astype(int))
                if k not in K: K[k]=len(P); P.append(a['co'][v]); N.append(n/np.linalg.norm(n)); U.append((ou+u[0]*su,ov+u[1]*sv)); L.append(layer); W.append(a['w'][v])
                r.append(K[k])
            if len(set(r))==3: T.append(r)
    bi,bw=top4(np.array(W)); return dict(p=np.array(P),n=np.array(N),u=np.array(U),l=np.array(L),bi=bi,bw=bw,t=np.array(T))
# ---- textures: colour + accent mask, and normal x, normal y, roughness, metal
def src(name,part,size):
    k,p=WHERE[name]; base=f'{AV}{k}/{name}/Textures/{p}_{part}_'; import glob
    col=Image.open(sorted(glob.glob(base+'color*.tga'))[0]).convert('RGB'); nor=Image.open(base+'normal.tga').convert('RGB'); sp=Image.open(base+'specular.tga').convert('L')
    return [np.asarray(x.resize((size,size),Image.LANCZOS)).astype(np.float32)/255 for x in (col,nor,sp)]
def noise(h,w,seed,s=1):
    r=np.random.RandomState(seed).rand(h,w); return np.asarray(Image.fromarray((r*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(s))).astype(np.float32)/255
def surf(col,nor,sp,rough=.86,gloss=1.0,metal=.35):
    """roughness from the shine map, bright neutral spots are metal"""
    m=sm(metal,metal+.35,sp)[...,None]; r=np.clip(rough-gloss*np.sqrt(sp)[...,None]*.75,.18,.97); return np.concatenate([nor[...,:2],r,m],2)
