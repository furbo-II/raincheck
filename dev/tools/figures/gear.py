# hard gear: metal arm, helmet, lens mask, breather, plates, spine unit. All original shapes, fitted to the bodies
import pickle
from human import *
from sdf import *
K=pickle.load(open(WORK+'/dump/skins.pkl','rb')); ab=np.abs
class Part:
    def __init__(s,*m,seams=(),bolts=(),keep=False):
        s.m=m if keep else [q for q in m if q[0]!='lit']; s.lit=[] if keep else [g for n,g in m if n=='lit']; s.seams=seams; s.bolts=bolts
    act=None
    def f(s,p): return U(*[g(p) for _,g in s.act or s.m])
    def __call__(s,p): return s.f(p)
    def get(s,k,d=None): return s.fine if k=='detail' and (s.seams or s.bolts) else d
    def fine(s,p):
        o=np.zeros(len(p))
        for g in s.seams: o=np.maximum(o,.0016*np.clip(1.25-ab(g(p))/.0017,0,1))
        for c,r in s.bolts: q=L2(p-np.asarray(c)); o=np.maximum(o,.0016*np.clip(1.3-ab(q-r)/.0014,0,1))
        return o
    def mat(s,p):
        M=s.act or s.m; D=np.stack([g(p) for _,g in M]); r=np.array([m for m,_ in M],dtype='U8')[D.argmin(0)]
        for g in s.lit: r[g(p)<0]='lit'
        return r
# colour (linear), roughness, metal, how easily it chips, dye takes on bright ones only
MAT=dict(shell=(.46,.46,.45,.42,.0,1),plate=(.135,.14,.15,.46,.15,.8),frame=(.030,.031,.034,.50,.35,.35),steel=(.33,.33,.34,.33,1,.2),rubber=(.020,.020,.021,.72,0,0),glass=(.006,.006,.008,.09,0,0),lit=(.9,.9,.9,.4,0,0),cloth=(.05,.05,.05,.9,0,0))
def ink(q,x,g,ao,cv,fine):
    m=q['mats'].mat(x); T=np.array([MAT[k] for k in m]); c,ro,me,ch=T[:,:3].copy(),T[:,3].copy(),T[:,4].copy(),T[:,5]
    n1=vnoise(x,38,1)*.55+vnoise(x,95,2)*.3+vnoise(x,260,3)*.15; n2=vnoise(x*np.array([1,.22,1]),120,4); n3=vnoise(x,14,5); lit=m=='lit'; hard=(ch>.3)|(m=='steel')
    wear=sm(.62,.85,np.clip(cv*.55,0,.75)+n1*.55-.05)*ch; spot=sm(.80,.86,vnoise(x,70,6)*.6+vnoise(x,210,7)*.4)*ch*.8; w=np.maximum(wear,spot)[:,None]; steel=np.array([.30,.29,.28]); prim=np.array([.055,.052,.050]); k=sm(.25,.6,w[:,0])[:,None]; c=c*(1-k)+k*(prim*(1-(w>.8))+steel*(w>.8)); me=np.maximum(me,(w[:,0]>.8)*.85); ro=np.where(w[:,0]>.8,.36,ro)
    dirt=np.clip((.92-ao)*1.2,0,1)*.7+sm(.45,1.0,n2)*.16+sm(.45,.95,n3)*.14; dirt=np.clip(dirt,0,.88)*(~lit)*(m!='glass'); c=c*(1-dirt[:,None])+dirt[:,None]*np.array([.018,.017,.016]); c*=(.93+.14*n1)[:,None]; ro=np.clip(ro+(n1-.5)*.22+dirt*.22,.08,.95); me=me*(1-dirt*.6); c*=(1-np.clip(fine/.0016,0,1)*.8)[:,None]
    return np.sqrt(np.clip(c,0,1)),ro,me,lit.astype(float)
