# hard-surface modelling with distance functions: shape -> thin mesh, unwrapped, with normals, dirt and wear baked into pictures
import numpy as np, meshoptimizer as mo, xatlas
from scipy.spatial import cKDTree
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes
from figlib import *
L2=lambda v: np.sqrt((v*v).sum(-1))
U=lambda *a: np.minimum.reduce(a)
I=lambda *a: np.maximum.reduce(a)
def cmax(a,b,r=.004): return np.maximum(np.maximum(a,b),(a+b+r)*.70711)      # cut with a bevel
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def box(p,c,h,r=.002,b=0):
    q=np.abs(p-np.asarray(c))-np.asarray(h)+r; d=L2(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
    return d if not b else np.maximum(d,((np.abs(p-np.asarray(c))-np.asarray(h)).sum(-1)-np.sort(np.abs(p-np.asarray(c))-np.asarray(h),-1)[...,0]+b)*.70711)
def cap(p,a,b,r,r2=None):
    a,b=np.asarray(a,float),np.asarray(b,float); d=b-a; t=np.clip((p-a)@d/max(d@d,1e-12),0,1); return L2(p-a-t[...,None]*d)-(r if r2 is None else r+(r2-r)*t)
def cyl(p,a,b,r,bev=.002):
    a,b=np.asarray(a,float),np.asarray(b,float); d=b-a; l=np.linalg.norm(d); d=d/l; t=(p-a)@d; x=L2(p-a-t[...,None]*d)-r; y=np.abs(t-l/2)-l/2; return cmax(x,y,bev)
def tube(p,pts,r): return U(*[cap(p,pts[i],pts[i+1],r) for i in range(len(pts)-1)])
def ring(p,c,ax,R,r):
    ax=np.asarray(ax,float)/np.linalg.norm(ax); q=p-np.asarray(c); t=q@ax; s=L2(q-t[...,None]*ax)-R; return np.sqrt(s*s+t*t)-r
def ell(p,c,h): h=np.asarray(h,float); q=(p-np.asarray(c)); k0=L2(q/h); k1=L2(q/(h*h)); return k0*(k0-1)/np.maximum(k1,1e-9)
def poly(x,y,pts,r=0):
    """2D polygon in (x,y): signed distance"""
    P=np.asarray(pts,float); d=np.full(x.shape,1e9); s=np.ones(x.shape); n=len(P); j=n-1
    for i in range(n):
        ex,ey=P[j]-P[i]; wx,wy=x-P[i,0],y-P[i,1]; t=np.clip((wx*ex+wy*ey)/(ex*ex+ey*ey+1e-12),0,1); bx,by=wx-ex*t,wy-ey*t; d=np.minimum(d,bx*bx+by*by); a,b,c=y>=P[i,1],y<P[j,1],ex*wy>ey*wx; f=(a&b&c)|(~a&~b&~c); s=np.where(f,-s,s); j=i
    return s*np.sqrt(d)-r
def smooth(pts,n=4):
    """a curve through points"""
    P=np.asarray(pts,float); Q=np.vstack([2*P[0]-P[1],P,2*P[-1]-P[-2]]); o=[]
    for i in range(1,len(Q)-2):
        for t in np.arange(n)/n: a,b,c,d=Q[i-1:i+3]; o.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3))
    return np.array(o+[P[-1]])
