# the droid: thin hard shells over a dark frame, joints with visible bolts, pistons and cables. Arms are the metal arms from gear.py
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'gear.py')).read().split("AT=Atlas(1024)")[0]) if '__file__' in globals() else None
d=bare; mir=lambda p: np.concatenate([ab(p[:,:1]),p[:,1:]],1); TH=Frame(bi('thighL'),bi('calfL'),(-1,0,0))
def dthigh():
    T=TH.to; L=TH.l; leg=lambda p: np.maximum(d(p),-T(p)[:,0]-.075)
    core=lambda p: (lambda q: cmax(L2(q[:,[0,2]]*np.array([1,.9]))-(.036-.02*q[:,1]+.0025*np.cos(q[:,1]*2*np.pi/.020)),lim(q[:,1],-.02,L-.02),.004))(T(p))
    front=lambda p: (lambda q: cmax(cmax(I(leg(p)-.008,-.004-leg(p)),poly(q[:,0],q[:,1],[(-.062,.080),(-.02,.055),(.052,.030),(.090,.060),(.080,.200),(.052,.330),(.020,.350),(-.030,.335),(-.050,.220)]),.005),q[:,2]+.004,.004))(T(p))
    outer=lambda p: (lambda q: cmax(cmax(I(leg(p)-.013,-.006-leg(p)),poly(q[:,2],q[:,1],[(-.030,.020),(.045,.010),(.075,.050),(.062,.170),(.030,.240),(-.012,.225),(-.034,.120)]),.005),.020-q[:,0],.004))(T(p))
    rear=lambda p: (lambda q: cmax(cmax(I(leg(p)-.004,-.007-leg(p)),poly(q[:,0],q[:,1],[(-.040,.150),(.048,.130),(.056,.230),(.040,.320),(-.020,.320),(-.040,.250)]),.005),.010-q[:,2],.004))(T(p))
    hip=lambda p: cyl(T(p),(-.02,.0,.0),(.088,.0,.0),.047,.006); hub=lambda p: cyl(T(p),(.086,0,0),(.098,0,0),.030,.004); rod=lambda p: U(cyl(T(p),(.012,.06,.055),(.004,L-.03,.040),.0075),cyl(T(p),(.030,.05,-.040),(.024,L-.05,-.040),.006)); slv=lambda p: cyl(T(p),(.012,.06,.055),(.008,.24,.047),.0125)
    li=lambda p: (lambda q: I(leg(p)-.03,-leg(p),ab(q[:,2]-.012)-.0028,lim(q[:,1],.070,.150),.02-q[:,0]))(T(p))
    return Part(('frame',core),('shell',front),('shell',outer),('plate',rear),('frame',hip),('steel',hub),('steel',rod),('frame',slv),('lit',li),seams=[lambda p:T(p)[:,1]-.275,lambda p:T(p)[:,0]-.020,lambda p:T(p)[:,1]-.105-T(p)[:,0]*.4],bolts=[(TH.out((.030,.31,-.06)),.006)])