B=BIND; bi=lambda n: B[IX[n]]
def lim(v,a,b): return ab(v-(a+b)/2)-(b-a)/2
# ---- arm
UA=Frame(bi('upperL'),bi('foreL'),(-1,1,0)); FA=Frame(bi('foreL'),bi('handL'),(-1,1,0)); bare=K['bare']
def upper():
    T=UA.to; L=UA.l; d=lambda p: bare(p)
    def core(p): q=T(p); r=.0235+.0022*np.cos(q[:,1]*2*np.pi/.017); return cmax(L2(q[:,[0,2]])-r,lim(q[:,1],.02,L-.02),.003)
    def outer(p): q=T(p); s=I(d(p)-.011,.0015-d(p)); o=poly(q[:,2],q[:,1],[(-.048,.070),(-.020,.050),(.030,.050),(.050,.075),(.050,.150),(.034,.205),(-.020,.215),(-.048,.185)]); return cmax(cmax(s,o,.004),.004-q[:,0],.004)
    def inner(p): q=T(p); s=I(d(p)-.008,.0-d(p)); o=poly(q[:,2],q[:,1],[(-.036,.090),(.036,.090),(.036,.180),(.010,.200),(-.036,.170)]); return cmax(cmax(s,o,.003),q[:,0]+.010,.003)
    def cap0(p): q=T(p); s=L2((q-np.array([.0,.004,0]))*np.array([1,.92,1])); return cmax(cmax(s-.066,.056-s,.003),lim(q[:,1],-.052,.036),.004)
    ball=lambda p: L2(T(p)-np.array([0,.006,0]))-.050
    rod=lambda p: cyl(T(p),(-.004,.035,-.043),(-.004,L-.012,-.036),.0060); slv=lambda p: cyl(T(p),(-.004,.040,-.043),(-.004,.150,-.0395),.0100)
    c1=smooth([(.008,.030,.046),(.014,.10,.054),(.012,.17,.053),(.004,.25,.046),(-.004,.285,.030)]); c2=c1+np.array([-.014,0,-.002]); cab=lambda p: U(tube(T(p),c1,.0052),tube(T(p),c2,.0046))
    li=lambda p: (lambda q: I(d(p)-.0118,.006-d(p),lim(q[:,1],.095,.170),ab(q[:,2]-.018)-.0022,-q[:,0]))(T(p))
    return Part(('frame',core),('shell',outer),('plate',inner),('shell',cap0),('frame',ball),('steel',rod),('frame',slv),('rubber',cab),('lit',li),seams=[lambda p:T(p)[:,1]-.182,lambda p:T(p)[:,2]+.024,lambda p:T(p)[:,1]+.016],bolts=[(UA.out((.050,.078,-.030)),.006)])
def fore():
    T=FA.to; L=FA.l; d=bare
    hub=lambda p: cyl(T(p),(-.040,0,0),(.040,0,0),.034,.004); capo=lambda p: cmax(cyl(T(p),(.036,0,0),(.053,0,0),.029,.005),.008-L2(T(p)[:,1:]),.002); capi=lambda p: cyl(T(p),(-.050,0,0),(-.036,0,0),.026,.004); pin=lambda p: cyl(T(p),(-.054,0,0),(.0555,0,0),.0085,.002)
    def core(p): q=T(p); r=.0225+.0018*np.cos(q[:,1]*2*np.pi/.015); return cmax(L2(q[:,[0,2]])-r,lim(q[:,1],.01,L+.004),.003)
    def outer(p):
        q=T(p); s=I(d(p)-.012-.004*sm(.05,.02,ab(q[:,1]-.10)),.0015-d(p)); o=poly(q[:,2],q[:,1],[(-.046,.060),(-.022,.042),(.026,.042),(.050,.070),(.046,.180),(.028,.236),(-.024,.236),(-.046,.170)]); w=box(q,(.05,.128,.0),(.05,.062,.0095),.003); return cmax(cmax(cmax(s,o,.004),.003-q[:,0],.004),-w,.002)
    def bed(p): q=T(p); return I(d(p)-.005,-.004-d(p),lim(q[:,1],.05,.22),-q[:,0])
    def inner(p): q=T(p); s=I(d(p)-.009,.0-d(p)); o=poly(q[:,2],q[:,1],[(-.040,.075),(.040,.075),(.040,.190),(.016,.226),(-.016,.226),(-.040,.190)]); return cmax(cmax(s,o,.003),q[:,0]+.009,.003)
    li=lambda p: (lambda q: I(d(p)-.0085,.002-d(p),lim(q[:,1],.074,.182),ab(q[:,2])-.0024,-q[:,0]))(T(p))
    rod=lambda p: U(cyl(T(p),(-.006,.045,.037),(-.004,.225,.028),.0052),cyl(T(p),(-.006,.050,-.037),(-.004,.225,-.028),.0052)); wr=lambda p: U(ring(T(p),(0,L-.012,0),(0,1,0),.0265,.0062),ring(T(p),(0,L-.028,0),(0,1,0),.0275,.0055))
    return Part(('frame',hub),('shell',capo),('plate',capi),('steel',pin),('frame',core),('shell',outer),('frame',bed),('plate',inner),('lit',li),('steel',rod),('frame',wr),seams=[lambda p:T(p)[:,1]-.205,lambda p:T(p)[:,2]-.028],bolts=[(FA.out((.045,.068,-.018)),.005)])
