# motion clips: world matrices -> parent-relative rotations measured from the shared rest pose
import numpy as np
from figlib import *
def load(name):
    d=np.load(f'{WORK}/dump/{name}.npz',allow_pickle=True); B=list(d['bones']); mm=name.startswith('mm_'); M=MM if mm else {k:'Bip01 '+v for k,v in RB.items()}; A=d['anim']; n=len(A); fps=float(d['fps'])
    D=np.zeros((n,22,3,3)); P=np.zeros((n,22,3)); src={}; av=None if mm else np.load(f'{WORK}/dump/Police_Male_02.npz',allow_pickle=True); AB=None if mm else list(av['bones']) # motion files have no rest pose of their own
    for i in range(22):
        j=B.index(M[BONES[i]]); R0=C@rotn((d['rest'][j] if mm else av['rest'][AB.index(M[BONES[i]])])[:3,:3])@C.T; src[BONES[i]]=C@d['rest'][j][:3,3]
        for t in range(n): D[t,i]=(C@rotn(A[t,j,:3,:3])@C.T)@R0.T
        P[:,i]=A[:,j,:3,3]@C.T
    k=1.0
    if mm:
        k=REST['thighL'][1]/src['thighL'][1]
        for i,c in [('upperL','foreL'),('foreL','handL'),('upperR','foreR'),('foreR','handR'),('thighL','calfL'),('calfL','footL'),('thighR','calfR'),('calfR','footR'),('clavL','upperL'),('clavR','upperR')]:
            a=between(REST[c]-REST[i],src[c]-src[i])
            if i.startswith('clav'): a=np.eye(3)
            for t in range(n): D[t,IX[i]]=D[t,IX[i]]@a
        for s in 'LR':
            a=between(REST['hand'+s]-REST['fore'+s],src['hand'+s]-src['fore'+s])
            for t in range(n): D[t,IX['hand'+s]]=D[t,IX['hand'+s]]@a
    L=np.zeros((n,22,4))
    for t in range(n):
        for i in range(22): L[t,i]=quat(D[t,i] if i==0 else D[t,PAR[i]].T@D[t,i])
    # pelvis joint: keep the height of the hips above the ground
    ho=np.array([ (D[t,0]@(( REST['thighL']+REST['thighR'])/2-REST['pelvis'])) for t in range(n)]); hs=(P[:,IX['thighL']]+P[:,IX['thighR']])/2*k; pel=hs-ho-REST['pelvis']
    return dict(L=L,pel=pel,P=P*k,fps=fps,n=n,D=D)
def fk(L,pel):
    q=np.zeros((22,3,3)); p=np.zeros((22,3))
    def m(q): x,y,z,w=q; return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
    for i in range(22):
        a=PAR[i]; q[i]=m(L[i]) if a<0 else q[a]@m(L[i]); p[i]=BIND[i]+pel if a<0 else p[a]+q[a]@(BIND[i]-BIND[a])
    return q,p
def loop(name,N,move,stride=None):
    c=load(name); n=c['n']; pel=c['pel'].copy(); root=c['P'][-1,0]-c['P'][0,0]; root[1]=0; T=(n-1)/c['fps']
    lin=np.outer(np.arange(n)/(n-1),root); pel-=lin; pel[:,[0,2]]-=pel[:-1][:,[0,2]].mean(0); L=c['L']; mv=np.array(move,float)
    F=[fk(L[t],pel[t]) for t in range(n)]; fl=np.array([ (f[1][IX['footL']]-f[1][0])@mv for f in F[:-1]]); t0=int(np.argmax(fl))
    if stride is None and np.linalg.norm(root)>.3: stride=np.linalg.norm(root)
    out=[]; 
    for i in range(N):
        x=(t0+i/N*(n-1))%(n-1); a=int(x); f=x-a; b=a+1; q=np.array([slerp(L[a,j],L[b,j],f) for j in range(22)]); out.append((q,pel[a]*(1-f)+pel[b]*f))
    Q=np.array([o[0] for o in out]); V=np.array([o[1] for o in out]); G=[fk(Q[i],V[i]) for i in range(N)]; con=[]
    for s in 'LR':
        toe=np.array([g[1][IX['toe'+s]] for g in G]); ank=np.array([g[1][IX['foot'+s]] for g in G]); lo=np.minimum(toe[:,1]-min(BIND[IX['toe'+s]][1],toe[:,1].min()),ank[:,1]-min(BIND[IX['foot'+s]][1],ank[:,1].min())); con.append(lo<.030)
        w=toe if True else ank; v=(np.roll(toe,-1,0)-np.roll(toe,1,0))/2*N/T; sel=con[-1]; print('   ',name,s,'contact',''.join('#' if x else '.' for x in con[-1]),'ground speed',(-(v[sel]@mv)).round(2)[:16] if sel.any() else '')
    print(name,'T %.2f'%T,'stride',None if stride is None else round(float(stride),2),'speed',None if stride is None else round(float(stride)/T,2),'hip',V[:,1].mean().round(3))
    return dict(q=Q,p=V,con=np.array(con).T,T=T,stride=stride or 0,loop=1)
def once(name,fps=20,a=0,b=None):
    c=load(name); n=c['n']; b=n-1 if b is None else b; T=(b-a)/c['fps']; N=max(2,int(round(T*fps))+1); q=[];p=[]; pel=c['pel'].copy(); pel[:,[0,2]]-=pel[0,[0,2]]
    for i in range(N):
        x=a+i/(N-1)*(b-a); k=min(int(x),n-2); f=x-k; q.append([slerp(c['L'][k,j],c['L'][k+1,j],f) for j in range(22)]); p.append(pel[k]*(1-f)+pel[k+1]*f)
    return dict(q=np.array(q),p=np.array(p),con=np.ones((N,2),bool),T=T,stride=0,loop=0)
