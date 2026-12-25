'use strict';
// The city beyond the streets you can walk: towers near and far, elevated roads with traffic, light wells between the towers.
// Drawn only. Nothing here can be touched, so nothing here matters to collision, bots or the baked light.
{
const rng = s => { const f = (a, b) => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; const v = ((t ^ t >>> 14) >>> 0) / 4294967296; return a === undefined ? v : b === undefined ? v * a : a + v * (b - a); }; return f; };
const CYAN = [.30, .86, 1], TEAL = [.24, .92, .82], ICE = [.72, .90, 1], WARM = [1, .74, .44], GREEN = [.42, 1, .58], PINK = [1, .26, .72], RED = [1, .10, .06], AMBER = [1, .55, .18];

// haze that swallows walls sooner than the lights in front of them
const HAZE = `
vec3 haze(vec3 c, vec3 e, vec3 w){ vec3 d=w-uCam; float l=length(d); d/=l; float k=exp(-l*(uMist>.5?.0046:.0052)); if(uMist>.5) k*=1.-smoothstep(-6.,-27.,w.y)*.94; vec3 f=fogCol(vec3(d.x,abs(d.y)*.42,d.z))*1.10; return mix(f,c,k)+e*sqrt(k); }
// how much of a bar from a to b, repeating every 1, falls into a stretch w wide around x: a pattern that never flickers
float cov(float x, float a, float b, float w){ vec2 q=x+vec2(-.5,.5)*w; vec2 F=floor(q)*(b-a)+clamp(fract(q)-a,0.,b-a); return clamp((F.y-F.x)/w,0.,1.); }
`;
// kind 0 flats, 1 offices, 2 hotel, 3 works, 4 bare wall, 5 picture wall, 6 light, 7 beacon, 8 to 10 the photographed facades of the streets. aK: kind, seed, top, width
GFX.mk('tower', `attribute vec2 aU; attribute vec4 aK; attribute vec3 aC; varying vec3 vW,vN; varying vec2 vU; flat varying vec4 vK; flat varying vec3 vC; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vN=normal; vU=aU; vK=aK; vC=aC; gl_Position=projectionMatrix*viewMatrix*w; }`,
`precision highp sampler2DArray; varying vec3 vW,vN; varying vec2 vU; flat varying vec4 vK; flat varying vec3 vC; uniform sampler2DArray uTexA; uniform sampler2D uSign;` + HAZE + `
void main(){ int st=int(vK.x+.5); float sd=vK.y,l=length(vW-uCam); vec3 n=normalize(vN),c,e=vec3(0.);
 if(st==6||st==7){ float b=st==7?.15+.85*smoothstep(.55,.75,sin(uTime*1.9+sd*9.)):1.; gl_FragColor=vec4(haze(vec3(0.),vC*b,vW),1.); return; }
 float low=exp(-max(0.,vW.y-(uMist>.5?-24.:0.))/34.); // the streets light the towers from below
 vec3 amb=uSky[0]*(.85+.30*n.x)+uSky[1]*1.5+(uSky[2]*(.5-.5*n.z)+uSky[3]*(.5+.5*n.x))*1.1+(uSky[0]*(uMist>.5?1.3:2.2)+vC*.026)*low; if(uSun.w>.5) amb+=uSunC*.16*max(0.,dot(n,uSun.xyz));
 vec3 base=mix(vec3(.105,.116,.125),vec3(.175,.160,.138),h21(vec2(sd,3.)));
 if(st==5){ // a wall of light: slow colours, bars and big letters, made of dots
  vec2 p=vU/vec2(vK.w,vK.z); float t=uTime*.05+sd; vec2 w=max(fwidth(vU*1.4),vec2(.002)); float dots=cov(vU.x*1.4,.12,.88,w.x)*cov(vU.y*1.4,.12,.88,w.y);
  float a=vn(vec2(p.x*2.+t,p.y*3.-t*1.7)),b=smoothstep(.35,.75,vn(vec2(p.x*5.-t*2.,p.y*1.3+t))); vec3 q=mix(vC,vC.brg*.7+.2,a)*(.18+.8*b); float s=floor(uTime/9.+sd); vec2 cell=vec2(mod(floor(h21(vec2(s,sd))*16.),4.),floor(h21(vec2(sd,s+4.))*4.)); vec2 g=vec2((p.x-.08)/.84,(p.y-.30)/(.84*vK.w/vK.z)); if(g.x>0.&&g.x<1.&&g.y>0.&&g.y<1.){ float k=texture2D(uSign,vec2((cell.x+4.*step(.5,h21(vec2(sd+2.,s)))+g.x)*.125,1.-(cell.y+1.-g.y)*.25)).r; q=mix(q*.35,vec3(1.)*max(vC.r,max(vC.g,vC.b)),smoothstep(.40,.62,k)); } q*=.75+.25*step(.12,fract(p.y*9.-t*4.+a)); gl_FragColor=vec4(haze(vec3(.004),q*dots*.85,vW),1.); return; }
 if(n.y>.5) c=base*.6*amb;
 else if(st>7){ float m=st==8?2.:st==9?3.:10.; vec2 uv=vU/12.,wc=st==8?vec2(6.,4.):st==9?vec2(4.,5.):vec2(3.,3.),id=floor(uv*wc),q=fract(uv*wc); vec4 A=texture(uTexA,vec3(uv,m)); float on=step(h21(id+sd*17.3),.20+.20*h21(vec2(floor(id.x/3.),sd))),hue=h21(id*1.7+sd); vec3 lc=mix(vC,WARMC,step(.50,hue)); lc=mix(lc,vec3(.85,.95,1.),step(hue,.20));
  float streak=vn(vec2(vU.x*1.1+sd*9.,vU.y*.05))*.6+vn(vec2(vU.x*3.7,vU.y*.13+sd))*.4,room=mix(.35,1.,q.y)*(.7+.5*vn(q*vec2(3.,5.)+id*9.)); float cur=step(.55,h21(id+sd+9.)),part=mix(1.,smoothstep(.02,-.02,abs(q.x-.5)-.12-.3*h21(id+3.))*.85+.15,cur); c=A.rgb*2.*base*1.9*(.5+.8*streak)*amb*(1.-A.a*.7)+A.a*(1.-on)*(uSky[0]*.30+vec3(.004)); e=lc*on*A.a*room*part*(.25+.75*h21(id+sd+5.))*.85; }
 else {
  vec2 cw=st==0?vec2(3.1,2.9):st==1?vec2(1.7,3.9):st==2?vec2(2.6,3.3):vec2(4.4,4.6); vec4 r=st==0?vec4(.20,.74,.30,.82):st==1?vec4(.07,.93,.26,.90):st==2?vec4(.26,.74,.22,.86):vec4(.12,.88,.42,.70); if(st==4) r=vec4(0.);
  vec2 g=vU/cw,w=max(fwidth(g),vec2(.004)),id=floor(g); float blur=smoothstep(.5,1.5,max(w.x,w.y)),m=st==4?0.:cov(g.x,r.x,r.y,w.x)*cov(g.y,r.z,r.w,w.y);
  float h=h21(id+sd*17.3),fl=h21(vec2(id.y+.5,sd)),bay=cov(g.x*.25+sd,.0,.10,w.x*.25),mech=st==4?0.:cov(g.y/19.+sd*.37,.0,.062,w.y/19.); // every so often a floor of machines, dark behind its grilles
  float part=st==0?.30+.22*h21(vec2(floor(id.x/4.),sd)):st==1?(fl<.30?.90:fl<.55?.42:.07):st==2?.34:.16; part*=1.-.55*smoothstep(.0,.9,h21(vec2(floor(id.y/7.),sd+2.)));
  float on=mix(step(h,part),part,blur); float hue=h21(id*1.7+sd); vec3 lc=mix(vC,WARMC,step(st==0?.62:.86,hue)); lc=mix(lc,vec3(.85,.95,1.),step(hue,.22)); vec2 f=fract(g);
  e=lc*on*m*(1.-mech)*(.30+.95*h21(id+sd+5.))*mix(.70+.45*smoothstep(r.z,r.w,f.y),1.,blur)*(st==1?.62:.85);
  float streak=vn(vec2(vU.x*1.1+sd*9.,vU.y*.05))*.6+vn(vec2(vU.x*3.7,vU.y*.13+sd))*.4,grime=.55+.75*streak; // rain has run down these walls for years
  if(l<150.){ vec3 A=texture(uTexA,vec3(vU/9.,0.)).rgb*2.; grime*=mix(1.,dot(A,vec3(.33))*2.3,smoothstep(150.,90.,l)); }
  float slabs=cov(g.y,.0,.12,w.y); base*=grime*(1.+.18*slabs)*(1.-.20*bay)*(1.-.45*mech); base=mix(base,vec3(.020,.026,.032),m*.85);
  c=base*amb; if(st!=4) c+=m*(1.-on)*(uSky[0]*.22+vC*.010); // dark panes still mirror the sky
  e+=mech*vC*.10*cov(g.y/19.+sd*.37,.022,.036,w.y/19.);
 }
 gl_FragColor=vec4(haze(c,e,vW),1.);
}`.replaceAll('WARMC', 'vec3(1.,.70,.40)'));

