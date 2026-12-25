# adds the baked hard parts, and lets sleeves come off for a metal arm
import pickle
G=pickle.load(open(WORK+'/dump/gear.pkl','rb')); GP={q['name']:q for q in G['parts']}
FLIP=[IX[b[:-1]+{'L':'R','R':'L'}[b[-1]]] if b[-1] in 'LR' else i for i,b in enumerate(BONES)]
def hard(names,weights={},layer=7,mirror=False,g=GP):
    o=dict(p=[],n=[],u=[],l=[],bi=[],bw=[],t=[]); k=0
    for nm in names:
        q=g[nm]; p=q['p'][q['m']]; n=q['n']; n=np.where(np.isfinite(n),n,[0,1,0]); m=len(p); w=np.zeros((m,NB)); 
        for b,v in weights.get(nm,{q['bone']:1}).items(): w[:,IX[b]]=v
        i,v=top4(w); o['p'].append(p); o['n'].append(n); o['u'].append(q['uv']); o['l'].append(np.full(m,layer)); o['bi'].append(i); o['bw'].append(v); o['t'].append(q['ix'].astype(int)+k); k+=m
    o={k:np.concatenate(v) for k,v in o.items()}; o['r1']=.45; o['r2']=.2
    if mirror: o['p']=o['p']*[-1,1,1]; o['n']=o['n']*[-1,1,1]; o['t']=o['t'][:,::-1]; o['bi']=np.array(FLIP,np.uint8)[o['bi']]
    return o
def split(name):
    p=PIECES.pop(name); W=np.zeros((len(p['p']),NB)); [np.add.at(W,(np.arange(len(W)),p['bi'][:,i]),p['bw'][:,i]/255) for i in range(4)]; own=np.zeros(len(p['t']),int)
    for k,s in ((1,'L'),(2,'R')):
        a,b=BIND[IX['upper'+s]],BIND[IX['fore'+s]]; y=(p['p']-a)@(b-a)/((b-a)@(b-a)); arm=W[:,[IX[x+s] for x in('upper','fore','hand','twFore','twUp')]].sum(1)>.5; m=arm&(y>.16); own[m[p['t']].all(1)]=k
    for k,s in ((0,''),(1,'_L'),(2,'_R')):
        t=p['t'][own==k]; u,i=np.unique(t,return_inverse=True); add(name+s,{**{x:p[x][u] for x in('p','n','u','l','bi','bw')},'t':i.reshape(-1,3)})
for n in('ops','street','army'): split(n)
PW={'paul':{'upperL':.65,'clavL':.35}}
add('armL',hard(['armU','armF','armH'])); add('armR',hard(['armU','armF','armH'],mirror=True)); add('paulL',hard(['paul'],PW)); add('paulR',hard(['paul'],PW,mirror=True)); add('shinL',hard(['shin'])); add('shinR',hard(['shin'],mirror=True)); add('guard',hard(['guard'],mirror=True)); add('chest',hard(['chest'])); add('pack',hard(['pack','spA','spB'])); add('visor',hard(['helm'])); add('lens',hard(['lens'])); add('breather',hard(['mask']))
def gearlayer(C,A,N): C[:],A[:],N[:]=np.nan_to_num(G['C']),G['A'],np.nan_to_num(G['N'],nan=.5)
LAYER_FN={**globals().get('LAYER_FN',{}),'gear':gearlayer}

D=pickle.load(open(WORK+'/dump/droid.pkl','rb')); DP={q['name']:q for q in D['parts']}
def join(*l):
    o={k:[] for k in('p','n','u','l','bi','bw','t')}; k=0
    for q in l: [o[x].append(q[x]) for x in o if x!='t']; o['t'].append(q['t']+k); k+=len(q['p'])
    return {**{k:np.concatenate(v) for k,v in o.items()},'r1':.5,'r2':.22}