def dcalf():
    T=CA.to; L=CA.l; leg=lambda p: np.maximum(d(p),-T(p)[:,0]-.075)
    hub=lambda p: cyl(T(p),(-.052,0,0),(.054,0,0),.043,.005); hc=lambda p: U(cyl(T(p),(.052,0,0),(.063,0,0),.030,.004),cyl(T(p),(-.061,0,0),(-.050,0,0),.030,.004)); pin=lambda p: cyl(T(p),(-.065,0,0),(.067,0,0),.010,.002)
    core=lambda p: (lambda q: cmax(L2(q[:,[0,2]])-(.027+.002*np.cos(q[:,1]*2*np.pi/.018)),lim(q[:,1],.02,L),.004))(T(p))
    cap_=lambda p: (lambda q: cmax(cmax(I(leg(p)-.020,-.007-leg(p)),poly(q[:,0],q[:,1],[(-.036,-.045),(.036,-.045),(.046,.0),(.034,.062),(.0,.080),(-.034,.062),(-.046,0)]),.005),q[:,2]+.022,.004))(T(p))
    sh=lambda p: (lambda q: cmax(cmax(I(leg(p)-.008,-.004-leg(p)),poly(q[:,0],q[:,1],[(-.040,.085),(-.016,.105),(.016,.105),(.040,.085),(.042,.200),(.032,.350),(-.032,.350),(-.042,.200)]),.005),q[:,2]-.004,.004))(T(p))
    bk=lambda p: (lambda q: cmax(cmax(cmax(I(leg(p)-.004,-.007-leg(p)),poly(q[:,0],q[:,1],[(-.044,.075),(.044,.075),(.048,.170),(.026,.270),(-.026,.270),(-.048,.170)]),.005),.014-q[:,2],.004),-box(q,(0,.165,.06),(.010,.050,.05),.003),.002))(T(p))
    rod=lambda p: cyl(T(p),(0,.22,.040),(0,L+.012,.040),.0065); s2=lambda p: U(*[cyl(T(p),(x,.26,.012),(x*.9,L,.004),.0055) for x in(-.034,.034)])
    li=lambda p:(lambda q: I(leg(p)-.03,-leg(p),ab(q[:,0]-.018)-.0024,lim(q[:,1],.150,.215),q[:,2]))(T(p))
    return Part(('frame',hub),('plate',hc),('steel',pin),('frame',core),('shell',cap_),('shell',sh),('shell',bk),('steel',rod),('steel',s2),('lit',li),seams=[lambda p:T(p)[:,1]-.300,lambda p:T(p)[:,1]-.012,lambda p:ab(T(p)[:,0])-.030],bolts=[(CA.out((0,.325,-.05)),.006)])
fc=bi('footL'); FT=Frame(fc*[1,0,1]+[0,0,0],fc*[1,0,1]+(bi('toeL')-fc)*[1,0,1],(-1,0,0)) # y towards the toes, z up or down
up=np.sign(FT.M[2,1])
def ft(p): q=FT.to(p); return np.stack([q[:,0],q[:,1],q[:,2]*up],1) # side, forward, up
def dfoot():
    hub=lambda p: cyl(p,fc-[.042,0,0],fc+[.042,0,0],.030,.005); sole=lambda p: cmax(box(ft(p),(0,.026,.014),(.041,.098,.012),.004),-box(ft(p),(0,.045,.0),(.06,.030,.007),.003),.002); up_=lambda p: (lambda q: cmax(cmax(box(q,(0,.045,.055),(.040,.090,.040),.012),.72*q[:,1]+.70*q[:,2]-.108,.008),.036-q[:,2]*1,.002))(ft(p)); heel=lambda p: cmax(box(ft(p),(0,-.062,.050),(.030,.024,.034),.008),-box(ft(p),(0,-.09,.055),(.010,.02,.02),.002),.002); an=lambda p: cap(p,fc,fc+(fc-bi('toeL'))*[0,.0,0]+[0,-.05,0],.026)
    return Part(('frame',hub),('rubber',sole),('shell',up_),('shell',heel),('frame',an),seams=[lambda p:ft(p)[:,1]-.020,lambda p:ab(ft(p)[:,0])-.022])
def dtoe():
    b=lambda p: cmax(cmax(box(ft(p),(0,.172,.026),(.041,.032,.024),.008),.55*ft(p)[:,1]+.83*ft(p)[:,2]-.137,.006),.012-ft(p)[:,2],.001); s_=lambda p: box(ft(p),(0,.172,.009),(.042,.034,.009),.004)
    return Part(('shell',b),('rubber',s_),seams=[lambda p:ab(ft(p)[:,0])-.022])
def dpelvis():
    M=mir; core=lambda p: smax(d(p)+.012,ab(p[:,1]-.965)-.085,.01); trunk=lambda p: cap(p,(0,.90,.0),(0,1.06,.005),.055); bar=lambda p: cyl(M(p),(0,.895,0),(.075,.895,0),.040,.005)
    fr=lambda p: cmax(cmax(I(d(p)-.012,.0-d(p)),poly(ab(p[:,0]),p[:,1],[(-.01,.870),(.018,.875),(.050,.950),(.110,1.000),(.105,1.040),(.045,1.035),(-.01,1.010)]),.005),p[:,2]+.02,.004); bk=lambda p: cmax(cmax(I(d(p)-.012,.0-d(p)),poly(ab(p[:,0]),p[:,1],[(-.01,.905),(.030,.920),(.070,.965),(.110,1.000),(.105,1.045),(.040,1.060),(-.01,1.060)]),.005),.02-p[:,2],.004); sd=lambda p: cmax(cmax(I(d(p)-.018,.004-d(p)),poly(p[:,2],p[:,1],[(-.050,.985),(.050,.985),(.040,1.045),(-.040,1.045)]),.004),.10-ab(p[:,0]),.004); cb=lambda p: tube(M(p),smooth([(.040,.93,-.075),(.075,.90,-.082),(.10,.915,-.05)]),.006)
    return Part(('frame',lambda p:cmax(core(p),ab(p[:,0])-.11,.006)),('frame',trunk),('frame',bar),('shell',fr),('shell',bk),('plate',sd),('rubber',cb),seams=[lambda p:p[:,1]-.985-ab(p[:,0])*.3,lambda p:ab(p[:,0])-.030],bolts=[((s*.085,1.01,-.09),.005) for s in(-1,1)])
