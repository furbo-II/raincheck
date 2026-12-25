# puts everything into the files the game loads: assets/fig/fig.bin, l-*.webp (1024 px), s-*.webp (512 px)
import json, sys, os, time
import meshoptimizer as mo
from human import *
import clips as CL
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=sys.argv[1] if len(sys.argv)>1 else HERE+'/../../../assets/fig'; os.makedirs(OUT,exist_ok=True); WHAT=sys.argv[2] if len(sys.argv)>2 else 'all'
LAYERS=['ops','opsgear','street','army','armygear','heads','droid','gear']; S=1024
def lod(p,ratio,err):
    ix=p['t'].astype(np.uint32).ravel(); v=p['p'].astype(np.float32).copy(); dst=np.zeros_like(ix); n=mo.simplify(dst,ix,v,target_index_count=int(len(ix)*ratio)//3*3,target_error=err,options=0); r=dst[:n].copy(); c=np.zeros_like(r); mo.optimize_vertex_cache(c,r,vertex_count=len(v)); return c
def order(p):
    ix=p['t'].astype(np.uint32).ravel(); c=np.zeros_like(ix); mo.optimize_vertex_cache(c,ix,vertex_count=len(p['p'])); return c
PIECES={}
def add(name,p): PIECES[name]=p
def quad(l,i): return (l,(i%2)*.5,(i//2)*.5,.5,.5)
# ---- people
ops=avatar('Police_Male_02'); add('ops',piece(ops,{'body':(0,0,0,1,1)})); add('opsgear',piece(ops,{'equipment':quad(1,2)})); add('hood',piece(ops,{'head':quad(1,0)})); add('helmet',piece(ops,{'helmet':quad(1,1)}))
st=avatar('Male_Adult_04'); add('street',piece(st,{'body':(2,0,0,1,1)}))
ar=avatar('Military_Male_03'); add('army',piece(ar,{'body':(3,0,0,1,1)})); add('armygear',piece(ar,{'equipment':quad(4,1)})); add('armyhelmet',piece(ar,{'helmet':quad(4,0)}))
def face(name,layer,i):
    a=avatar(name); c=src(name,'head',256)[0]
    def keep(m,u,p):
        x,y=min(255,int(u[0]*256)),min(255,int(u[1]*256)); r,g,b=c[y,x]; return not (r>2.1*g and r>2.1*b and r<.5 and p[2]>-.125 and u[0]<.24 and u[1]>.6)
    return piece(a,{'head':quad(layer,i)},keep)
for i,(k,n) in enumerate([('faceA','Police_Male_06'),('faceB','Male_Adult_11'),('faceC','Male_Adult_17'),('faceD','Military_Male_03')]): add(k,face(n,5,i))
for f in ('extra.py',):
    if os.path.exists(f'{HERE}/{f}'): exec(open(f'{HERE}/{f}').read())
# ---- file
def pack():
    parts=dict(p=[],n=[],u=[],l=[],bi=[],bw=[]); idx=[]; head={}; v0=0; i0=0
    for k,p in PIECES.items():
        n=len(p['p']); parts['p'].append(np.round(p['p']*16000).astype(np.int16)); parts['n'].append(np.round(p['n']*127).astype(np.int8)); parts['u'].append(np.clip(np.round(p['u']*65535),0,65535).astype(np.uint16)); parts['l'].append(p['l'].astype(np.uint8)); parts['bi'].append(p['bi']); parts['bw'].append(p['bw']); L=[]
        for x in (order(p),lod(p,p.get('r1',.30),.02),lod(p,p.get('r2',.10),.06)): idx.append(x.astype(np.uint16)); L.append([i0,len(x)]); i0+=len(x)
        head[k]=dict(v=[v0,n],i=L); v0+=n; print(k,n,'verts',[l[1]//3 for l in L],'tris')
    cl={}; anim=[]; a0=0
    for k,c in motion().items():
        q=np.round(c['q']*32767).astype(np.int16); p=np.round(c['p']*16000).astype(np.int16); n=len(q); anim.append(np.concatenate([q.reshape(n,-1),p,c['con'].astype(np.int16)],1).ravel()); cl[k]=dict(o=a0,n=n,T=round(float(c['T']),4),s=round(float(c['stride']),4),loop=c['loop']); a0+=len(anim[-1])
    arrs=[np.concatenate(parts['p']).ravel(),np.concatenate(anim),np.concatenate(parts['u']).ravel(),np.concatenate(idx),np.concatenate(parts['n']).ravel(),np.concatenate(parts['l']),np.concatenate(parts['bi']).ravel(),np.concatenate(parts['bw']).ravel()]
    off=[];o=0
    for a in arrs: off.append([o,len(a)]); o+=a.nbytes; o+=(-o)%4
    fr={s:{k:v.round(4).tolist() for k,v in FRAME[s].items()} for s in 'LR'}
    h=json.dumps(dict(bones=BONES,par=PAR,bind=BIND.round(4).tolist(),hand=fr,pieces=head,clips=cl,off=off),separators=(',',':')).encode(); h+=b' '*((-len(h))%4)
    with open(f'{OUT}/fig.bin','wb') as f:
        f.write(np.array([len(h)],np.uint32).tobytes()); f.write(h)
        for a in arrs: b=a.tobytes(); f.write(b+b'\0'*((-len(b))%4))
    print('fig.bin',os.path.getsize(f'{OUT}/fig.bin')//1024,'KB, clips',sum(c['n'] for c in cl.values()),'frames')
def motion():
    F=[0,0,-1]; m={}
    m['walk']=CL.loop('rb_walk_fast_01',32,F); m['jog']=CL.loop('rb_run_neutral',24,F); m['run']=CL.loop('rb_run_fast_01',24,F); m['back']=CL.loop('mm_walk-backwards',24,[0,0,1],1.1); m['left']=CL.loop('mm_strafe-left',24,[-1,0,0],.86); m['right']=CL.loop('mm_strafe-right',24,[1,0,0],.86)
    m['idle']=CL.once('rb_idle_breathe_01',12); m['idle']['loop']=1; m['air']=CL.once('mm_jump-air',4)
    for i,c in enumerate('abcd'): m['die'+c]=CL.once('mm_death-'+c,20)
    return m
# ---- textures
def lift(c,g,mul=1.0): return np.clip(c,0,1)**(1/g)*mul
def gray(c): return c@np.array([.3,.59,.11],np.float32)
def layer(name):
    C=np.zeros((S,S,3),np.float32)+.05; A=np.zeros((S,S),np.float32); N=np.zeros((S,S,4),np.float32); N[...,:2]=.5; N[...,2]=.8
    def put(im,q): 
        h=im[0].shape[0]; x,y=int(q[0]*S),int(q[1]*S); C[y:y+h,x:x+h]=im[0]; N[y:y+h,x:x+h]=im[1]
    if name=='ops':
        c,n,s=src('Police_Male_02','body',S); k=S/1000
        for x0,x1,y0,y1 in [(436,560,258,312),(400,477,428,466)]:
            a,b,p,q=[int(v*k) for v in (x0,x1,y0,y1)]; h,w=q-p,b-a; c[p:q,a:b]=(.085+.05*noise(h,w,3,.7))[...,None]; n[p:q,a:b]=[.5,.5,1]; s[p:q,a:b]=.02
        a,b,p,q=[int(v*k) for v in (444,552,281,288)]; A[p:q,a:b]=1; a,b,p,q=[int(v*k) for v in (408,440,445,450)]; A[p:q,a:b]=1
        g=gray(c)[...,None]; skin=sm(.10,.22,c[...,:1]-c[...,2:3]); c=c*skin+(1-skin)*lift(g*.8+c*.2,1.42,.86)*np.array([.96,1.0,1.03],np.float32); put((c,surf(c,n,s)),(0,0))
    if name=='opsgear':
        for i,p in enumerate(['head','helmet','equipment']):
            c,n,s=src('Police_Male_02',p,S//2); 
            if p=='head': c=np.where((c[...,:1]-c[...,2:3])>.1,c,lift(c,1.42,.86))
            else: c=lift(c,1.42,.86)
            put((c,surf(c,n,s,.80 if p!='helmet' else .62)),((i%2)*.5,(i//2)*.5))
    if name=='street':
        c,n,s=src('Male_Adult_04','body',S); g=gray(c)[...,None]; hue=c.max(2)-c.min(2); yy,xx=[q[...,None].astype(np.float32) for q in np.mgrid[0:S,0:S]/S]; skin=sm(.08,.2,c[...,:1]-c[...,2:3])*(yy>.82)*((xx<.24)|(xx>.76)); sat=sm(.22,.38,hue)[...,None]*(1-skin); 
        legs=((yy<.43)&((xx<.29)|(xx>.70))).astype(np.float32); light=sm(.42,.62,g)*(1-skin)*(1-legs)
        c=c*(1-sat)+sat*(g*.30+.02); c=c*(1-light)+light*(.13+.20*(g-.42)); c=np.where(legs>0,(g*1.05)*np.array([.78,.80,.86],np.float32)*.62,c); jk=(1-legs)*(1-skin)*(1-light)*(1-sat); c=c*(1-jk)+jk*lift(g,1.12,.95)*np.array([1.04,.94,.90],np.float32); c[int(.50*S):int(.565*S),int(.475*S):int(.53*S)]=.045; put((c,surf(c,n,s,.74,1.25)),(0,0)); strip(A,C,N,(.500,.262),(.085,.0070),0); strip(A,C,N,(.145,.512),(.300,.0060),0)
    if name=='army':
        c,n,s=src('Military_Male_03','body',S)
        for x0,x1,y0,y1,dx in [(.140,.215,.498,.594,-.078),(.788,.866,.498,.594,.074)]: # plain cloth over the sleeve badges, a light strip in their place
            a,b,p,q=[int(v*S) for v in (x0,x1,y0,y1)]; o=int(dx*S)
            for m in (c,n,s): m[p:q,a:b]=m[p:q,a+o:b+o].copy()
        c=urban(c); yy,xx=[q.astype(np.float32) for q in np.mgrid[0:S,0:S]/S]; boot=(((yy>.735)&(((xx>.215)&(xx<.42)&((yy>.86)|(xx<.31)))|((xx>.59)&(xx<.80)&((yy>.86)|(xx>.69)))))|((yy<.088)&((xx<.24)|(xx>.73))&(yy<.066)))[...,None]; c=np.where(boot,c*.30,c); put((c,surf(c,n,s)),(0,0)); strip(A,C,N,(.176,.518),(.040,.0085),26); strip(A,C,N,(.828,.518),(.040,.0085),-26); strip(A,C,N,(.500,.349),(.060,.0075),0)
    if name=='armygear':
        for i,p in enumerate(['helmet','equipment']):
            c,n,s=src('Military_Male_03',p,S//2)
            if i==0: # plain cloth over the name on the helmet
                for m in (c,n,s): m[276:308,302:352]=m[276:308,222:272].copy()
            put((urban(c),surf(c,n,s,.84)),((i%2)*.5,0))
        strip(A,C,N,(.418,.184),(.013,.016),20); strip(A,C,N,(.401,.219),(.013,.016),20)
    if name=='heads':
        for i,k in enumerate(['Police_Male_06','Male_Adult_11','Male_Adult_17','Military_Male_03']): c,n,s=src(k,'head',S//2); put((c*.92,surf(c,n,s,.66,.9,2)),((i%2)*.5,(i//2)*.5))
    if name in LAYER_FN: LAYER_FN[name](C,A,N)
    return C,A,N
def strip(A,C,N,at,size,deg):
    """a small lamp strip in the player's colour, sewn on with a dark border"""
    yy,xx=np.mgrid[0:S,0:S].astype(np.float32)/S; c,s=np.cos(np.radians(deg)),np.sin(np.radians(deg)); x,y=(xx-at[0])*c+(yy-at[1])*s,-(xx-at[0])*s+(yy-at[1])*c; b=(abs(x)<size[0]/2+.004)&(abs(y)<size[1]/2+.004); C[b]=.07; N[b]=[.5,.5,.6,0]; A[(abs(x)<size[0]/2)&(abs(y)<size[1]/2)]=1
LAYER_FN=globals().get('LAYER_FN',{})
def urban(c,w=22):
    """field uniform without its pattern: only folds, straps and seams stay"""
    g=gray(c); hue=c[...,0]-c[...,2]; skin=sm(.12,.25,hue)[...,None]; G=lambda q,r: np.asarray(Image.fromarray((np.clip(q,0,1)*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(r*len(q)/1024))).astype(np.float32)/255
    dark=np.asarray(Image.fromarray((g*255).astype(np.uint8)).filter(ImageFilter.MedianFilter(13 if len(g)>600 else 7))).astype(np.float32)/255; soft=G(dark,3); v=soft*.72+G(g,w)*.18+np.minimum(g,soft)*.10; v=.045+.30*v**1.25; o=v[...,None]*np.array([.98,1.0,1.02],np.float32); return c*skin+o*(1-skin)
def save():
    for i,n in enumerate(LAYERS):
        C,A,N=layer(n); u8=lambda x: (np.clip(x,0,1)*255+.5).astype(np.uint8)
        for tag,s,q in (('l',S,80),('s',S//2,74)):
            Image.fromarray(u8(C)).resize((s,s),Image.LANCZOS).save(f'{OUT}/{tag}-{n}.webp',quality=q,method=5); st=Image.new('L',(s,s*5))
            for j,ch in enumerate([N[...,0],N[...,1],N[...,2],N[...,3],A]): st.paste(Image.fromarray(u8(ch)).resize((s,s),Image.LANCZOS),(0,s*j))
            st.save(f'{OUT}/{tag}-{n}-n.webp',quality=q-4,method=5)
        print(n,os.path.getsize(f'{OUT}/l-{n}.webp')//1024,os.path.getsize(f'{OUT}/l-{n}-n.webp')//1024,'KB')
if WHAT in ('all','bin'): pack()
if WHAT in ('all','tex'): save()