class Skin:
    """distance to a sculpted body, from points on its surface; wide = how much small folds are ironed out"""
    def __init__(s,parts,wide=.012,n=50000,step=.007,pad=.10):
        rs=np.random.RandomState(1); P=[];N=[]
        for p in parts:
            a,b,c=[p['p'][p['t'][:,i]] for i in range(3)]; na,nb,nc=[p['n'][p['t'][:,i]] for i in range(3)]; ar=np.linalg.norm(np.cross(b-a,c-a),axis=1); k=rs.choice(len(a),int(n*ar.sum()/2.6)+400,p=ar/ar.sum()); u,v=rs.rand(2,len(k)); f=u+v>1; u[f]=1-u[f]; v[f]=1-v[f]; u,v=u[:,None],v[:,None]
            P.append(a[k]*(1-u-v)+b[k]*u+c[k]*v); m=na[k]*(1-u-v)+nb[k]*u+nc[k]*v; N.append(m/np.linalg.norm(m,axis=1,keepdims=True))
        P=np.vstack(P);N=np.vstack(N); T=cKDTree(P); s.lo=P.min(0)-pad; s.st=step; sh=np.ceil((P.max(0)+pad-s.lo)/step).astype(int)+1; s.g=np.full(sh.prod(),pad,np.float32)
        for c in range(0,len(s.g),250000):
            i=np.arange(c,min(c+250000,len(s.g))); g=s.lo+np.stack(np.unravel_index(i,sh),1)*step; d0,_=T.query(g,workers=4,distance_upper_bound=pad); ok=np.isfinite(d0); 
            if not ok.any(): continue
            g=g[ok]; d0=d0[ok][:,None]; d,j=T.query(g,k=20,workers=4); w=np.exp(-((d-d0)/np.maximum(wide,d0*.5))**2); v=(w*((g[:,None]-P[j])*N[j]).sum(-1)).sum(1)/w.sum(1); d0=d0[:,0]; s.g[i[ok]]=np.where(d0>wide*2.5,np.sign(v)*d0,v)
        s.g=s.g.reshape(sh)
    def __call__(s,p): return map_coordinates(s.g,((p-s.lo)/s.st).T.reshape(3,-1),order=1,mode='nearest').reshape(p.shape[:-1])
class Frame:
    """local axes of a bone: y runs from a to b, x points away from side vector's opposite, z = x cross y"""
    def __init__(s,a,b,side): s.o=np.asarray(a,float); y=np.asarray(b,float)-s.o; s.l=np.linalg.norm(y); y/=s.l; x=np.asarray(side,float); x=x-y*(x@y); x/=np.linalg.norm(x); s.M=np.array([x,y,np.cross(x,y)])
    def to(s,p): return (p-s.o)@s.M.T
    def out(s,q): return np.asarray(q)@s.M+s.o
SUB=np.array([[i,j,k] for i in (0,1) for j in (0,1) for k in (0,1)])
def blocks(c):
    """groups rows of whole numbers that are the same"""
    _,i=np.unique(c,axis=0,return_inverse=True); i=i.ravel(); o=np.argsort(i,kind='stable'); return np.split(o,np.flatnonzero(np.diff(i[o]))+1)
def near_only(f,q=None):
    """lets a part look only at those of its shapes that can matter around the points q; without points, at all again"""
    P=getattr(f,'__self__',None)
    if P is None or not hasattr(P,'m'): return
    P.act=None
    if q is not None: c=(q.min(0)+q.max(0))/2; R=np.linalg.norm(q-c,axis=1).max()+.10; d=[g(c[None])[0] for _,g in P.m]; k=[m for m,v in zip(P.m,d) if v<R]; P.act=k or [P.m[int(np.argmin(d))]]