def dbelly():
    core=lambda p: (lambda r: cmax(r,ab(p[:,1]-1.150)-.105,.004))(d(p)+.036-.003*np.cos(p[:,1]*2*np.pi/.020)); ab_=lambda p: U(*[cmax(cmax(I(d(p)-.004,-.026-d(p)),poly(ab(p[:,0]),p[:,1],[(-.01,y),(.040,y+.004),(.052,y+.030),(-.01,y+.034)]),.004),p[:,2]+.02,.003) for y in(1.075,1.117,1.159)]); bk=lambda p: U(*[cmax(cmax(I(d(p)-.004,-.030-d(p)),poly(ab(p[:,0]),p[:,1],[(-.01,y),(.026,y),(.036,y+.016),(.024,y+.034),(-.01,y+.034)]),.004),-p[:,2],.003) for y in(1.065,1.107,1.149,1.191)])
    P1=smooth([(.105,1.045,-.02),(.112,1.12,-.040),(.120,1.20,-.050),(.128,1.27,-.05)]); P2=smooth([(.085,1.045,.050),(.100,1.13,.066),(.096,1.20,.080),(.100,1.27,.085)]); cb=lambda p: U(tube(mir(p),P1*[.86,1,1],.0085),tube(mir(p),P2*[.86,1,1],.0085)); rod=lambda p: cyl(mir(p),(.085,1.045,.010),(.105,1.27,.015),.0075)
    return Part(('frame',core),('plate',ab_),('plate',bk),('rubber',cb),('steel',rod))
def dchest():
    core=lambda p: cmax(cmax(d(p)+.010,poly(ab(p[:,0]),p[:,1],[(-.01,1.255),(.125,1.255),(.165,1.33),(.165,1.47),(.08,1.50),(-.01,1.50)]),.006),ab(p[:,0])-.150,.006)
    out=lambda p: smax(d(p)-.010,ab(p[:,0])*.45-p[:,2]*.89-.132,.016)
    win=lambda p: poly(ab(p[:,0]),p[:,1],[(-.01,1.305),(.026,1.305),(.046,1.345),(.040,1.415),(.026,1.428),(-.01,1.428)])
    fr=lambda p: cmax(cmax(cmax(I(out(p),-.012-out(p)),poly(ab(p[:,0]),p[:,1],[(-.01,1.262),(.060,1.262),(.112,1.290),(.140,1.340),(.150,1.410),(.120,1.452),(.052,1.470),(.034,1.448),(-.01,1.448)]),.006),p[:,2]+.01,.004),-win(p),.005); gl=lambda p: I(out(p)+.005,-.016-out(p),win(p)-.004,p[:,2]); li=lambda p: I(out(p)-.02,-.03-out(p),ab(p[:,1]-1.366)-.0030,ab(p[:,0])-.022,p[:,2])
    bk=lambda p: cmax(cmax(cmax(I(d(p)-.014,-d(p)),poly(ab(p[:,0]),p[:,1],[(-.01,1.255),(.050,1.255),(.100,1.300),(.145,1.350),(.140,1.440),(.090,1.480),(-.01,1.480)]),.006),.015-p[:,2],.004),-U(*[box(p,(0,1.40+i*.014,.16),(.050,.0042,.09),.001) for i in range(5)]),.002); col=lambda p: cmax(cmax(I(d(p)-.016,.004-d(p)),lim(p[:,1],1.462,1.508),.004),ab(p[:,0])-.115,.004); bx=lambda p: cmax(box(p,(0,1.325,.165),(.040,.036,.016),.005),-U(*[box(p,(-.024+i*.016,1.325,.185),(.0045,.024,.012),.001) for i in range(4)]),.001); hs=lambda p: tube(mir(p),smooth([(.050,1.300,.150),(.088,1.27,.130),(.098,1.24,.09)]),.007); sk=lambda p: L2(mir(p)-np.array([.190,1.430,.025]))-.036; cl=lambda p: cyl(mir(p),(.09,1.445,.022),(.185,1.432,.025),.022,.004)
    return Part(('frame',core),('shell',fr),('glass',gl),('shell',bk),('plate',col),('plate',bx),('rubber',hs),('frame',sk),('frame',cl),('lit',li),seams=[lambda p:p[:,1]-1.318-ab(p[:,0])*.35,lambda p:ab(p[:,0])-.072-(p[:,1]-1.3)*.25],bolts=[((s*.115,1.40,-.12),.006) for s in(-1,1)]+[((s*.10,1.36,.15),.006) for s in(-1,1)])
