# the spider tank: shaped in metres, stored at a quarter of its size so that bevels, seams, dirt and wear keep the right scale. Front is -z, up is y
import sys,os,pickle,time
from multiprocessing import get_context
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'gear.py')).read().split("AT=Atlas(1024)")[0]) if '__file__' in globals() else None
Z=4.; mx=lambda p: np.concatenate([ab(p[:,:1]),p[:,1:]],1)
big=lambda g: (lambda p: g(p*Z)/Z)
class TPart(Part):
    def __init__(s,*m,seams=(),bolts=(),paint=None): super().__init__(*[(n,big(g)) for n,g in m],seams=[big(g) for g in seams],bolts=[(np.asarray(c)/Z,r/Z) for c,r in bolts]); s.paint=paint
MAT.update(bone=(.52,.51,.48,.44,.0,1),warm=(.9,.9,.9,.4,0,0))
def rot(p,c,ax,deg):
    """turns the space around an axis, so that a part can sit at an angle"""
    a=np.radians(deg); q=p-np.asarray(c); i,j=[(1,2),(2,0),(0,1)][ax]; o=q.copy(); o[:,i]=np.cos(a)*q[:,i]+np.sin(a)*q[:,j]; o[:,j]=-np.sin(a)*q[:,i]+np.cos(a)*q[:,j]; return o
def grid(v,s): return (np.mod(v/s,1)-.5)*s
# ---- hull
PROF=[(-1.52,2.02),(-1.34,1.84),(.95,1.80),(1.22,2.02),(1.24,2.55),(.80,2.88),(-.30,2.94),(-1.08,2.62),(-1.52,2.28)]
def body(p,o=0.):
    x=ab(p[:,0]); a=poly(p[:,2],p[:,1],PROF)-o; b=x+.42*np.maximum(0,p[:,1]-2.42)+.55*np.maximum(0,2.12-p[:,1])+.30*np.maximum(0,-p[:,2]-.95)-.80-o; return cmax(a,b*.93,.05)