def field(f,lo,hi,h):
    """evaluates f on a grid, but only near the surface"""
    lo=np.asarray(lo,float); n=(np.ceil((np.asarray(hi)-lo)/h/8).astype(int)+1)*8+1; c=[lo[i]+np.arange(0,n[i],8)*h for i in range(3)]; C=np.stack(np.meshgrid(*c,indexing='ij'),-1); V=f(C.reshape(-1,3)).reshape(C.shape[:3]); up=np.repeat(np.repeat(np.repeat(V,8,0),8,1),8,2)[:n[0],:n[1],:n[2]].astype(np.float32); m=np.zeros(n,bool)
    near=np.abs(V)<h*8*1.8; r=np.pad(near,1); k=np.zeros_like(near)
    for a in (-1,0,1):
        for b in (-1,0,1):
            for d in (-1,0,1): k|=r[1+a:r.shape[0]-1+a,1+b:r.shape[1]-1+b,1+d:r.shape[2]-1+d]
    m=np.repeat(np.repeat(np.repeat(k,8,0),8,1),8,2)[:n[0],:n[1],:n[2]]; ix=np.argwhere(m); out=up
    for a in blocks(ix//32): j=ix[a]; q=lo+j*h; near_only(f,q); out[j[:,0],j[:,1],j[:,2]]=f(q)
    near_only(f)
    return out,lo
def grad(f,p,e=.0008):
    g=np.zeros_like(p)
    for i in range(3): d=np.zeros(3); d[i]=e; g[:,i]=f(p+d)-f(p-d)
    return g/np.maximum(np.linalg.norm(g,axis=1,keepdims=True),1e-9)
def mesh(f,lo,hi,h=.003,tris=600,err=.004):
    v,o=field(f,lo,hi,h); p,t,_,_=marching_cubes(v,0); p=p*h+o; t=t[:,::-1].astype(np.uint32)
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    _,cc=connected_components(coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),shape=(len(p),)*2),directed=False); cn=np.bincount(cc[t[:,0]]); t=t[cn[cc[t[:,0]]]>max(60,cn.max()*.02)] # no loose crumbs
    k=np.linalg.norm(np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]),axis=1)>1e-12; t=t[k]; ix=t.ravel(); d=np.zeros_like(ix); n=mo.simplify(d,ix.copy(),p.astype(np.float32).copy(),target_index_count=tris*3,target_error=err/np.ptp(p,axis=0).max(),options=0); t=d[:n].reshape(-1,3); u,i=np.unique(t,return_inverse=True); p=p[u]; t=i.reshape(-1,3)
    for _ in range(2): q=f(p); p=p-grad(f,p)*np.clip(q,-.003,.003)[:,None]
    a=np.cross(p[t[:,1]]-p[t[:,0]],p[t[:,2]]-p[t[:,0]]); c=(p[t].mean(1)); 
    if (a*grad(f,c)).sum()<0: t=t[:,::-1]
    return p,t