def joints(side='L'):
    d=np.load(f'{WORK}/dump/Police_Male_02.npz',allow_pickle=True); Bn=list(d['bones']); M,f=grip(d,Bn,side,*CURL[side]); P=lambda n: C@d['rest'][Bn.index(f'Bip01 {side} {n}')][:3,3]; o=[]
    for k in '01234':
        j=[P('Finger'+k),P('Finger'+k+'1'),P('Finger'+k+'2')]; tip=j[2]+(j[2]-j[1])*.92; m=[M[f'Bip01 {side} Finger{k}{s}'] for s in ('','1','2')]; ap=lambda T,v:T[:3,:3]@v+T[:3,3]; o.append([ap(m[0],j[0]),ap(m[1],j[1]),ap(m[2],j[2]),ap(m[2],tip)])
    return np.array(o),f
def hand():
    J,f=joints(); w,fw,la,pa=f['wrist'],f['fwd'],f['lat'],f['palm']; H=Frame(w,w+fw,-pa); T=H.to; k=J[1:,0]; kn=T(k); m=kn.mean(0)
    palm=lambda p: box(T(p),(.0,.046,m[2]),(.0125,.043,.038),.008); back=lambda p: cmax(box(T(p),(.0145,.048,m[2]),(.0055,.036,.032),.003),-box(T(p),(.02,.052,m[2]),(.01,.022,.004),.001),.001); wrist=lambda p: cap(T(p),(0,-.012,0),(0,.010,m[2]*.5),.0215)
    S=[];N=[]
    for i in range(5):
        r=.0098 if i else .0112
        for j in range(3): a,b=J[i,j],J[i,j+1]; e=b-a; l=np.linalg.norm(e); S.append((a+e*min(.30,.006/l),b-e*min(.30,.007/l),r-.0008*j,r-.0008*(j+1))); N.append((a,r-.0014-.0006*j))
    seg=lambda p: U(*[cap(p,a,b,r,q) for a,b,r,q in S]); nu=lambda p: U(*[L2(p-a)-r for a,r in N]); th=lambda p: cap(p,w+fw*.018+la*.0,J[0,0],.0135)
    return Part(('frame',palm),('shell',back),('frame',wrist),('plate',seg),('steel',nu),('frame',th))