def sh(p,o,reg,t=.05,bev=.022): return cmax(I(body(p,o),-body(p,o-t)),reg,bev)
def hull():
    nose=lambda p: sh(p,.055,poly(p[:,2],ab(p[:,0]),[(-1.7,-.1),(-.52,-.1),(-.52,.40),(-.72,.60),(-1.7,.52)]),.10); nose_=lambda p: cmax(cmax(nose(p),2.32-p[:,1],.02),-box(mx(p),(.30,2.70,-1.12),(.085,.16,.16),.02),.012)
    deck=lambda p: cmax(cmax(sh(p,.05,poly(p[:,2],ab(p[:,0]),[(-.46,-.1),(.72,-.1),(.72,.40),(.55,.50),(-.40,.50),(-.46,.44)]),.09),2.6-p[:,1],.02),-(L2((p-[0,0,.10])[:,[0,2]])-.335),.014)
    side=lambda p: cmax(sh(p,.06,poly(p[:,2],p[:,1],[(-1.18,2.36),(-.66,2.36),(-.56,2.46),(.36,2.46),(.46,2.36),(1.10,2.36),(1.10,2.60),(.74,2.80),(-.34,2.86),(-1.0,2.60)]),.10),.545-ab(p[:,0]),.02)
    low=lambda p: cmax(sh(p,.075,poly(p[:,2],p[:,1],[(-.46,1.88),(.46,1.88),(.50,1.96),(.50,2.22),(.40,2.32),(-.40,2.32),(-.50,2.22),(-.50,1.96)]),.12),.5-ab(p[:,0]),.02); lowc=lambda p: cmax(low(p),-box(p,(0,2.10,0),(2,.115,.33),.03),.012)
    slats=lambda p: U(*[box(rot(mx(p),(.80,2.01+i*.058,0),2,35),(0,0,0),(.055,.008,.32),.004) for i in range(4)])
    belly=lambda p: cmax(box(p,(0,1.86,-.05),(.46,.10,1.05),.05),-box(mx(p),(.20,1.76,-.05),(.11,.03,.80),.01),.012)
    hat=lambda p: U(cmax(cyl(p,(0,2.86,.10),(0,3.045,.10),.30,.03),-ring(p,(0,3.05,.10),(0,1,0),.225,.012),.008)); hub=lambda p: U(cyl(p,(0,3.0,.10),(0,3.075,.10),.075,.012),*[box(rot(p,(0,3.055,.10),1,a),(.15,0,0),(.075,.012,.014),.006) for a in(0,120,240)],cyl(p,(-.12,3.02,.415),(.12,3.02,.415),.03,.006))
    rim=lambda p: cmax(cyl(p,(0,2.84,.10),(0,2.995,.10),.375,.012),.318-L2((p-[0,0,.10])[:,[0,2]]),.008)
    peri=lambda p: U(*[cmax(box(rot(p,(0,2.99,.10),1,a),(0,.02,-.46),(.075,.055,.05),.012),-box(rot(p,(0,2.99,.10),1,a),(0,.03,-.52),(.055,.028,.03),.004),.005) for a in(38,-38)]); pgl=lambda p: U(*[box(rot(p,(0,2.99,.10),1,a),(0,.03,-.489),(.055,.028,.006),.002) for a in(38,-38)])
    drum=lambda p: (lambda q: U(cyl(q,(1.0,1.86,.9),(1.0,2.56,.9),.235,.02),cyl(q,(1.0,1.94,.9),(1.0,2.04,.9),.275,.015),cyl(q,(1.0,2.38,.9),(1.0,2.48,.9),.275,.015),cap(q,(.55,2.2,.9),(1.0,2.2,.9),.23)))(np.stack([ab(p[:,0]),p[:,1],ab(p[:,2])],1)); dcap=lambda p: (lambda q: U(cyl(q,(1.0,2.56,.9),(1.0,2.615,.9),.19,.018),cyl(q,(1.0,1.80,.9),(1.0,1.86,.9),.17,.015)))(np.stack([ab(p[:,0]),p[:,1],ab(p[:,2])],1))
    smoke=lambda p: (lambda q: U(*[cmax(cyl(rot(q,(.66,2.76,-.50+i*.125),0,0),(0,0,0),(.20,.20,-.12),.047,.008),-cyl(q-np.array([.66,2.76,-.50+i*.125]),(.16,.16,-.096),(.24,.24,-.144),.036,.003),.004) for i in range(4)]))(mx(p)); sbed=lambda p: box(mx(p),(.67,2.74,-.31),(.06,.045,.27),.015)
    hd=lambda p: (lambda q: cmax(box(q,(.565,2.20,-1.40),(.095,.075,.13),.02),-box(q,(.565,2.20,-1.54),(.075,.055,.05),.008),.006))(mx(p)); hl=lambda p: box(mx(p),(.565,2.20,-1.492),(.072,.052,.008),.002)
    hose=lambda p: (lambda q: U(tube(q,smooth([(.52,2.60,-1.05),(.70,2.70,-1.00),(.88,2.70,-.92),(.94,2.60,-.90)]),.028),tube(q,smooth([(.62,2.66,.80),(.80,2.72,.86),(.92,2.68,.90),(.97,2.58,.90)]),.028),tube(q,smooth([(.60,1.93,-.52),(.74,1.80,-.62),(.90,1.78,-.80),(1.0,1.82,-.90)]),.030),tube(q,smooth([(.60,1.93,.52),(.74,1.80,.62),(.90,1.78,.80),(1.0,1.82,.90)]),.030),tube(q,smooth([(.10,1.79,-.95),(.12,1.735,-.55),(.10,1.735,.1),(.16,1.75,.6),(.30,1.82,1.0)]),.026)))(mx(p))
    grab=lambda p: (lambda q: U(tube(q,[(.44,2.94,.46),(.44,3.02,.46),(.44,3.02,.66),(.44,2.92,.66)],.013),tube(q,[(.10,2.56,-1.30),(.10,2.64,-1.34),(.24,2.64,-1.34),(.24,2.56,-1.30)],.013)))(mx(p)); hook=lambda p: U(ring(mx(p),(.34,1.90,-1.44),(1,0,0),.055,.020))
    box1=lambda p: cmax(box(p,(-.36,2.99,.60)*np.ones(3),(.12,.065,.09),.015),-box(p,(-.36,3.06,.60),(.095,.012,.065),.004),.005); ant=lambda p: U(cyl(p,(.50,2.80,.62),(.50,3.02,.62),.030,.006),cap(p,(.50,3.0,.62),(.52,3.58,.74),.0085,.006),cyl(p,(.50,3.02,.62),(.503,3.09,.632),.018,.004))
    li=lambda p: (lambda q: I(ab(q[:,1]-2.285)-.011,lim(q[:,2],-.30,.30),.6-q[:,0],body(p,-.0)-.1))(mx(p))
    num=label('07',(.30,.24))
    def paint(p):
        q=p*Z; m=num(q[:,2]*-np.sign(q[:,0])+.30,(q[:,1]-2.59))*(ab(q[:,0])>.56); s=((np.mod((q[:,0]+q[:,2])/.13,1)<.5)&(q[:,2]>.50)&(q[:,2]<.72)&(ab(q[:,0])<.5)&(q[:,1]>2.85)&(body(q)<.056)).astype(float); return [(m,(.62,.61,.57)),(s*.9,(.50,.27,.035))]
    return TPart(('frame',lambda p: body(p,-.03)),('shell',nose_),('bone',deck),('shell',side),('plate',lowc),('steel',slats),('frame',belly),('shell',hat),('steel',hub),('frame',rim),('frame',peri),('glass',pgl),('frame',drum),('plate',dcap),('frame',smoke),('plate',sbed),('plate',hd),('warm',hl),('rubber',hose),('steel',grab),('steel',hook),('plate',box1),('frame',ant),('lit',li),
        seams=[lambda p:p[:,2]+.98,lambda p:p[:,2]-.02+9*(ab(p[:,0])<.56),lambda p:p[:,1]-2.62+9*(ab(p[:,0])<.56),lambda p:ab(p[:,0])-.34],bolts=[((s*x,y,z),.018) for s in(-1,1) for x,y,z in[(.46,2.97,-.36),(.46,2.95,.44),(.47,2.42,-1.50),(.90,2.42,-.60),(.90,2.42,.50),(.92,2.24,-.42),(.92,2.24,.42),(.95,1.97,-.42),(.95,1.97,.42)]],paint=paint)