class Atlas:
    """collects parts and gives them room in one picture"""
    def __init__(s,size): s.S=size; s.parts=[]
    def add(s,name,p,t,f,mats,bone,side=0): s.parts.append(dict(name=name,p=p,t=t,f=f,mats=mats,bone=bone,side=side))
    def pack(s,pad=3):
        A=xatlas.Atlas(); 
        for q in s.parts:
            a=np.cross(q['p'][q['t'][:,1]]-q['p'][q['t'][:,0]],q['p'][q['t'][:,2]]-q['p'][q['t'][:,0]]); n=np.zeros_like(q['p']); [np.add.at(n,q['t'][:,i],a) for i in range(3)]; n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-12; q['n0']=n; A.add_mesh((q['p']*q.get('k',1)).astype(np.float32),q['t'].astype(np.uint32),n.astype(np.float32))
        co=xatlas.ChartOptions(); co.max_cost=8.0; co.normal_deviation_weight=1.2; co.roundness_weight=.01; co.normal_seam_weight=1.0; po=xatlas.PackOptions(); po.padding=pad; po.resolution=s.S; po.bilinear=True; po.rotate_charts=True; ar=sum(np.linalg.norm(np.cross(q['p'][q['t'][:,1]]-q['p'][q['t'][:,0]],q['p'][q['t'][:,2]]-q['p'][q['t'][:,0]]),axis=1).sum()/2*q.get('k',1)**2 for q in s.parts); k=.80
        while 1:
            po.texels_per_unit=float(np.sqrt(s.S*s.S*k/ar)); A.generate(co,po)
            if A.atlas_count==1 and A.width<=s.S and A.height<=s.S: break
            k*=.94
        for i,q in enumerate(s.parts): m,ix,uv=A.get_mesh(i) if hasattr(A,'get_mesh') else A[i]; q['m']=m; q['ix']=ix; q['uv']=uv*np.array([A.width,A.height])/s.S if uv.max()<=1.0001 else uv/s.S; q['n']=q['n0'][m]
        print('atlas fill %.2f, %.1f mm per pixel'%(k,1000/po.texels_per_unit))
    def bake(s,C,A,N,ink,spread=True):
        """fills colour, light mask and (normal x, normal y, roughness, metal)"""
        S=s.S; done=np.zeros((S,S),bool)
        for q in s.parts:
            P=q['p'][q['m']]; NN=q['n']; uv=q['uv']*S; X=[];W=[];K=[]
            for k,(a,b,c) in enumerate(q['ix']):
                T=uv[[a,b,c]]; lo=np.maximum(0,np.floor(T.min(0)-1.5)).astype(int); hi=np.minimum(S-1,np.ceil(T.max(0)+1.5)).astype(int); gx,gy=np.meshgrid(np.arange(lo[0],hi[0]+1),np.arange(lo[1],hi[1]+1)); x=np.stack([gx.ravel()+.5,gy.ravel()+.5],1); M=np.array([T[0]-T[2],T[1]-T[2]]).T; dt=np.linalg.det(M)
                if abs(dt)<1e-9: continue
                w=np.linalg.solve(M,(x-T[2]).T).T; w=np.concatenate([w,1-w.sum(1,keepdims=True)],1); e=1.6/np.sqrt(abs(dt)); o=(w>-min(e,.8)).all(1)
                if o.any(): X.append(x[o]-.5); w=np.clip(w[o],0,1); W.append(w/w.sum(1,keepdims=True)); K.append(np.full(o.sum(),k))
            X=np.vstack(X).astype(int); W=np.vstack(W); K=np.concatenate(K); flat=X[:,1]*S+X[:,0]; _,first=np.unique(flat,return_index=True); X,W,K=X[first],W[first],K[first]; F=q['ix'][K]; pos=(P[F]*W[...,None]).sum(1); nor=(NN[F]*W[...,None]).sum(1); nor/=np.linalg.norm(nor,axis=1,keepdims=True)+1e-9
            e1,e2=P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]; d1,d2=q['uv'][F[:,1]]-q['uv'][F[:,0]],q['uv'][F[:,2]]-q['uv'][F[:,0]]; det=d1[:,0]*d2[:,1]-d2[:,0]*d1[:,1]; det=np.where(np.abs(det)<1e-12,1e-12,det)[:,None]; T=(e1*d2[:,1:]-e2*d1[:,1:])/det; B=(e2*d1[:,:1]-e1*d2[:,:1])/det
            for v in (T,B): v-=nor*(v*nor).sum(1,keepdims=True); v/=np.linalg.norm(v,axis=1,keepdims=True)+1e-12
            allpos,allT,allB=pos,T,B; col=np.zeros((len(pos),3)); ro,me,li,nx,ny=np.zeros((5,len(pos)))
            for sel in blocks(np.floor(allpos/.07).astype(int)):
                near_only(q['f'],allpos[sel]); pos,T,B=allpos[sel],allT[sel],allB[sel]
                f=q['f']; x=pos.copy()
                for _ in range(3): x-=grad(f,x)*np.clip(f(x),-.004,.004)[:,None]
                fd=lambda p: q.get('d',f)(p); fine=q['mats'].get('detail'); g0=grad(f,x,.0006); F2=(lambda p: f(p)+fine(p)) if fine else f; g=grad(F2,x,.0006)
                nx[sel],ny[sel]=(g*T).sum(1),(g*B).sum(1); ao=np.zeros(len(x)); 
                for d,w in ((.004,.25),(.010,.3),(.022,.25),(.045,.2)): ao+=w*np.clip(f(x+g0*d)/d,0,1)
                e=.0022; lap=sum(f(x+np.eye(3)[i]*e)+f(x-np.eye(3)[i]*e) for i in range(3))/6-f(x); cv=lap/e
                col[sel],ro[sel],me[sel],li[sel]=ink(q,x,g0,ao,cv,fine(x) if fine else np.zeros(len(x)))
            near_only(q['f'])
            j=(X[:,1],X[:,0]); C[j]=col; N[j]=np.stack([nx*.5+.5,-ny*.5+.5,ro,me],1); A[j]=li; done[j]=1
        if spread: s.spread(done,C,N,A)
        return done
    def spread(s,done,C,N,A):
        """carries colours over the seams"""
        from scipy.ndimage import distance_transform_edt
        i=distance_transform_edt(~done,return_distances=False,return_indices=True); near=distance_transform_edt(~done)<8; m=near&~done
        for Z in (C,N,A): Z[m]=Z[i[0][m],i[1][m]]
def vnoise(p,s,seed=0):
    q=p*s+seed*17.3; a=np.floor(q).astype(np.int64); f=q-a; f=f*f*(3-2*f); r=0
    for d in SUB: h=(a+d)@np.array([73856093,19349663,83492791])+seed*7919; h=(h^(h>>13))*1274126177; v=((h^(h>>16))&0xffff)/65535.; r=r+v*np.where(d,f,1-f).prod(-1)
    return r