def dneck():
    c=lambda p: cap(p,(0,1.47,.018),(0,1.60,-.002),.036)+.0025*np.cos(p[:,1]*2*np.pi/.016); cb=lambda p: tube(mir(p),smooth([(.040,1.475,.065),(.050,1.53,.055),(.040,1.60,.045)]),.0068); r=lambda p: cyl(mir(p),(.036,1.470,-.030),(.034,1.60,-.040),.0065); return Part(('frame',c),('rubber',cb),('steel',r))
def skull(p,o): # the form under both heads
    q=mir(p); e=ell(p,(0,1.700,-.012),(.078,.108,.108)); j=ell(p,(0,1.640,-.060),(.056,.066,.070)); s=smin(e,j,.045)-o; s=smax(s,q[:,0]*.80-p[:,2]*.60-.112-o,.016); return smax(s,q[:,0]*.94+(p[:,1]-1.70)*.34-.076-o,.012)
def dheadA():
    S=skull; vis=lambda p: cmax(poly(p[:,2],p[:,1],[(-.21,1.652),(-.10,1.646),(-.030,1.668),(-.012,1.700),(-.035,1.722),(-.10,1.730),(-.21,1.726)]),p[:,2]+.010,.002); sh=lambda p: cmax(cmax(I(S(p,.006),-S(p,-.008)),poly(p[:,2],p[:,1],[(-.21,1.655),(-.09,1.640),(-.030,1.630),(.030,1.632),(.075,1.655),(.13,1.70),(.13,1.86),(-.21,1.86)]),.004),-vis(p),.003); gl=lambda p: I(S(p,.001),-S(p,-.012),vis(p)-.003); li=lambda p: I(S(p,.02),-S(p,-.03),ab(p[:,1]-1.690)-.0030,p[:,2]+.055)
    jaw=lambda p: cmax(I(S(p,.003),-S(p,-.010)),poly(p[:,2],p[:,1],[(-.21,1.572),(-.060,1.578),(-.045,1.628),(-.10,1.636),(-.21,1.648)]),.004); inn=lambda p: cmax(S(p,-.007),1.585-p[:,1],.006); ear=lambda p: cyl(mir(p),(.060,1.678,.016),(.092,1.678,.016),.028,.004); e2=lambda p: cyl(mir(p),(.060,1.678,.016),(.097,1.678,.016),.014,.003); rdg=lambda p: cmax(cmax(I(S(p,.012),-S(p,-.002)),ab(p[:,0])-.012,.003),1.760-p[:,1]-.4*np.maximum(0,p[:,2]),.004)
    return Part(('shell',sh),('glass',gl),('plate',jaw),('frame',inn),('frame',ear),('plate',e2),('plate',rdg),('lit',li),seams=[lambda p:p[:,2]-.030,lambda p:ab(p[:,0])-.040-(1.80-p[:,1])*.10])