def label(t,size):
    from PIL import Image,ImageDraw,ImageFont
    f=ImageFont.truetype(FONT,150); im=Image.new('L',(256,192)); d=ImageDraw.Draw(im); d.text((128,96),t,fill=255,font=f,anchor='mm'); a=np.asarray(im)/255.; h,w=a.shape
    def g(u,v): x=(u/size[0]+.5)*w; y=(.5-v/size[1])*h; ok=(x>1)&(x<w-2)&(y>1)&(y<h-2); return np.where(ok,map_coordinates(a,[np.clip(y,0,h-1),np.clip(x,0,w-1)],order=1),0)
    return g
# ---- head: a turning cluster of lenses. Pivot at (0,2.1,-1.2)
HC=np.array([0,2.10,-1.56])
def head():
    c=HC; ball=lambda p: L2(p-c)-.36; r2=lambda p: L2((p-c)[:,:2])
    neck=lambda p: U(cyl(p,(0,2.1,-1.55),(0,2.1,-1.10),.24,.02),*[cyl(p,(0,2.1,z),(0,2.1,z-.035),.275,.012) for z in(-1.14,-1.21,-1.28)])
    shell=lambda p: cmax(cmax(I(ell(p,c,(.46,.42,.43)),-ell(p,c,(.40,.36,.37))),poly(p[:,2],p[:,1],[(-2.1,2.20),(-1.64,2.16),(-1.42,2.06),(-1.20,2.10),(-1.20,2.6),(-2.1,2.6)]),.02),-(cap(p,(0,2.17,-2.2),(0,2.17,-1.6),.205)),.02)
    chin=lambda p: cmax(cmax(I(ell(p,c,(.44,.41,.42)),-ell(p,c,(.38,.35,.36))),poly(p[:,2],p[:,1],[(-2.1,1.5),(-1.24,1.5),(-1.24,1.96),(-1.46,1.98),(-1.70,2.02),(-2.1,2.02)]),.02),-U(cap(p,(0,2.17,-2.2),(0,2.17,-1.6),.205),box(mx(p),(.17,1.90,-1.9),(.10,.022,.3),.01)),.016)
    L=[((0,2.17),.150,-1.985),((.265,2.05),.070,-1.90),((-.250,2.03),.085,-1.90),((-.285,2.225),.045,-1.86)]
    def tub(p): return U(*[cmax(cyl(p,(x,y,-1.60),(x,y,z),r+.040,.014),-cyl(p,(x,y,z+.075),(x,y,z-.1),r,.004),.006) for (x,y),r,z in L])
    rings=lambda p: U(*[ring(p,(x,y,z+.030),(0,0,1),r+.036,.010) for (x,y),r,z in L]); gl=lambda p: U(*[cmax(L2(p-[x,y,z+.055+r*1.6])-r*1.72,L2((p-[x,y,0])[:,:2])-r*1.02,.002) for (x,y),r,z in L])
    iris=lambda p: U(*[ab(L2((p-[x,y,0])[:,:2])-r*.52)-r*.085 for (x,y),r,z in L[:1]],L2((p-[.265,2.05,0])[:,:2])-.022,L2((p-[-.25,2.03,0])[:,:2])-.030,L2((p-[-.285,2.225,0])[:,:2])-.016); li=lambda p: I(iris(p),gl(p)-.004,p[:,2]+1.7)
    brow=lambda p: cmax(cmax(poly(p[:,2],p[:,1],[(-2.10,2.375),(-1.98,2.42),(-1.55,2.555),(-1.30,2.50),(-1.30,2.44),(-1.55,2.49),(-1.98,2.36)]),ab(p[:,0])-.27+.25*np.maximum(0,-p[:,2]-1.7),.02),-box(p,(0,2.6,-1.55),(.05,.2,.12),.01),.01)
    cab=lambda p: U(*[tube(p*[s,1,1],smooth([(.30,2.25,-1.34),(.42,2.24,-1.44),(.44,2.13,-1.60),(.36,2.06,-1.74)]),.018) for s in(-1,1)])
    return TPart(('frame',ball),('frame',neck),('shell',shell),('plate',chin),('frame',tub),('steel',rings),('glass',gl),('shell',brow),('rubber',cab),('lit',li),seams=[lambda p:p[:,2]+1.50,lambda p:ab(p[:,0])-.24+9*(p[:,1]<2.2),lambda p:p[:,1]-1.835,lambda p:ab(p[:,0])-.07+9*(p[:,1]>1.835)],bolts=[((s*.33,2.35,-1.62),.014) for s in(-1,1)]+[((s*.30,1.86,-1.62),.014) for s in(-1,1)])