// elevated road. aU: metres across from the middle, metres along. aK: part (0 top, 1 side, 2 underside, 3 pillar), half width, seed, -
GFX.mk('way', `attribute vec2 aU; attribute vec4 aK; varying vec3 vW,vN; varying vec2 vU; flat varying vec4 vK; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vN=normal; vU=aU; vK=aK; gl_Position=projectionMatrix*viewMatrix*w; }`,
`precision highp sampler2DArray; varying vec3 vW,vN; varying vec2 vU; flat varying vec4 vK; uniform sampler2DArray uTexA;` + HAZE + `
void main(){ int part=int(vK.x+.5); vec3 n=normalize(vN),e=vec3(0.),c; float l=length(vW-uCam); vec2 w=max(fwidth(vU),vec2(.004)); float hw=vK.y,sd=vK.z;
 vec3 amb=uSky[0]*1.1+uSky[1]*1.5+uSky[3]*.8; if(uSun.w>.5) amb+=uSunC*.16*max(0.,dot(n,uSun.xyz)); vec3 A=l<120.?texture(uTexA,vec3(vU/5.,0.)).rgb*2.:vec3(.42);
 float lamp=cov(vU.y/24.,.47,.53,w.y/24.),pool=exp(-pow(abs(fract(vU.y/24.)-.5)*24./6.5,2.)); vec3 LC=mod(sd,2.)<1.?vec3(.72,.92,1.):vec3(1.,.70,.40);
 if(part==0){ // lanes, and cars that are little more than their lights
  c=vec3(.040,.043,.048)*(amb*1.3+LC*pool*.55); float lw=(hw*2.-1.6)/4.,x=(vU.x+hw-.8)/lw; float line=cov(x,.485,.515,w.x/lw)*0.+cov(x+.5,.485,.515,w.x/lw)*cov(vU.y/9.,.0,.45,w.y/9.); if(abs(x-2.)<.12) line=1.; c+=vec3(.10)*line*(amb+LC*pool*.5);
  float ln=floor(x); if(ln>=0.&&ln<4.){ float dir=ln<2.?1.:-1.,sp=dir*(17.+ln*3.1+sd),gap=26.,y=vU.y/gap-uTime*sp/gap+ln*.37; float id=floor(y),h=h21(vec2(id,ln+sd*7.)); if(h>.30){ float u=(fract(y)-.2-.4*h21(vec2(id+3.,ln)))*gap*dir,X=abs(fract(x)-.5)*lw; float ww=max(w.y,.6),fr=step(X,1.0);
    float body=smoothstep(ww,0.,abs(u)-2.2)*fr; c=mix(c,vec3(.012),body); bool to=dot(vec2(1.),vec2(1.))>0.; vec3 hd=vec3(.86,.95,1.); e+=hd*smoothstep(.55+w.x*.5,.15,abs(X-.62))*smoothstep(1.4+ww,.0,abs(u-2.6))*2.6/(1.+w.x*.6); e+=hd*exp(-max(0.,u-2.6)*.16)*step(2.6,u)*step(X,1.5)*.20; e+=vec3(1.,.05,.03)*smoothstep(.6+w.x*.5,.2,abs(X-.62))*smoothstep(1.2+ww,.0,abs(u+2.3))*2.2/(1.+w.x*.6); } } }
 else if(part==1){ c=vec3(.20,.205,.21)*A*(amb*1.5+LC*pool*.10)*(.6+.6*vn(vec2(vU.y*.9,vU.x*.2+sd))); e+=LC*.32*cov(vU.y/3.,.1,.9,w.y/3.)*smoothstep(.10+w.x,.02,abs(vU.x)); }
 else if(part==2){ float rib=cov(vU.y/3.,.0,.10,w.y/3.); c=vec3(.20,.205,.21)*A*(amb*.8+LC*pool*.34*smoothstep(hw,hw*.2,abs(vU.x)))*(1.-.35*rib); e+=LC*lamp*smoothstep(.35+w.x,.25,abs(vU.x))*2.4; }
 else c=vec3(.20,.20,.205)*A*(amb*1.2+LC*.06)*(.55+.7*vn(vec2(vU.x*2.,vU.y*.12+sd)));
 gl_FragColor=vec4(haze(c,e,vW),1.); }`);