# ---- head
hood=K['hood']; face=lambda p: U(*[K['face'+c](p) for c in 'ABCD'])
def helmet():
    H=lambda p: U(hood(p),face(p)-.0); A=lambda p,g=0: np.concatenate([ab(p[:,:1]),p[:,1:]],1)
    def base(p,o):
        q=A(p); d=H(p)-o; d=smax(d,q[:,0]*.62-p[:,2]*.785-.128-o*.4,.012); return smax(d,q[:,0]*.86+(p[:,1]-1.66)*.5-.098-o*.4,.016)
    prof=lambda p,g=0: poly(p[:,2],p[:,1],[(-.21,1.585),(-.150,1.572),(-.085,1.572),(-.030,1.598),(.050,1.604),(.098,1.640),(.14,1.70),(.14,1.86),(-.21,1.86)])
    vis=lambda p: cmax(poly(ab(p[:,0]),p[:,1],[(-.02,1.652),(.030,1.652),(.074,1.668),(.130,1.672),(.130,1.700),(.060,1.712),(-.02,1.712)]),p[:,2]+.018,.002)
    shell=lambda p: cmax(cmax(I(base(p,.024),-base(p,.012)),prof(p),.004),-vis(p),.003); glass=lambda p: I(base(p,.0185),-base(p,.008),vis(p)-.004)
    li=lambda p: I(base(p,.0198),-base(p,.012),ab(p[:,1]-1.671-.10*np.maximum(0,ab(p[:,0])-.045))-.0030,p[:,2]+.040)
    ear=lambda p: cyl(A(p),(.070,1.668,.012),(.112,1.668,.012),.029,.004); ear2=lambda p: cyl(A(p),(.070,1.668,.012),(.117,1.668,.012),.0165,.003)
    top=lambda p: cmax(cmax(I(base(p,.031),-base(p,.012)),ab(p[:,0])-.017+.05*np.maximum(0,p[:,2]),.003),1.735-p[:,1]-.6*np.maximum(0,p[:,2]),.004)
    vent=lambda p: box(A(p),(.026,1.603,-.165),(.013,.0032,.03),.001); vent2=lambda p: box(A(p),(.026,1.616,-.165),(.013,.0032,.03),.001); sh=lambda p: cmax(cmax(shell(p),-vent(p),.001),-vent2(p),.001); dark=lambda p: I(base(p,.012),.004-base(p,.010)-.01,prof(p),1.64-p[:,1]-.1)
    neck=lambda p: I(H(p)-.010,-.004-H(p),lim(p[:,1],1.535,1.61),0*p[:,0]-1); chin=lambda p: cmax(I(base(p,.030),-base(p,.015)),poly(ab(p[:,0]),p[:,1],[(-.01,1.580),(.040,1.584),(.034,1.630),(.012,1.640),(-.01,1.640)]),.003)+(p[:,2]>-.06)*.05
    ch=lambda p: cmax(cmax(chin(p),-vent(p),.001),-vent2(p),.001)
    return Part(('shell',sh),('glass',glass),('lit',li),('frame',ear),('steel',ear2),('plate',top),('plate',ch),('frame',lambda p: I(base(p,.013),-base(p,.004),prof(p)+.003)),('rubber',neck),seams=[lambda p:p[:,2]-.040-(p[:,1]-1.66)*.35,lambda p:ab(p[:,0])-.050-(1.80-p[:,1])*.12,lambda p:p[:,1]-1.640+p[:,2]*.10],bolts=[((s*.092,1.62,-.045),.004) for s in(-1,1)])
def lens():
    H=lambda p: U(hood(p),face(p)); A=lambda p: np.concatenate([ab(p[:,:1]),p[:,1:]],1)
    pl=lambda p: cmax(cmax(I(H(p)-.013,-H(p)),poly(ab(p[:,0]),p[:,1],[(-.02,1.644),(.020,1.652),(.055,1.640),(.082,1.660),(.086,1.700),(.060,1.716),(-.02,1.716)]),.003),p[:,2]+.030,.003)
    Z=[((-.031,1.682),.0245,-.183),((.029,1.691),.0175,-.176),((.034,1.658),.0115,-.170)]; tb=lambda p: U(*[cmax(cyl(p,(c[0],c[1],-.10),(c[0],c[1],z),r,.003),-cyl(p,(c[0],c[1],z+.008),(c[0],c[1],z-.02),r-.0042,.001),.001) for c,r,z in Z]); gl=lambda p: U(*[ell(p,(c[0],c[1],z+.011),(r-.003,r-.003,.006)) for c,r,z in Z]); (c,r,z)=Z[0]; li=lambda p: ring(p,(c[0],c[1],z+.0055),(0,0,1),r-.0062,.0016)
    st=lambda p: I(H(p)-.006,-H(p),ab(p[:,1]-1.686-.10*p[:,2])-.0105); pod=lambda p: box(A(p),(.084,1.690,.018),(.012,.017,.024),.004); an=lambda p: cap(p,(.092,1.70,.026),(.096,1.80,.050),.0028,.0016)
    return Part(('plate',pl),('frame',tb),('glass',gl),('lit',li),('rubber',st),('plate',pod),('steel',an),keep=True,seams=[lambda p:ab(p[:,0])-.062],bolts=[((s*.071,1.652,-.098),.004) for s in(-1,1)])