# ---- gun, right side, pivot (.98,1.93,-1.15)
def gun():
    g=np.array([.98,1.92,0]); T=lambda p: p-g
    rec=lambda p: (lambda q: cmax(box(q,(0,0,-1.18),(.135,.150,.33),.03),-.72*q[:,1]+.69*ab(q[:,0])-.155,.02))(T(p)); arm=lambda p: (lambda q: cmax(box(q,(.0,.115,-1.13),(.165,.060,.25),.02),-box(q,(0,.19,-1.13),(.09,.03,.15),.01),.01))(T(p)); trun=lambda p: cyl(T(p),(-.28,0,-1.15),(.19,0,-1.15),.085,.012); hubc=lambda p: U(cyl(T(p),(.18,0,-1.15),(.215,0,-1.15),.105,.014))
    B=[(0,.045),(.040,-.030),(-.040,-.030)]; bar=lambda p: U(*[cmax(cyl(T(p),(x,y,-1.45),(x,y,-2.10),.024,.004),-cyl(T(p),(x,y,-2.02),(x,y,-2.2),.0145,.002),.002) for x,y in B]); clamp=lambda p: U(*[cyl(T(p),(0,0,z),(0,0,z-.035),.088,.008) for z in(-1.62,-1.82,-2.02)])
    shr=lambda p: (lambda q: (lambda r,a: cmax(cmax(I(r-.118,.100-r),lim(q[:,2],-1.66,-1.44),.008),-I(ab(grid(a*.11,.115))-.030,lim(q[:,2],-1.62,-1.52)),.006))(L2(q[:,:2]),np.arctan2(q[:,0],q[:,1])))(T(p)); mo_=lambda p: U(cyl(T(p),(0,-.0,-1.42),(0,0,-1.52),.125,.02))
    feed=lambda p: (lambda q: cap(q,(-.10,.02,-1.05),(-.26,.16,-.98),.062))(T(p)); fee2=lambda p: U(*[ring(T(p),(-.13-.045*i,.045+.040*i,-1.037+.02*i),(-.16,.14,.07),.062,.013) for i in range(3)]); sight=lambda p: cmax(box(T(p),(.0,.20,-1.30),(.040,.040,.09),.01),-cyl(T(p),(0,.20,-1.37),(0,.20,-1.5),.026,.002),.003); sg=lambda p: cyl(T(p),(0,.20,-1.365),(0,.20,-1.378),.027,.001)
    li=lambda p: (lambda q: I(ab(q[:,1]+.02)-.010,lim(q[:,2],-1.36,-1.24),.12-q[:,0],q[:,0]-.15))(T(p))
    return TPart(('plate',rec),('shell',arm),('steel',trun),('plate',hubc),('steel',bar),('frame',clamp),('frame',shr),('frame',mo_),('rubber',feed),('frame',fee2),('frame',sight),('glass',sg),('lit',li),seams=[lambda p:p[:,2]+1.30,lambda p:p[:,1]-1.86],bolts=[((1.115,1.99,-1.42),.012),((1.115,1.99,-.92),.012)])