def dheadB():
    S=skull; q=mir; eye=lambda p: poly(ab(p[:,0]),p[:,1],[(.008,1.672),(.034,1.680),(.066,1.702),(.060,1.708),(.030,1.694),(.008,1.684)]); slot=lambda p: cmax(eye(p)-.006,p[:,2]+.03,.002)
    dome=lambda p: cmax(cmax(I(S(p,.010),-S(p,-.008)),poly(p[:,2],p[:,1],[(-.21,1.706),(-.115,1.700),(-.040,1.660),(.040,1.640),(.090,1.640),(.14,1.67),(.14,1.86),(-.21,1.86)]),.004),-slot(p),.002); mask=lambda p: cmax(cmax(I(S(p,.004),-S(p,-.010)),poly(p[:,2],p[:,1],[(-.21,1.570),(-.060,1.570),(-.030,1.610),(-.030,1.668),(-.11,1.704),(-.21,1.712)]),.004),-slot(p),.002); gl=lambda p: I(S(p,-.003),-S(p,-.015),slot(p)-.003); li=lambda p: I(eye(p)-.0012,p[:,2]+.03)
    brow=lambda p: cmax(cmax(I(S(p,.022),-S(p,0)),poly(ab(p[:,0]),p[:,1],[(-.01,1.698),(.030,1.706),(.080,1.730),(.076,1.742),(.030,1.726),(-.01,1.730)]),.004),p[:,2]+.02,.003); fin=lambda p: (lambda x: cmax(ab(x[:,0]-.062-(x[:,1]-1.72)*.22)-.0038,poly(x[:,2],x[:,1],[(-.050,1.715),(-.010,1.700),(.045,1.800),(.105,1.905),(.040,1.830),(-.030,1.752)]),.003))(q(p)); ear=lambda p: cyl(q(p),(.058,1.700,-.012),(.090,1.700,-.012),.026,.004); inn=lambda p: cmax(S(p,-.007),1.585-p[:,1],.006); gd=lambda p: U(*[cmax(cmax(I(S(p,o),.008-S(p,o)-.016),lim(p[:,1],a,b),.003),.015-p[:,2]-0*o,.003) for o,a,b in((.020,1.632,1.662),(.031,1.604,1.638))]); vt=lambda p: mask(p)
    m2=lambda p: cmax(vt(p),-U(*[box(q(p),(.016+i*.0,1.606+i*.013,-.13),(.013,.0030,.05),.001) for i in range(3)]),.001)
    return Part(('shell',dome),('plate',m2),('glass',gl),('shell',brow),('steel',fin),('frame',ear),('frame',inn),('plate',gd),('lit',li),seams=[lambda p:ab(p[:,0])-.020,lambda p:p[:,2]-.035])
AT=Atlas(1024)
def put(name,part,lo,hi,bone,h=.003,tris=500,err=.003): f=part.f; p,t=mesh(f,np.array(lo,float),np.array(hi,float),h,tris,err); print(name,len(p),'verts',len(t),'tris',flush=True); AT.add(name,p,t,f,part,bone); AT.parts[-1]['k']=1.7 if 'Head' in name else 1.2 if 'Chest' in name else 1
def around(F,a,b,r): Q=[F.out((x,y,z)) for x in(-r,r) for y in(a,b) for z in(-r,r)]; return np.min(Q,0),np.max(Q,0)
def build():
    put('dThigh',dthigh(),*around(TH,-.06,.39,.11),'thighL',.0036,900); put('dCalf',dcalf(),*around(CA,-.06,.42,.085),'calfL',.0032,1000); put('dFoot',dfoot(),(-.24,-.01,-.16),(-.03,.16,.13),'footL',.003,480); put('dToe',dtoe(),(-.24,-.01,-.24),(-.05,.08,-.08),'toeL',.003,160)
    put('dPelvis',dpelvis(),(-.18,.82,-.17),(.18,1.09,.19),'pelvis',.0036,800); put('dBelly',dbelly(),(-.16,1.02,-.17),(.16,1.29,.19),'spine1',.0036,900); put('dChest',dchest(),(-.24,1.22,-.21),(.24,1.53,.22),'spine2',.0038,1700); put('dNeck',dneck(),(-.08,1.44,-.07),(.08,1.62,.1),'neck',.003,300); put('dHeadA',dheadA(),(-.12,1.55,-.2),(.12,1.86,.14),'head',.0028,1200,.002); put('dHeadB',dheadB(),(-.14,1.55,-.2),(.14,1.93,.15),'head',.0026,1700,.002)