def breather():
    H=face; A=lambda p: np.concatenate([ab(p[:,:1]),p[:,1:]],1)
    mk=lambda p: cmax(cmax(I(H(p)-.015,-.001-H(p)),poly(p[:,2],p[:,1],[(-.20,1.660),(-.135,1.664),(-.080,1.640),(-.030,1.640),(-.020,1.600),(-.060,1.572),(-.20,1.572)]),.004),p[:,2]+.012,.004); ft=lambda p: cmax(cyl(A(p),(.036,1.608,-.115),(.058,1.592,-.168),.0205,.004),-cyl(A(p),(.054,1.595,-.158),(.0615,1.5895,-.176),.0145,.001),.001); fg=lambda p: cyl(A(p),(.036,1.608,-.115),(.0555,1.594,-.162),.0150,.001)
    vs=lambda p: cmax(cmax(I(H(p)-.011,-H(p)),poly(p[:,2],p[:,1],[(-.21,1.672),(-.02,1.676),(.012,1.684),(.012,1.698),(-.02,1.706),(-.21,1.713)]),.003),p[:,2]-.02,.002); li=lambda p: I(H(p)-.0125,-H(p),ab(p[:,1]-1.6800)-.0027,p[:,2]+.030); rim=lambda p: cmax(cmax(I(H(p)-.0135,-H(p)),lim(p[:,1],1.706,1.716),.002),p[:,2]-.01,.002); ear=lambda p: cyl(A(p),(.066,1.690,.018),(.097,1.690,.018),.019,.004)
    return Part(('plate',mk),('frame',ft),('rubber',fg),('glass',vs),('lit',li),('frame',rim),('plate',ear),seams=[lambda p:ab(p[:,0])-.020,lambda p:p[:,1]-1.632],bolts=[((s*.055,1.630,-.105),.004) for s in(-1,1)])
# ---- plates on the body
from scipy.ndimage import gaussian_filter
class Wide: # one smooth form around all three outfits
    def __init__(s,sg):
        o=K['ops']; s.lo=np.min([K[k].lo for k in('ops','street','army')],0); s.st=o.st; hi=np.max([K[k].lo+np.array(K[k].g.shape)*o.st for k in('ops','street','army')],0); n=np.ceil((hi-s.lo)/s.st).astype(int); g=np.empty(n,np.float32); a=[s.lo[i]+np.arange(n[i])*s.st for i in range(3)]
        for i in range(n[0]): q=np.stack(np.meshgrid([a[0][i]],a[1],a[2],indexing='ij'),-1).reshape(-1,3); g[i]=U(*[K[k](q) for k in('ops','street','army')]).reshape(n[1:])
        s.g=gaussian_filter(g,sg)
    __call__=Skin.__call__
body=Wide(2.6)
def pauldron():
    T=UA.to
    def lame(p,o,y0,y1,w,k):
        q=T(p); d=body(p)-o; d=smax(d,q[:,0]*.80+ab(q[:,2])*.60-.092-o,.010); s=I(d-.0085,-d); sh=poly(q[:,2],q[:,1],[(-w,y0+.012),(-w*.45,y0),(w*.45,y0),(w,y0+.012),(w*.92,y1-.022),(0,y1+k),(-w*.92,y1-.022)]); return cmax(cmax(s,sh,.004),.012-q[:,0],.004)
    a=lambda p: lame(p,.030,-.060,.040,.074,.004); b=lambda p: lame(p,.021,.010,.088,.068,.008); c=lambda p: lame(p,.012,.060,.136,.060,.014); bar=lambda p: cmax(I(body(p)-.024,-.004-body(p)),box(T(p),(.05,.03,0),(.05,.075,.012),.004),.002)
    li=lambda p: (lambda q: I(body(p)-.0402,.012-body(p),ab(q[:,1]-.012)-.0030,lim(q[:,2],-.046,-.016),-q[:,0]))(T(p))
    return Part(('shell',a),('plate',b),('shell',c),('frame',bar),('lit',li),seams=[lambda p:T(p)[:,2]-.040,lambda p:T(p)[:,1]+.030],bolts=[(UA.out((.095,-.040,z)),.0055) for z in(-.035,.035)])