# ---- rear pod: engine, coolers and rockets
def pod():
    P=[(1.10,2.30),(1.30,2.18),(2.12,2.24),(2.30,2.42),(2.30,3.30),(2.10,3.46),(1.44,3.46),(1.10,3.22)]
    bd=lambda p,o=0: cmax(poly(p[:,2],p[:,1],P)-o,(ab(p[:,0])+.45*np.maximum(0,p[:,1]-3.16)+.5*np.maximum(0,2.42-p[:,1])-.76-o)*.92,.05)
    bay=lambda p: box(mx(p),(.365,2.86,2.36),(.285,.40,.26),.03); core=lambda p: cmax(bd(p,-.03),-bay(p),.012)
    top=lambda p: cmax(cmax(I(bd(p,.045),-bd(p,-.05)),3.28-p[:,1],.02),-U(*[box(mx(p),(.30,3.5,1.40+i*.26),(.155,.2,.105),.02) for i in range(3)]),.014); lids=lambda p: U(*[cmax(box(mx(p),(.30,3.462,1.40+i*.26),(.140,.030,.092),.012),-box(mx(p),(.30,3.498,1.40+i*.26),(.10,.012,.06),.006),.006) for i in range(3)])
    side=lambda p: cmax(cmax(I(bd(p,.055),-bd(p,-.06)),poly(p[:,2],p[:,1],[(1.18,2.42),(2.0,2.42),(2.16,2.56),(2.16,3.10),(2.04,3.22),(1.44,3.22),(1.18,3.04)]),.022),.5-ab(p[:,0]),.02); sidec=lambda p: cmax(side(p),-box(mx(p),(.86,2.78,1.52),(.10,.23,.22),.03),.014)
    slat=lambda p: U(*[box(rot(mx(p),(.765,2.60+i*.072,1.52),2,-38),(0,0,0),(.050,.009,.215),.004) for i in range(6)])
    frame=lambda p: cmax(cmax(I(bd(p,.045),-bd(p,-.06)),2.16-p[:,2],.02),-box(mx(p),(.365,2.86,2.36),(.30,.415,.30),.03),.014)
    rad=lambda p: (lambda q: U(box(q,(.365,2.86,2.10),(.275,.39,.03),.01),*[box(q,(.365,2.52+i*.0755,2.15),(.27,.011,.045),.004) for i in range(10)]))(mx(p))
    pipe=lambda p: (lambda q: U(tube(q,smooth([(.60,2.30,1.30),(.86,2.36,1.22),(.90,2.62,1.18),(.90,3.02,1.22),(.86,3.22,1.34)]),.062)))(mx(p)); tip=lambda p: (lambda q: cmax(cyl(q,(.86,3.18,1.33),(.86,3.44,1.50),.082,.012),-cyl(q,(.86,3.34,1.435),(.86,3.6,1.60),.066,.003),.004))(mx(p)); clip=lambda p: U(*[ring(mx(p),(.90,y,1.185),(0,1,0),.070,.014) for y in(2.70,2.98)])
    hose=lambda p: (lambda q: U(tube(q,smooth([(.30,2.62,1.18),(.34,2.58,1.02),(.36,2.72,.92),(.36,2.84,.80)]),.040),tube(q,smooth([(.46,2.60,1.18),(.50,2.55,1.0),(.52,2.64,.92),(.52,2.76,.78)]),.028)))(mx(p)); tank_=lambda p: U(cap(p,(-.42,2.20,1.60),(.42,2.20,1.60),.13)); band=lambda p: U(*[ring(p,(x,2.20,1.60),(1,0,0),.132,.016) for x in(-.3,0,.3)]); neck=lambda p: box(p,(0,2.55,1.12),(.50,.26,.14),.04)
    glow=lambda p: (lambda q: I(box(q,(.365,2.86,2.10),(.272,.387,.034),.002),2.12-q[:,2]))(mx(p)); step=lambda p: tube(mx(p),[(.52,2.24,2.18),(.52,2.16,2.30),(.18,2.16,2.30),(.18,2.24,2.18)],.016)
    def paint(p):
        q=p*Z; s=((np.mod((ab(q[:,0])+q[:,1])/.12,1)<.5)&(q[:,2]>2.31)).astype(float); return [(s*.9,(.50,.27,.035))]
    return TPart(('frame',core),('shell',top),('plate',lids),('shell',sidec),('steel',slat),('plate',frame),('steel',rad),('steel',pipe),('frame',tip),('steel',clip),('rubber',hose),('plate',tank_),('steel',band),('frame',neck),('steel',step),('lit',glow),seams=[lambda p:p[:,2]-1.80,lambda p:p[:,1]-2.50+9*(ab(p[:,0])<.7),lambda p:ab(p[:,0])],bolts=[((s*.815,y,z),.016) for s in(-1,1) for y,z in((2.50,1.27),(2.50,1.98),(3.12,1.98),(3.12,1.50))]+[((s*x,y,2.345),.014) for s in(-1,1) for x,y in((.70,2.5),(.70,3.2))],paint=paint)
# one flap over the cooler, right side, hinge at (.365,3.27,2.33)
def flap():
    b=lambda p: cmax(box(p,(.365,2.86,2.375),(.300,.415,.030),.02),-U(*[box(p,(.365,2.60+i*.13,2.41),(.21,.030,.022),.010) for i in range(5)]),.010); sl=lambda p: U(*[box(rot(p,(.365,2.60+i*.13,2.385),0,30),(0,0,0),(.20,.022,.006),.003) for i in range(5)]); hin=lambda p: U(*[cyl(p,(.365+x-.05,3.27,2.355),(.365+x+.05,3.27,2.355),.036,.006) for x in(-.18,.18)]); ed=lambda p: box(p,(.365,2.475,2.405),(.10,.018,.025),.008)
    return TPart(('shell',b),('frame',sl),('steel',hin),('steel',ed),seams=[lambda p:ab(p[:,0]-.365)-.255],bolts=[((.365+s*.27,y,2.405),.012) for s in(-1,1) for y in(2.50,3.20)])