// light wells: glow that hangs in the haze above busy streets
GFX.mk('well', `attribute vec2 aU; attribute vec3 aC; attribute vec4 aK; varying vec2 vU; varying vec3 vC; void main(){ vec4 w=modelMatrix*vec4(position,1.); vec3 p=vec3(w.x,w.y*uFlip,w.z); vec3 d=uCam-p; float l=length(d.xz); vec2 s=normalize(vec2(d.z,-d.x)); w.xz+=s*aU.x*aK.x; w.y+=aU.y*aK.y; vU=aU; vC=aC*exp(-l*.0032)*(.92+.08*sin(uTime*.7+aK.z)); gl_Position=projectionMatrix*viewMatrix*w; }`, `varying vec2 vU; varying vec3 vC; void main(){ float r=dot(vU,vU); if(r>1.) discard; float a=1.-r; gl_FragColor=vec4(vC*a*a*a,1.); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

// a giant woman made of light, in a hooded rain coat, one hand held out to feel the rain. aK: 0 coat, 1 skin, 2 hair, 4 eye, 5 iris
const FIGV = `attribute float aK; uniform vec4 uFig; uniform vec3 uFigT; varying vec3 vW,vN,vQ; flat varying float vK; void main(){ vec3 p=position; float b=sin(uTime*.55); p.z+=smoothstep(2.,8.,p.y)*b*.05; p.x+=smoothstep(3.,8.,p.y)*sin(uTime*.31)*.09; vQ=p;
 float r1=h21(vec2(floor(uTime*7.),floor(p.y*3.1))),slip=step(.985,r1)*(h21(vec2(floor(uTime*7.),2.))-.5)*1.1; p.x+=slip; float a=uFigT.x+sin(uTime*.11)*.16,c=cos(a),s=sin(a); vec3 w=vec3(p.x*c+p.z*s,p.y,p.z*c-p.x*s)*uFig.w+uFig.xyz; vN=vec3(normal.x*c+normal.z*s,normal.y,normal.z*c-normal.x*s); vK=aK; vW=w; w.y*=uFlip; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, FIGU = { uFig: { value: new THREE.Vector4(0, 0, 0, 1) }, uFigT: { value: new THREE.Vector3() } };
GFX.mk('figureZ', 'invariant gl_Position;' + FIGV, 'void main(){ gl_FragColor=vec4(0.); }', { colorWrite: false }, FIGU);
GFX.mk('figure', 'invariant gl_Position;' + FIGV, `varying vec3 vW,vN,vQ; flat varying float vK; uniform vec4 uFig;` + HAZE + `
void main(){ vec3 d=uCam-vW; float l=length(d); vec3 v=d/l,n=normalize(vN); float nv=clamp(abs(dot(n,v)),0.,1.),rim=pow(max(0.,1.-nv),2.2); float skin=step(.5,vK)*step(vK,1.5),hair=step(1.5,vK)*step(vK,2.5),eye=step(3.5,vK);
 vec3 key=normalize(vec3(.45,.35,.82)),cy=vec3(.36,.90,1.),pale=vec3(.80,.97,1.); float lit=.5+.5*dot(n,key); lit*=lit;
 float w=max(fwidth(vQ.y*9.),.002),scan=mix(.62,1.12,cov(vQ.y*9.-uTime*.35,.18,.86,w)),dots=mix(1.,.82+.36*cov(vQ.x*9.,.2,.8,w),.6); // drawn in lines, like a screen
 vec3 c=cy*(.035+rim*.62+lit*.17); if(skin>.5) c=mix(cy,pale,.55)*(.05+lit*.50+rim*.34); if(hair>.5) c=mix(cy,pale,.25)*(.05+rim*.55+lit*.12)*(.6+.8*step(.5,fract(vQ.x*13.+vQ.y))); if(eye>.5) c=vK>4.5?cy*.10:pale*.42;
 float fall=fract(vQ.y*.115-uTime*.045); c*=1.+.55*smoothstep(.10,.0,abs(fall-.5))*(1.-skin*.6); // a slow band of light travels up through it
 float foot=smoothstep(.5,3.4,vQ.y+.35*sin(vQ.x*2.6+uTime*.5)); // the lower end dissolves
 foot*=mix(step(h21(floor(vec2(vQ.x*7.,vQ.y*9.))+floor(uTime*6.)),foot*1.6),1.,smoothstep(.55,.9,foot)); float flick=.93+.07*sin(uTime*23.)*step(.7,h21(vec2(floor(uTime*3.),9.)));
 gl_FragColor=vec4(c*scan*dots*foot*flick*exp(-l*.0022)*1.18,1.); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, depthFunc: THREE.LessEqualDepth }, FIGU);
let fig = null; const figureGeo = () => { if (fig) return fig.clone(); const raw = (s, T) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new T(u.buffer); }, q = raw(FIGURE.p, Uint16Array), n = raw(FIGURE.n, Int8Array), p = new Float32Array(q.length), g = fig = new THREE.BufferGeometry(); for (let i = 0; i < q.length; i++) p[i] = FIGURE.at[i % 3] + q[i] * FIGURE.s; g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(n, 3, true)); g.setAttribute('aK', new THREE.BufferAttribute(Float32Array.from(raw(FIGURE.k, Uint8Array)), 1)); g.setIndex(new THREE.BufferAttribute(raw(FIGURE.i, Uint16Array), 1)); return g.clone(); };

// ---------- geometry
class Far {
  constructor() { this.p = []; this.n = []; this.u = []; this.k = []; this.c = []; this.i = []; }
  v(p, n, u, k, c) { this.p.push(...p); this.n.push(...n); this.u.push(...u); this.k.push(...k); if (c) this.c.push(...c); return this.p.length / 3 - 1; }
  quad(P, N, U, k, c) { const q = P.map((p, i) => this.v(p, N.length === 4 ? N[i] : N, U[i], k, c)); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); return this; }
  // walls and roof on an outline of [x, z] points (north side first, then east). top: outline of the upper end, for leaning walls
  prism(P, y0, y1, kind, seed, col, { top = P, round = 0, roof = 1, wall } = {}) {
    let s = 0; const m = P.length, cx = P.reduce((a, q) => a + q[0], 0) / m, cz = P.reduce((a, q) => a + q[1], 0) / m, out = q => { const l = Math.hypot(q[0] - cx, q[1] - cz) || 1; return [(q[0] - cx) / l, 0, (q[1] - cz) / l]; };
    P.forEach((A, i) => { const B = P[(i + 1) % m], C = top[(i + 1) % m], D = top[i], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz); if (L < .01) return; const n = [dz / L, 0, -dx / L], K = [wall && !wall(n) ? 4 : kind, seed, y1, L]; this.quad([[B[0], y0, B[1]], [A[0], y0, A[1]], [D[0], y1, D[1]], [C[0], y1, C[1]]], round ? [out(B), out(A), out(A), out(B)] : n, [[s, y0], [s + L, y0], [s + L, y1], [s, y1]], K, col); s += L; });
    if (roof) { const at = top.map(q => this.v([q[0], y1, q[1]], [0, 1, 0], q, [4, seed, y1, 1], col)), F = THREE.ShapeUtils.triangulateShape(top.map(q => new THREE.Vector2(q[0], q[1])), []); for (const [a, b, c] of F) { const cr = (top[b][0] - top[a][0]) * (top[c][1] - top[a][1]) - (top[b][1] - top[a][1]) * (top[c][0] - top[a][0]); this.i.push(at[a], ...(cr > 0 ? [at[c], at[b]] : [at[b], at[c]])); } }
    return this;
  }
  geo() { const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', this.p, 3], ['normal', this.n, 3], ['aU', this.u, 2], ['aK', this.k, 4], ['aC', this.c, 3]]) if (a.length) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); g.setIndex(this.p.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.i, 1) : new THREE.Uint16BufferAttribute(this.i, 1)); return g; }
}
const spin = (P, x, z, a) => { const c = Math.cos(a), s = Math.sin(a); return P.map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]); };
const rect = (w, d, ox = 0, oz = 0) => [[ox - w / 2, oz - d / 2], [ox + w / 2, oz - d / 2], [ox + w / 2, oz + d / 2], [ox - w / 2, oz + d / 2]];
const cut = (w, d, b) => [[-w / 2 + b, -d / 2], [w / 2 - b, -d / 2], [w / 2, -d / 2 + b], [w / 2, d / 2 - b], [w / 2 - b, d / 2], [-w / 2 + b, d / 2], [-w / 2, d / 2 - b], [-w / 2, -d / 2 + b]];
const cross = (w, d, a, b) => [[-a / 2, -d / 2], [a / 2, -d / 2], [a / 2, -b / 2], [w / 2, -b / 2], [w / 2, b / 2], [a / 2, b / 2], [a / 2, d / 2], [-a / 2, d / 2], [-a / 2, b / 2], [-w / 2, b / 2], [-w / 2, -b / 2], [-a / 2, -b / 2]];
const ring = (r, n, q = 1) => Array.from({ length: n }, (_, i) => { const a = -Math.PI / 2 + i / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r * q]; });

// one tower. y0 is the ground it stands on, h the height of its main roof above zero
const tower = (F, R, x, z, w, d, y0, h, a, dist, o = {}) => {
  const seed = R(1, 90), t = o.type ?? (R() * 7 | 0), H = h - y0, put = (P, b, c, kind, col, q = {}) => F.prism(spin(P, x, z, a), b, c, kind, seed, col, q.top ? { ...q, top: spin(q.top, x, z, a) } : q), pick = R(), lc = o.col || (pick < .40 ? CYAN : pick < .62 ? TEAL : pick < .80 ? ICE : pick < .94 ? WARM : pick < .98 ? GREEN : PINK), kind = o.kind ?? (dist < 100 && R() < .8 ? 8 + (R() * 3 | 0) : R() < .42 ? 0 : R() < .55 ? 1 : R() < .6 ? 2 : 3), lw = Math.max(.28, dist * .0030);
  const line = (u, v, b, c, col, k = 1.1) => put(rect(lw, lw, u, v), b, c, 6, col.map(q => q * k), { roof: 0 });
  let top = h;
  if (t === 0) { put(rect(w, d), y0, h, kind, lc); put(rect(w * .30, d * 1.08, w * .12), y0, h + 5, 4, lc); put(rect(w * .5, d * .5, -w * .15), h, h + 3.4, 4, lc); top = h + 5; }
  else if (t === 1) { const s = [[1, .52], [.80, .76], [.60, .92], [.36, 1]]; let b = y0; for (const [k, f] of s) { const e = y0 + H * f; put(cut(w * k, d * k, Math.min(w, d) * k * .10), b, e, kind, lc); b = e; } }
  else if (t === 2) { put(rect(w * .42, d, -w * .29), y0, h, kind, lc); put(rect(w * .42, d * .86, w * .29), y0, h - H * .10, kind, lc); put(rect(w * .2, d * .5), y0, h - H * .16, 4, lc); for (const f of [.45, .7]) put(rect(w * .3, d * .3), y0 + H * f, y0 + H * f + 4, 1, lc); }
  else if (t === 3) { const P = ring(Math.min(w, d) * .54, dist < 120 ? 16 : 10); put(P, y0, h, kind || 1, lc, { round: 1 }); put(ring(Math.min(w, d) * .62, dist < 120 ? 16 : 10), h - 6, h - 2.5, 4, lc, { round: 1 }); put(ring(Math.min(w, d) * .30, 8), h, h + 6, 4, lc, { round: 1 }); top = h + 6; }
  else if (t === 4) { put(cut(w, d, Math.min(w, d) * .22), y0, h, kind, lc); put(cut(w * .7, d * .7, Math.min(w, d) * .15), h, h + 5, 4, lc); if (R() < .45) for (const [u, v] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) if (R() < .75) line(u * w * .40, v * d * .40, y0 + H * .35, h, lc, .8); top = h + 5; }
  else if (t === 5) { const P = rect(w, d), T = P.map(([u, v]) => [u * .78, v]); put(P, y0, h, kind, lc, { top: T }); put(rect(w * .5, d * .8), h, h + H * .08, 4, lc, { top: rect(w * .10, d * .8, w * .16) }); top = h + H * .08; }
  else { put(cross(w, d, w * .40, d * .40), y0, h, kind > 7 ? kind : 0, lc); put(rect(w * .34, d * .34), h, h + 5.5, 4, lc); top = h + 5.5; }
  if (R() < .5) { const m = R(6, 22); put(rect(lw * .8, lw * .8, w * R(-.2, .2)), top, top + m, 4, lc); top += m; }
  if (h > 38 && (dist < 260 || R() < .5)) put(rect(lw * 2.6, lw * 2.6), top, top + lw * 2.6, 7, RED.map(q => q * 3));
  if (o.crown || R() < .08) { const c = R() < .2 ? PINK : lc; for (const s of [-1, 1]) { put(rect(w * 1.02, lw * 1.2, 0, s * d * .51), h - lw * 1.6, h, 6, c.map(q => q * 1.1)); put(rect(lw * 1.2, d * 1.02, s * w * .51), h - lw * 1.6, h, 6, c.map(q => q * 1.1)); } }
  // picture wall or upright neon board, always towards the players
  const face = o.board ?? (R() < .24 ? 1 : 0); if (face && t !== 3 && t !== 1) { const c = R() < .24 ? PINK : R() < .7 ? CYAN : R() < .6 ? ICE : AMBER, bw = Math.min(w, d) * R(.34, .62), bh = Math.min(bw * R(1.4, 3.4), H * .35), by = h - bh - R(2, H * .14), ca = Math.cos(a), sa = Math.sin(a), lx = -x * ca - z * sa, lz = x * sa - z * ca, side = Math.abs(lx) / w > Math.abs(lz) / d, s = Math.sign(side ? lx : lz) || 1, P = side ? rect(.6, bw, s * (w / 2 + .6)) : rect(bw, .6, 0, s * (d / 2 + .6)); F.prism(spin(P, x, z, a), by, by + bh, 5, seed, c, { roof: 0 }); const n0 = F.k.length - 64; for (let i = 0; i < 16; i++) { F.k[n0 + i * 4 + 2] = bh; F.u[F.u.length - 32 + i * 2 + 1] -= by; const j = i & 3; F.u[F.u.length - 32 + i * 2] = j === 0 || j === 3 ? 0 : F.k[n0 + i * 4 + 3]; } }
};

// a road deck on pillars along [x, y, z] points
const way = (F, pts, hw, seed, { pillars = 26, y0 = 0, loop = false, lamps } = {}) => {
  const C = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), loop, 'centripetal'), L = C.getLength(), n = Math.ceil(L / 7), S = []; for (let i = 0; i <= n; i++) { const p = C.getPointAt(i / n), t = C.getTangentAt(i / n), l = Math.hypot(t.x, t.z); S.push([p, -t.z / l, t.x / l, i / n * L]); }
  const at = (q, u, y) => [q[0].x + q[1] * u, q[0].y + y, q[0].z + q[2] * u];
  for (let i = 0; i < n; i++) { const a = S[i], b = S[i + 1], N = (s, y) => [[a[1] * s, y, a[2] * s], [b[1] * s, y, b[2] * s]]; const strip = (u0, y0, u1, y1, na, nb, part, U0, U1) => F.quad([at(a, u0, y0), at(a, u1, y1), at(b, u1, y1), at(b, u0, y0)], [na, na, nb, nb], [[U0, a[3]], [U1, a[3]], [U1, b[3]], [U0, b[3]]], [part, hw, seed, 0]), up = [0, 1, 0], dn = [0, -1, 0], [ar, br] = N(1, 0), [al, bl] = N(-1, 0);
    strip(-hw, 0, hw, 0, up, up, 0, -hw, hw); strip(hw * .45, -1.7, -hw * .45, -1.7, dn, dn, 2, hw * .45, -hw * .45);
    strip(hw + .3, .9, hw + .3, -.5, ar, br, 1, 1.2, 0); strip(-hw - .3, -.5, -hw - .3, .9, al, bl, 1, 0, 1.2); strip(hw + .3, -.5, hw * .45, -1.7, [ar[0] * .4, -.9, ar[2] * .4], [br[0] * .4, -.9, br[2] * .4], 3, 1, 4); strip(-hw * .45, -1.7, -hw - .3, -.5, [al[0] * .4, -.9, al[2] * .4], [bl[0] * .4, -.9, bl[2] * .4], 3, 4, 1);
    strip(hw, .0, hw, .9, al, bl, 1, .3, 1.2); strip(-hw, .9, -hw, .0, ar, br, 1, 1.2, .3); strip(hw, .9, hw + .3, .9, up, up, 3, 0, .3); strip(-hw - .3, .9, -hw, .9, up, up, 3, 0, .3); }
  if (pillars) for (let s = pillars / 2; s < L; s += pillars) { const p = C.getPointAt(s / L); const P = spin(rect(2.2, 1.6), p.x, p.z, 0), m = P.length; P.forEach((A, i) => { const B = P[(i + 1) % m], dx = B[0] - A[0], dz = B[1] - A[1], l = Math.hypot(dx, dz), y1 = p.y - 1.6; F.quad([[B[0], y0, B[1]], [A[0], y0, A[1]], [A[0], y1, A[1]], [B[0], y1, B[1]]], [dz / l, 0, -dx / l], [[0, y0], [l, y0], [l, y1], [0, y1]], [3, hw, seed, 0]); }); }
  if (lamps) for (let s = 12, i = 0; s < L; s += 24, i++) { const p = C.getPointAt(s / L), t = C.getTangentAt(s / L), l = Math.hypot(t.x, t.z), k = i & 1 ? 1 : -1, x = p.x - t.z / l * (hw + .15) * k, z = p.z + t.x / l * (hw + .15) * k, a = Math.atan2(t.z, t.x), c = seed % 2 < 1 ? [1.9, 2.4, 2.6] : [2.6, 1.8, 1.0]; lamps.prism(spin(rect(.16, .16), x, z, a), p.y + .8, p.y + 7, 4, 1, c); lamps.prism(spin(rect(.5, 1.7), x + t.z / l * k * .8, z - t.x / l * k * .8, a), p.y + 6.9, p.y + 7.1, 6, 1, c); }
  return S.map(q => [q[0].x, q[0].z]);
};

// ---------- what stands around each map
const PLAN = {
  block: { y0: 0, keep: [50, 42], seed: 7, figure: [-2, 3, -76, 7.2, 0], clear: [[-.026, -1, 14, .12, 40, 190]],
    // a ring road around the district, seen above the lower houses
    ways: [{ hw: 4.6, seed: 2, loop: true, at: [[-49.5, 22.4, -38.5], [-30, 20.8, -44.6], [-2, 20.2, -44.6], [25, 20.8, -43.4], [44, 22, -34.6], [50.4, 23.4, -20], [50.6, 24, 4], [50.4, 24, 26], [36, 23.6, 41.4], [12, 23, 43.6], [-14, 23.4, 43.8], [-38, 26.4, 42], [-50, 27, 30], [-51, 26.6, 8], [-51, 25, -16]] }, { hw: 5.2, seed: 5, at: [[-300, 40, -190], [-150, 34, -150], [-40, 32, -132], [70, 33, -140], [170, 36, -110], [320, 44, -120]] }],
    rings: [[26, 74, 118, 44, 92], [40, 122, 190, 70, 165], [52, 200, 330, 110, 250], [22, 345, 520, 190, 360]] },
  roofs: { y0: -46, keep: [58, 50], seed: 21, figure: [-11, -21, -86, 7.8, .12], clear: [[-.127, -.992, 15, .12, 60, 200]],
    ways: [{ hw: 3.6, seed: 2, y0: -46, at: [[-230, -16, -90], [-110, -13.6, -44], [-64, -12.4, -29], [-46, -12, -29.4], [-24, -11.6, -30], [0, -11.6, -31.3], [24, -12, -30.2], [45, -12.4, -34.4], [72, -13, -35.4], [120, -14, -44], [260, -18, -80]] }, { hw: 3.2, seed: 3, y0: -46, at: [[-240, -18, 60], [-110, -15.4, 30], [-62, -14.4, 20.6], [-46, -14, 21], [-36, -13.8, 27.6], [-22, -13.6, 30.8], [2, -13.6, 31], [28, -13.8, 31], [44, -14, 37.5], [66, -14.4, 39], [120, -16, 52], [260, -20, 60]] }, { hw: 5, seed: 7, y0: -46, at: [[40, 0, -260], [70, 3, -150], [108, 5, -76], [112, 6, 0], [108, 5, 60], [70, 3, 130], [-10, 1, 170], [-140, 0, 240]] }],
    rings: [[14, 78, 112, 6, 60], [40, 118, 190, 22, 120], [52, 200, 330, 50, 190], [22, 345, 520, 110, 300]] }
};
GFX.skyline = () => {
  const P = PLAN[MAP.key] || PLAN.block, R = rng(P.seed), F = new Far(), W = new Far(), out = [], lanes = [], T = [];
  const mesh = (g, m, o) => { const q = new THREE.Mesh(g, GFX.mat[m]); q.frustumCulled = false; q.renderOrder = o; out.push(q); return q; };
  for (const w of P.ways) lanes.push(...way(W, w.at, w.hw || 5.4, w.seed || 1, { ...w, lamps: F })); if (P.ways.length) mesh(W.geo(), 'way', 2);
  // the towers the map itself names keep their place: signs and masts are fixed to them
  const shut = (x, z, q) => P.clear?.some(c => { const t = x * c[0] + z * c[1]; return t > c[4] && t < c[5] && Math.abs(x * c[1] - z * c[0]) < c[2] + t * c[3] + q; });
  for (const b of MAP.boxes) if (b.far && b.y1 - b.y0 > 5) { const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; if (shut(x, z, 4)) continue; tower(F, R, x, z, b.x1 - b.x0, b.z1 - b.z0, b.y0, b.y1, 0, Math.hypot(x, z), { type: [0, 0, 4, 6, 0][R() * 5 | 0], kind: R() < .8 ? 8 + (R() * 3 | 0) : 1, board: MAP.pit ? 0 : undefined }); T.push([x, z, Math.hypot(b.x1 - b.x0, b.z1 - b.z0) / 2]); }
  for (const [n, r0, r1, h0, h1] of P.rings) for (let i = 0, tries = 0; i < n && tries < 900; tries++) {
    const a = R(Math.PI * 2), r = Math.sqrt(R(r0 * r0, r1 * r1)), x = Math.sin(a) * r, z = Math.cos(a) * r, big = r / 110, w = R(13, 22) * (.75 + .4 * big), d = R(12, 20) * (.75 + .4 * big), q = Math.hypot(w, d) / 2; if (Math.abs(x) < P.keep[0] + q && Math.abs(z) < P.keep[1] + q) continue; if (T.some(t => Math.hypot(t[0] - x, t[1] - z) < (t[2] + q) * .86)) continue; if (lanes.some(t => Math.hypot(t[0] - x, t[1] - z) < q + 6)) continue; if (shut(x, z, q)) continue;
    T.push([x, z, q]); i++; tower(F, R, x, z, w, d, P.y0, h0 + (h1 - h0) * Math.pow(R(), 1.5), R() < .6 ? 0 : R(-.8, .8), r); }
  const g = F.geo(); mesh(g, 'tower', 2); GFX.skyline.n = g.index.count / 3;
  if (P.figure) { const [x, y, z, k, a] = P.figure; FIGU.uFig.value.set(x, y, z, k); FIGU.uFigT.value.set(a, 0, 0); const g = figureGeo(); mesh(g, 'figureZ', 6); mesh(g.clone(), 'figure', 7); }
  // light wells between the towers
  { const p = [], u = [], c = [], k = [], ix = []; for (let i = 0, t = 0; i < (P.wells ?? 34) && t < 600; t++) { const a = R(Math.PI * 2), r = R(64, 300), x = Math.sin(a) * r, z = Math.cos(a) * r; if (T.some(q => Math.hypot(q[0] - x, q[1] - z) < q[2] + 4)) continue; i++; const y = MAP.pit ? R(-24, -17) : R(4, 14), s = R(16, 34) * (.7 + r / 260), q = R(), col = (q < .34 ? PINK : q < .52 ? [1, .8, .95] : q < .84 ? CYAN : AMBER).map(v => v * (MAP.pit ? .20 : .11)), n = p.length / 3; for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, z); u.push(e, f); c.push(...col); k.push(s, s * .62, R(6), 0); } ix.push(n, n + 1, n + 2, n, n + 2, n + 3); }
    const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', p, 3], ['aU', u, 2], ['aC', c, 3], ['aK', k, 4]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); g.setIndex(ix); mesh(g, 'well', 6); }
  return out;
};
GFX.skyline.plan = PLAN;
}