CA=Frame(bi('calfL'),bi('footL'),(-1,0,0))
def shin():
    T=CA.to; d=body
    def pl(p,o,th,pts,z=-.006): q=T(p); e=np.maximum(d(p)-o,ab(q[:,0])-.075); e=smax(e,-q[:,2]*.80+ab(q[:,0])*.60-.074-o,.010); return cmax(cmax(I(e-th,-e),poly(q[:,0],q[:,1],pts),.004),q[:,2]-z,.004)
    a=lambda p: pl(p,.012,.009,[(-.040,.085),(-.024,.070),(.024,.070),(.040,.085),(.036,.220),(.020,.300),(-.020,.300),(-.036,.220)]); k=lambda p: pl(p,.020,.010,[(-.046,-.020),(-.026,-.052),(.026,-.052),(.046,-.020),(.036,.045),(.0,.066),(-.036,.045)],.0); st=lambda p: I(d(p)-.006,-.003-d(p),L2(T(p)[:,[0,2]])-.085,U(ab(T(p)[:,1]-.120)-.011,ab(T(p)[:,1]-.232)-.011)); br=lambda p: I(d(p)-.016,-d(p),box(T(p),(0,.055,-.06),(.014,.035,.06),.003))
    return Part(('shell',a),('plate',k),('rubber',st),('frame',br),seams=[lambda p:T(p)[:,1]-.245,lambda p:ab(T(p)[:,0])-.022],bolts=[(CA.out((s*.028,.10,-.07)),.005) for s in(-1,1)])
def guard():
    T=FA.to; d=body
    def pl(p): q=T(p); e=d(p)-.010; e=smax(e,q[:,0]*.80+ab(q[:,2])*.60-.064,.010); return cmax(cmax(I(e-.009,-e),poly(q[:,2],q[:,1],[(-.038,.085),(-.018,.060),(.018,.060),(.038,.085),(.032,.200),(.014,.225),(-.014,.225),(-.032,.200)]),.004),.004-q[:,0],.004)
    scr=lambda p: (lambda q: I(d(p)-.0235,.010-d(p),box(q,(.05,.140,0),(.05,.034,.016),.003)))(T(p)); li=lambda p:(lambda q: I(d(p)-.0245,.012-d(p),ab(q[:,1]-.118)-.0018,ab(q[:,2])-.011,-q[:,0]))(T(p)); st=lambda p: I(d(p)-.006,-.003-d(p),U(ab(T(p)[:,1]-.098)-.009,ab(T(p)[:,1]-.185)-.009))
    return Part(('shell',pl),('glass',scr),('lit',li),('rubber',st),seams=[lambda p:T(p)[:,1]-.195])
def chest():
    d=lambda p: body(p); A=lambda p: ab(p[:,0])
    def pl(p,o,th,pts): e=d(p)-o; e=smax(e,A(p)*.5-p[:,2]*.866-.150-o,.014); return cmax(cmax(I(e-th,-e),poly(A(p),p[:,1],pts),.005),p[:,2]+.02,.004)
    a=lambda p: pl(p,.012,.011,[(.006,1.275),(.060,1.262),(.128,1.300),(.142,1.365),(.105,1.440),(.050,1.452),(.006,1.420)]); b=lambda p: pl(p,.010,.009,[(-.01,1.160),(.052,1.160),(.095,1.190),(.110,1.245),(.060,1.250),(-.01,1.262)]); li=lambda p: I(d(p)-.0238,.010-d(p),ab(p[:,1]-1.405+.12*(p[:,0]-.08))-.0028,lim(p[:,0],.060,.108),p[:,2]); g=lambda p: I(d(p)-.012,-.004-d(p),poly(A(p),p[:,1],[(-.01,1.17),(.09,1.20),(.12,1.36),(.05,1.44),(-.01,1.43)]),p[:,2]+.02); st=lambda p: I(d(p)-.007,-.002-d(p),ab(A(p)-.098)-.017,1.36-p[:,1])
    return Part(('shell',a),('plate',b),('lit',li),('frame',g),('rubber',st),seams=[lambda p:p[:,1]-1.335-.2*A(p),lambda p:A(p)-.030],bolts=[((s*.118,1.35,-.12),.006) for s in(-1,1)])