# ---- leg. Local space of every piece: x along the hinge, y from this joint to the next, z up and away from the ground
def coxa():
    drum=lambda p: U(cyl(p,(0,0,-.33),(0,0,.36),.245,.02)); yoke=lambda p: (lambda q: cmax(box(q,(.235,.20,.10),(.060,.32,.21),.03),L2((q-[0,.20,.10])[:,1:]*[.86,1.05])-.31,.02))(mx(p)); web=lambda p: box(p,(0,.10,.08),(.24,.12,.20),.03)
    cp=lambda p: cmax(cmax(I(L2(p[:,:2])-.305,.255-L2(p[:,:2])),lim(p[:,2],-.12,.25),.015),p[:,1]-.05,.02); topc=lambda p: U(cyl(p,(0,0,.36),(0,0,.40),.20,.012),cyl(p,(0,0,.38),(0,0,.44),.09,.012)); pin=lambda p: cyl(p,(-.32,.38,.10),(.32,.38,.10),.10,.012); pin2=lambda p: cyl(p,(-.335,.38,.10),(.335,.38,.10),.045,.008); ho=lambda p: tube(mx(p),smooth([(.12,-.12,.38),(.17,.02,.46),(.16,.20,.44),(.13,.34,.36)]),.026)
    return TPart(('frame',drum),('plate',yoke),('frame',web),('shell',cp),('plate',topc),('steel',pin),('frame',pin2),('rubber',ho),seams=[lambda p:p[:,2]-.10+9*(p[:,1]>-.05),lambda p:p[:,2]-.30],bolts=[((s*.295,y,z),.016) for s in(-1,1) for y,z in((.08,.0),(.08,.2),(.30,.32),(.30,-.12))])
L1,L2_=1.25,2.35
def thigh():
    hub=lambda p: cyl(p,(-.165,0,0),(.165,0,0),.225,.02); beam=lambda p: cmax(box(p,(0,.62,.02),(.115,.62,.105),.03),-box(mx(p),(.13,.62,.02),(.045,.36,.055),.012),.01)
    top=lambda p: cmax(cmax(poly(p[:,1],p[:,2],[(-.20,.10),(-.13,.29),(.06,.385),(.74,.36),(1.06,.22),(1.10,.10),(.96,.10),(.72,.18),(.10,.20),(-.06,.10)]),(ab(p[:,0])+.55*np.maximum(0,p[:,2]-.22)-.235)*.9,.025),-box(p,(0,.36,.40),(.07,.20,.045),.015),.012)
    sd=lambda p: cmax(poly(p[:,1],p[:,2],[(.20,-.12),(.30,.17),(.72,.155),(.98,.07),(.98,-.06),(.80,-.13)]),lim(ab(p[:,0]),.155,.215),.02); sdc=lambda p: cmax(sd(p),-box(mx(p),(.22,.56,.01),(.03,.17,.045),.015),.01)
    pc=lambda p: cyl(p,(0,.10,-.215),(0,.72,-.200),.066,.012); pr=lambda p: cyl(p,(0,.70,-.200),(0,1.12,-.150),.036,.006); pe=lambda p: U(cyl(p,(-.09,.10,-.215),(.09,.10,-.215),.070,.012),cyl(p,(-.10,1.12,-.150),(.10,1.12,-.150),.062,.010),cyl(p,(0,.67,-.2015),(0,.735,-.1997),.080,.010)); fork=lambda p: (lambda q: cmax(cap(q,(.150,1.0,.0),(.150,1.25,0),.165),lim(q[:,0],.110,.170),.012))(mx(p)); ho=lambda p: (lambda q: U(tube(q,smooth([(.10,.02,.25),(.13,.12,.17),(.135,.5,.135),(.13,.95,.14),(.12,1.12,.21),(.11,1.28,.24)]),.024)))(mx(p))
    slat=lambda p: U(*[box(rot(p,(0,.22+i*.056,.352),0,30),(0,0,0),(.066,.018,.005),.002) for i in range(6)]); li=lambda p: (lambda q: I(ab(q[:,2]-.262)-.0085,lim(q[:,1],.36,.66),.2-q[:,0]))(mx(p))
    return TPart(('frame',hub),('frame',beam),('shell',top),('plate',sdc),('frame',pc),('steel',pr),('steel',pe),('plate',fork),('rubber',ho),('steel',slat),('lit',li),seams=[lambda p:p[:,1]-.70+9*(p[:,2]<.17),lambda p:p[:,1]-.08+9*(p[:,2]<.17)],bolts=[((s*.215,y,z),.015) for s in(-1,1) for y,z in((.32,.10),(.86,.06),(.30,-.06),(.80,-.08))]+[((s*.20,y,.30),.015) for s in(-1,1) for y in(.0,.80)])