legs=['dThigh','dCalf','dFoot','dToe']; hd=lambda n,m=False: hard(n,layer=6,mirror=m,g=DP)
add('droid',join(hd(legs),hd(legs,True),hd(['dPelvis','dBelly','dChest','dNeck']))); add('dHeadA',hd(['dHeadA'])); add('dHeadB',hd(['dHeadB']))
def droidlayer(C,A,N): C[:],A[:],N[:]=np.nan_to_num(D['C']),D['A'],np.nan_to_num(D['N'],nan=.5)
LAYER_FN['droid']=droidlayer
# torn cape: cloth that was dropped over the shoulders by cape.py, both sides drawn, waved by the shader
Z=np.load(WORK+'/dump/cape.npz'); nu,nv=int(Z['nu']),int(Z['nv']); P=(Z['p']@C.T).reshape(nv,nu,3); P[...,2]+=.02*sm(.1,.5,np.linspace(0,1,nv))[:,None]
P[...,1]=1.53-np.maximum(0,1.53-P[...,1])*1.42; du=np.gradient(P,axis=1); dv=np.gradient(P,axis=0); Nc=np.cross(du,dv); Nc/=np.linalg.norm(Nc,axis=2,keepdims=True)+1e-9
if (Nc[nv//2,nu//2]@np.array([0,0,1]))<0: Nc=-Nc
sl=np.s_[::2,::2]; p_=P[sl]; n_=Nc[sl]; b_,a_=p_.shape[:2]; uu,vv=np.meshgrid(np.linspace(0,1,a_),np.linspace(0,1,b_)); p_=p_.reshape(-1,3); n_=n_.reshape(-1,3); w=np.zeros((len(p_),NB))
for q,(x,y,z) in enumerate(p_): s_='L' if x<0 else 'R'; k=.8*sm(.17,.36,abs(x)); w[q,IX['upper'+s_]]=k; w[q,IX['clav'+s_]]=.3*(1-k)*sm(.06,.16,abs(x)); w[q,IX['spine2']]=1-w[q].sum()
T_=[]
for j in range(b_-1):
    for i in range(a_-1): q=j*a_+i; T_+=[(q,q+1,q+a_+1),(q,q+a_+1,q+a_)]
T_=np.array(T_); f_=np.cross(p_[T_[:,1]]-p_[T_[:,0]],p_[T_[:,2]]-p_[T_[:,0]]); T_=T_ if (f_*n_[T_[:,0]]).sum()>0 else T_[:,::-1]; m_=len(p_); bi_,bw_=top4(w); two=lambda x: np.concatenate([x,x])
add('cape',dict(p=np.concatenate([p_+n_*.004,p_-n_*.002]),n=np.concatenate([n_,-n_]),u=two(np.stack([uu.ravel(),vv.ravel()],1)),l=np.full(m_*2,8),bi=two(bi_),bw=two(bw_),t=np.concatenate([T_,T_[:,::-1]+m_]),r1=.6,r2=.3))
def clothlayer(C,A,N):
    y,x=np.mgrid[0:S,0:S].astype(np.float32)/S; n=lambda f,sd: np.asarray(Image.fromarray((np.random.RandomState(sd).rand(f,f)*255).astype(np.uint8)).resize((S,S),Image.BICUBIC)).astype(np.float32)/255
    big,mid,fin,grain=n(9,1),n(34,2),n(150,3),n(512,4); weave=.5+.25*np.sin(x*S*np.pi/2.5)+.25*np.sin(y*S*np.pi/2.5); g=.030+.020*big+.012*mid+.012*grain; wet=sm(.55,1,y+.2*(mid-.5)); g=g*(1-.45*wet)+.012*sm(.7,.9,fin)*(1-wet); C[:]=np.sqrt(np.clip(g,0,1))[...,None]*np.array([1,.99,1.0]); 
    tear=.90-.20*big-.10*mid-.05*fin-.10*np.maximum(0,np.sin(x*41+3*big))**6; holes=(mid>.86)&(fin>.45)&(y>.45); side=np.minimum(x,1-x)<.015+.03*mid*fin; A[:]=~((y>tear)|holes|side)
    gx,gy=np.gradient(mid*.8+fin*.35+grain*.10)[::-1]; N[...,0]=.5-gx*2.0; N[...,1]=.5-gy*2.0; N[...,2]=.88-.15*wet; N[...,3]=0
LAYERS.append('cloth'); LAYER_FN['cloth']=clothlayer