def pack():
    d=body; A=lambda p: np.concatenate([ab(p[:,:1]),p[:,1:]],1)
    bx=lambda p: cmax(cmax(I(d(p)-.052,-.004-d(p)),poly(ab(p[:,0]),p[:,1],[(-.01,1.225),(.060,1.225),(.088,1.255),(.094,1.390),(.066,1.440),(-.01,1.440)]),.006),-p[:,2],.004); bx=(lambda g: lambda p: smax(g(p),p[:,2]-.198,.006))(bx)
    can=lambda p: cyl(A(p),(.062,1.250,.202),(.062,1.375,.200),.021,.006); band=lambda p: U(*[ring(A(p),(.062,y,.201),(0,1,0),.0205,.0035) for y in(1.275,1.350)]); mid=lambda p: cmax(box(p,(0,1.335,.200),(.032,.082,.016),.004),-U(*[box(p,(0,1.285+i*.016,.222),(.020,.0036,.012),.001) for i in range(5)]),.001); li=lambda p: box(p,(0,1.392,.2165),(.022,.0024,.0016),.0005); ant=lambda p: U(cap(p,(.078,1.40,.175),(.084,1.60,.190),.0030,.0018),cap(p,(.078,1.38,.170),(.0785,1.425,.177),.0068))
    pt=smooth([(.040,1.425,.160),(.046,1.475,.150),(.040,1.505,.120)]); hs=lambda p: tube(A(p),pt,.0085); st=lambda p: I(d(p)-.007,-.002-d(p),ab(ab(p[:,0])-.098)-.017,1.27-p[:,1])
    return Part(('plate',bx),('shell',can),('frame',band),('frame',mid),('lit',li),('steel',ant),('rubber',hs),('rubber',st),seams=[lambda p:p[:,1]-1.250,lambda p:p[:,2]-.165])
def spine(y0,y1,o):
    d=body; Y=np.linspace(y0,y1,o+1)
    def bl(p,g=.0045,z=.028): return U(*[cmax(cmax(I(d(p)-z,-.003-d(p)),poly(ab(p[:,0]),p[:,1],[(-.01,a+g),(.022,a+g),(.034,a+g+.012),(.030,b-g),(-.01,b-g+.004)]),.004),-p[:,2],.003) for a,b in zip(Y[:-1],Y[1:])])
    rod=lambda p: I(d(p)-.012,-.003-d(p),ab(p[:,0])-.020,lim(p[:,1],y0-.01,y1+.01),-p[:,2]); cb=lambda p: I(ab(d(p)-.010)-.005,ab(ab(p[:,0])-.043)-.005,lim(p[:,1],y0-.006,y1+.006),-p[:,2])
    return Part(('shell',bl),('frame',rod),('rubber',cb),seams=[lambda p:ab(p[:,0])-.012])
AT=Atlas(1024); FL=[]
def put(name,part,lo,hi,bone,h=.003,tris=500,err=.003,split=None):
    lo,hi=np.array(lo,float),np.array(hi,float); f=part.f; p,t=mesh(f,lo,hi,h,tris,err); print(name,len(p),'verts',len(t),'tris',flush=True); AT.add(name,p,t,f,part,bone); AT.parts[-1]['k']=1.6 if name in('helm','mask','lens') else 1
def around(F,a,b,r): Q=[F.out((x,y,z)) for x in(-r,r) for y in(a,b) for z in(-r,r)]; return np.min(Q,0),np.max(Q,0)
if __name__!='__main__' or 1:
    lo,hi=around(UA,-.07,.30,.075); put('armU',upper(),lo,hi,'upperL',.0028,620); lo,hi=around(FA,-.05,.285,.070); put('armF',fore(),lo,hi,'foreL',.0028,700); J,_=joints(); put('armH',hand(),J.reshape(-1,3).min(0)-.03,np.maximum(J.reshape(-1,3).max(0),bi('handL'))+.035,'handL',.0024,760)
    put('helm',helmet(),(-.14,1.52,-.21),(.14,1.86,.14),'head',.0030,1400,.003); put('lens',lens(),(-.12,1.62,-.20),(.12,1.82,.12),'head',.0026,1000,.002); put('mask',breather(),(-.115,1.56,-.19),(.115,1.73,.05),'head',.0026,1000,.002)
    lo,hi=around(UA,-.09,.16,.13); put('paul',pauldron(),lo,hi,'upperL',.0034,460); lo,hi=around(CA,-.07,.32,.11); put('shin',shin(),lo,hi,'calfL',.0034,460); lo,hi=around(FA,.03,.245,.085); put('guard',guard(),lo,hi,'foreL',.003,360)
    put('chest',chest(),(-.17,1.14,-.24),(.17,1.56,.04),'spine2',.0036,620); put('pack',pack(),(-.14,1.20,-.04),(.14,1.62,.25),'spine2',.0034,820); put('spA',spine(1.03,1.13,2),(-.06,1.0,0),(.06,1.15,.22),'spine',.003,150); put('spB',spine(1.135,1.225,2),(-.06,1.11,0),(.06,1.245,.22),'spine1',.003,150)