def shin():
    hub=lambda p: cyl(p,(-.105,0,0),(.105,0,0),.205,.016); hc=lambda p: U(cyl(mx(p),(.172,0,0),(.225,0,0),.150,.018),cyl(mx(p),(.21,0,0),(.245,0,0),.070,.010)); beam=lambda p: cmax(ab(p[:,0])-.105+.022*p[:,1],cmax(ab(p[:,2]-.02)-.125+.032*p[:,1],lim(p[:,1],.05,2.22),.02),.03)
    fr=lambda p: cmax(cmax(poly(p[:,1],p[:,2],[(-.30,.16),(-.20,.30),(.06,.345),(.46,.315),(1.36,.205),(1.62,.115),(1.60,.06),(1.30,.10),(.40,.175),(.12,.225),(-.14,.20)]),(ab(p[:,0])+.6*np.maximum(0,p[:,2]-.20+.05*p[:,1])-.215+.055*p[:,1])*.9,.022),-U(box(p,(0,.92,.270),(.042,.25,.045),.012),*[box(rot(p,(0,.10+i*.055,.350),0,25),(0,0,0),(.070,.012,.05),.004) for i in range(4)]),.012)
    crest=lambda p: cmax(cmax(poly(p[:,1],p[:,2],[(-.24,.30),(-.18,.345),(.02,.385),(.05,.33),(-.1,.28)]),ab(p[:,0])-.115-.12*(p[:,1]+.2),.018),-box(p,(0,-.08,.39),(.03,.05,.03),.008),.01); rib=lambda p: U(*[box(p,(0,.74+i*.09,.238-.012*i),(.036,.010,.012),.003) for i in range(5)]); lug=lambda p: box(mx(p),(.150,.55,.262),(.026,.085,.030),.010)
    wing=lambda p: cmax(cmax(poly(p[:,1],p[:,2],[(.24,-.05),(.32,.20),(.62,.19),(1.30,.09),(1.42,.02),(1.30,-.07),(.60,-.13),(.34,-.13)]),I(ab(p[:,0])-.200+.048*p[:,1],.140-.045*p[:,1]-ab(p[:,0])),.018),-box(mx(p),(.17,.74,.03),(.08,.22,.035),.012),.01)
    calf=lambda p: cmax(cmax(poly(p[:,1],p[:,2],[(.40,-.12),(.52,-.255),(.86,-.265),(1.30,-.165),(1.34,-.09),(.44,-.08)]),(ab(p[:,0])-.155+.03*p[:,1]),.022),-box(p,(0,.84,-.27),(.05,.17,.03),.012),.01)
    pc=lambda p: cyl(mx(p),(.075,1.28,-.085),(.060,1.76,-.070),.040,.008); pr=lambda p: cyl(mx(p),(.060,1.74,-.070),(.050,2.22,-.045),.022,.004); col=lambda p: U(cyl(p,(0,1.50,.03),(0,1.60,.03),.115,.014),cyl(p,(0,1.74,.02),(0,1.80,.02),.100,.012),cyl(p,(0,2.10,.01),(0,2.22,.005),.105,.016)); end=lambda p: cyl(p,(-.13,2.35,0),(.13,2.35,0),.095,.012); fk=lambda p: (lambda q: cmax(cap(q,(.105,2.12,0),(.105,2.35,0),.095),lim(q[:,0],.082,.130),.010))(mx(p))
    ho=lambda p: (lambda q: U(tube(q,smooth([(.11,.10,-.14),(.13,.28,-.16),(.12,.50,-.12),(.105,1.30,-.075),(.09,1.42,-.05),(.085,1.52,.0)]),.019)))(mx(p)); li=lambda p: (lambda q: I(ab(q[:,2]-.232+.115*(q[:,1]-.4))-.0075,lim(q[:,1],.34,.80),.12-q[:,0]))(mx(p))
    def paint(p): q=p*Z; return [(((np.mod((q[:,1]+ab(q[:,0]))/.10,1)<.5)&(q[:,1]>1.34)&(q[:,1]<1.58)&(q[:,2]>.10)).astype(float)*.9,(.50,.27,.035))]
    return TPart(('frame',hub),('plate',hc),('frame',beam),('shell',fr),('plate',crest),('steel',rib),('plate',lug),('plate',wing),('shell',calf),('frame',pc),('steel',pr),('steel',col),('steel',end),('plate',fk),('rubber',ho),('lit',li),seams=[lambda p:p[:,1]-.24+9*(p[:,2]<.15),lambda p:p[:,1]-1.28,lambda p:p[:,1]-1.02+9*(p[:,2]>-.1),lambda p:ab(p[:,0])-.095+.03*p[:,1]+9*((p[:,2]<.12)|(p[:,1]<.5))],bolts=[((s*(.196-.048*y),y,z),.013) for s in(-1,1) for y,z in((.40,.12),(.40,-.06),(1.24,.03))],paint=paint)
def foot():
    G=-.34; ank=lambda p: U(L2(p)-.105,cyl(p,(0,0,G+.16),(0,0,-.05),.115,.02)); hub=lambda p: cmax(cyl(p,(0,0,G+.05),(0,0,G+.205),.235,.03),-ring(p,(0,0,G+.205),(0,0,1),.165,.018),.01)
    def toe(p,a,L,W): 
        q=rot(p,(0,0,0),2,a); y=q[:,1]; return q,cmax(cmax(poly(y,q[:,2],[(.10,G+.055),(.10,G+.215),(.24,G+.235),(.42,G+.185),(L-.03,G+.085),(L,G+.055)]),ab(q[:,0])-W+.16*np.maximum(0,y-.2),.02),-box(q,(0,.32,G+.24),(.035,.09,.035),.01),.01),cmax(box(q,(0,L/2+.10,G+.030),(W+.012,L/2-.085,.030),.012),ab(q[:,0])-W-.012+.16*np.maximum(0,y-.2),.01),U(*[cyl(q,(-W-.018,.19,G+.13),(W+.018,.19,G+.13),.048,.008)]),cyl(q,(0,.12,G+.27),(0,.34,G+.225),.022,.004)
    A=[(-34,.66,.115),(34,.66,.115),(180,.50,.125)]; g=lambda i: (lambda p: U(*[toe(p,*a)[i] for a in A])); gr=lambda p: U(*[ (lambda q: cmax(toe(p,*a)[2],-(.006-ab(grid(q[:,1],.045))),.004))(rot(p,(0,0,0),2,a[0])) for a in A])
    return TPart(('steel',ank),('frame',hub),('shell',g(1)),('rubber',gr),('steel',g(3)),('steel',g(4)),seams=[lambda p:L2(p[:,:2])-.42],bolts=[((.18*np.cos(a),.18*np.sin(a),G+.205),.012) for a in np.arange(6)*np.pi/3])
FONT='/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def ink_t(q,x,g,ao,cv,fine):
    c,ro,me,li=ink(q,x,g,ao,cv,fine); m=q['mats']
    if m.paint:
        k=m.mat(x); ok=np.isin(k,['shell','bone','plate']); n=vnoise(x,60,8)*.6+vnoise(x,170,9)*.4
        for a,col in m.paint(x): a=a*ok*sm(.70,.56,n)*(1-sm(.5,.8,np.clip(cv*.55,0,.75)+n*.4)); lum=np.clip(c.mean(1)/.62,.35,1.1)[:,None]; c=c*(1-a[:,None])+a[:,None]*np.sqrt(np.array(col))*lum
    return c,ro,me,li
#     name, shape, lower corner, upper corner, triangles, error, bone, weight in the picture
LIST=[('hull',hull,(-1.32,1.68,-1.75),(1.32,3.64,1.36),9000,.010,'hull',1.),('head',head,(-.56,1.60,-2.16),(.56,2.64,-1.05),6800,.003,'head',1.45),('gun',gun,(.62,1.68,-2.2),(1.26,2.20,-.75),3600,.003,'gun',1.25),('pod',pod,(-1.08,1.98,.70),(1.08,3.62,2.42),6200,.010,'pod',1.),('flap',flap,(.02,2.38,2.30),(.70,3.36,2.46),620,.006,'flap',1.15),('coxa',coxa,(-.42,-.36,-.40),(.42,.60,.56),1300,.008,'coxa',1.),('thigh',thigh,(-.32,-.32,-.36),(.32,1.48,.46),2300,.008,'thigh',1.1),('shin',shin,(-.32,-.36,-.34),(.32,2.50,.42),2600,.008,'shin',1.1),('foot',foot,(-.62,-.62,-.38),(.62,.72,.16),1500,.007,'foot',1.)]
def one(a):
    n,mk,lo,hi,tr,err,bone,k=a; t0=time.time(); P=mk(); p,t=mesh(P.f,np.array(lo)/Z,np.array(hi)/Z,.0030 if n in('hull','pod') else .0016 if n in('head','gun') else .0024,tr,err/Z); print(n,len(p),'verts',len(t),'tris %.0f s'%(time.time()-t0),flush=True); return n,p,t
def bake1(i):
    P=LIST[IDX[i]][1](); q=AT.parts[i]; q['f']=P.f; q['mats']=P; S=AT.S; C=np.zeros((S,S,3),np.float32); A=np.zeros((S,S),np.float32); N=np.zeros((S,S,4),np.float32); t0=time.time(); al=AT.parts; AT.parts=[q]; d=AT.bake(C,A,N,ink_t,False); AT.parts=al; print('baked',q['name'],'%.0f s'%(time.time()-t0),flush=True); return d,C[d],A[d],N[d]
if __name__=='__main__':
    SIZE=int(sys.argv[1]) if len(sys.argv)>1 else 2048; only=sys.argv[2].split(',') if len(sys.argv)>2 else None; IDX=[i for i,a in enumerate(LIST) if not only or a[0] in only]
    with get_context('fork').Pool(4) as w: M=w.map(one,[LIST[i] for i in IDX],chunksize=1)
    AT=Atlas(SIZE)
    for i,(n,p,t) in zip(IDX,M): AT.add(n,p,t,None,None,LIST[i][6]); AT.parts[-1]['k']=LIST[i][7]
    AT.pack(); S=SIZE; C=np.zeros((S,S,3),np.float32); A=np.zeros((S,S),np.float32); N=np.zeros((S,S,4),np.float32); N[...,:2]=.5; N[...,2]=.6; D=np.zeros((S,S),bool)
    with get_context('fork').Pool(4) as w:
        for d,c,a,n in w.imap_unordered(bake1,range(len(IDX))): C[d]=c; A[d]=a; N[d]=n; D|=d
    AT.spread(D,C,N,A); pickle.dump(dict(parts=[{k:q[k] for k in('name','p','m','ix','uv','n','bone')} for q in AT.parts],C=C,A=A,N=N),open('dump/tank.pkl','wb')); print('done')
