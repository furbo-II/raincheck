'use strict';
// Everything that is drawn: city, sky, rain, reflections, robots, weapons, sprites and the final image pass.
const GFX = {};
{
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), NDL = 6;
const COLORS = GFX.COLORS = [[.10, .85, 1], [1, .16, .56], [1, .50, .08], [.25, 1, .42], [.62, .32, 1], [1, .88, .15], [1, .14, .12], [.72, .86, 1]];
GFX.css = c => 'rgb(' + c.map(v => Math.round(Math.pow(v, 1 / 2.2) * 255)).join(',') + ')';
const U = GFX.U = {
  uTime: { value: 0 }, uCam: { value: V3() }, uFlip: { value: 1 }, uRes: { value: new THREE.Vector2(1, 1) },
  uLight: { value: null }, uTexA: { value: null }, uTexB: { value: null }, uRoad: { value: null }, uRoof: { value: null }, uSign: { value: null }, uEnv: { value: null }, uRefl: { value: null }, uReflOn: { value: 0 }, uEnvOn: { value: 0 },
  uDL: { value: Array.from({ length: NDL }, () => new THREE.Vector4(0, -99, 0, 1)) }, uDC: { value: Array.from({ length: NDL }, () => V3()) }, uScale: { value: TEX.scale },
  uFlash: { value: 0 }, uZone: { value: new THREE.Vector4(0, 0, 0, 0) }, uZoneC: { value: V3() }, uZoneY: { value: new THREE.Vector2(-9, 9) }
};
const COMMON = `
uniform float uTime,uFlip,uFlash; uniform vec3 uCam; uniform vec4 uDL[${NDL}]; uniform vec3 uDC[${NDL}];
float h21(vec2 p){ p=fract(p*vec2(123.34,345.45)); p+=dot(p,p+34.345); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
vec3 dyn(vec3 p, vec3 n){ vec3 s=vec3(0.); for(int i=0;i<${NDL};i++){ vec3 d=uDL[i].xyz-p; float q=dot(d,d),r=uDL[i].w; float a=max(0.,1.-q/(r*r)); s+=uDC[i]*a*a*max(0.,dot(n,d)/sqrt(q+.02))/(1.+q*.35); } return s; }
vec3 skyCol(vec3 d){ float y=max(d.y,0.); vec3 c=mix(vec3(.070,.030,.105),vec3(.006,.008,.024),pow(y,.45)); float a=atan(d.x,d.z); c+=vec3(.10,.03,.02)*pow(1.-y,6.)*(.5+.5*sin(a*2.+1.)); c+=vec3(.0,.05,.08)*pow(1.-y,7.)*(.5+.5*sin(a*3.+4.));
 vec2 q=d.xz/(d.y+.28)*1.3+uTime*.006; float cl=vn(q*1.4)*.6+vn(q*3.1)*.3+vn(q*7.)*.1; c+=vec3(.060,.034,.075)*smoothstep(.42,.85,cl)*smoothstep(0.,.25,d.y); return c*(1.+uFlash*5.); }
vec3 fogIt(vec3 c, vec3 w){ vec3 d=w-uCam; float l=length(d); d/=max(l,.001); float f=1.-exp(-l*.0078-max(0.,l-60.)*.006); f*=1.-smoothstep(10.,60.,w.y)*.35; return mix(c,skyCol(vec3(d.x,abs(d.y)*.25,d.z))*1.15,f); }
`;
GFX.mat = {};
const mk = (name, vs, fs, o = {}, extra = {}) => GFX.mat[name] = new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, extra), vertexShader: COMMON + vs, fragmentShader: COMMON + fs, ...o });

// ---------- city surfaces
mk('city', `attribute vec3 aT; attribute vec3 aM; attribute vec2 aU,aL; varying vec3 vW,vN,vT; varying vec2 vU,vL; flat varying vec3 vM; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vN=normal; vT=aT; vU=aU; vL=aL; vM=aM; gl_Position=projectionMatrix*viewMatrix*w; }`,
`precision highp sampler2DArray; varying vec3 vW,vN,vT; varying vec2 vU,vL; flat varying vec3 vM; uniform sampler2D uLight,uRoad,uRoof,uRefl; uniform sampler2DArray uTexA,uTexB; uniform samplerCube uEnv; uniform float uScale[11],uReflOn,uEnvOn; uniform vec2 uRes; uniform vec4 uZone; uniform vec3 uZoneC; uniform vec2 uZoneY;
void main(){ if(uFlip<0.&&vW.y<.02) discard; int m=int(vM.x+.5); vec3 n=normalize(vN); vec3 v=uCam-vW; if(uFlip<0.) v.y=-uCam.y-vW.y; float dist=length(v); v/=dist; vec2 uv=vU/uScale[m]; bool gnd=m==4&&n.y>.5;
 vec4 A=texture(uTexA,vec3(uv,float(m))),B=texture(uTexB,vec3(uv,float(m))); vec3 alb=A.rgb*2.*vT; float rough=B.z; vec3 T=abs(n.y)>.5?vec3(1,0,0):normalize(cross(vec3(0,1,0),n)); vec3 Bt=abs(n.y)>.5?vec3(0,0,-1):vec3(0,1,0); vec2 nm=(B.xy-.5)*2.; vec3 nn=normalize(n+(T*nm.x+Bt*nm.y)*.55);
 vec3 L=vec3(0.); if(vM.z<.5){ L=texture2D(uLight,vL).rgb; L=L*L*6.; } else L=vec3(.05,.04,.08);
 vec3 c; vec3 emi=vec3(0.);
 if(A.a>.03){ vec2 wc=m==2?vec2(6.,4.):m==3?vec2(4.,5.):vec2(3.,3.); vec2 id=floor(uv*wc); float h=h21(id+vM.y*17.3); float fl=h21(vec2(id.y,vM.y*3.1)); float on=step(fl<.18?.25:.80,h); vec3 wcM=h21(id*1.7+vM.y)<.62?vec3(1.,.62,.30):(h21(id*2.3)<.5?vec3(.45,.75,1.):vec3(1.,.35,.65)); vec2 q=fract(uv*wc); float bl=.35+.65*vn(q*vec2(3.,7.)+id*9.); emi=wcM*on*bl*A.a*(.35+.75*h21(id+3.))*(vM.z>.5?1.4:.95); if(vW.y<3.4&&vM.z<.5) emi*=.25; }
 float wet=0.; vec3 spec=vec3(0.); vec3 R;
 if(gnd){
  vec2 g=vW.xz; vec4 rd=texture2D(uRoad,(g+vec2(46.,38.))/vec2(92.,76.)); alb=mix(alb,rd.rgb*(.6+A.r*.6),rd.a*.8);
  float roof=texture2D(uRoof,(g+vec2(46.,38.))/vec2(92.,76.)).r*31.9; float open=1.-smoothstep(.6,2.2,roof);
  float pd=vn(g*.23+3.)*.6+vn(g*.71)*.3+vn(g*2.3)*.1; float puddle=smoothstep(.50,.60,pd)*mix(.25,1.,open); wet=mix(.45,1.,open);
  vec2 rp=vec2(0.); if(open>.1&&dist<26.) for(int k=0;k<2;k++){ vec2 p=g*(1.7+float(k)*.9)+float(k)*7.3; vec2 id=floor(p); vec2 f=fract(p)-.5; float h=h21(id); float t=fract(uTime*(.9+h*.5)+h*7.); vec2 o=(vec2(h21(id+1.),h21(id+2.))-.5)*.5; vec2 dd=f-o; float r=length(dd); rp+=dd/max(r,.01)*sin((r-t*.45)*46.)*smoothstep(.07,.0,abs(r-t*.45))*(1.-t); }
  rp*=smoothstep(26.,8.,dist)*open; alb*=mix(1.,.55,wet); vec3 rn=normalize(vec3(nm.x*mix(.30,.02,puddle),1.,-nm.y*mix(.30,.02,puddle))+vec3(rp.x,0.,rp.y)*(.10+.16*puddle));
  float fr=.035+.965*pow(1.-max(0.,dot(v,rn)),5.); vec2 su=gl_FragCoord.xy/uRes; su+=rn.xz*vec2(.32,.55)/(1.+dist*.05); su.y-=0.; float lod=mix(4.6,.4,puddle)+nm.x*0.;
  vec3 rf=uReflOn>.5?textureLod(uRefl,su,lod).rgb:skyCol(reflect(-v,rn)); spec=rf*(fr*1.0+mix(.10,.30,puddle))*wet; nn=normalize(mix(nn,rn,.7));
 } else { R=reflect(-v,nn); float gl=1.-rough; float fr=.04+.96*pow(1.-max(0.,dot(v,nn)),5.); float occ=clamp(dot(L,vec3(.33))*2.2+.12,0.,1.3); if(uEnvOn>.5) spec=textureLod(uEnv,R,rough*6.5).rgb*(fr*.55+.10*gl)*gl*occ*1.5; if(A.a>.3) spec*=2.; }
 vec3 dl=dyn(vW,nn); c=alb*(L*.62+dl)+spec+emi;
 vec3 hv; for(int i=0;i<${NDL};i++){ vec3 d=uDL[i].xyz-vW; float q=dot(d,d); if(q<uDL[i].w*uDL[i].w){ hv=normalize(normalize(d)+v); c+=uDC[i]*pow(max(0.,dot(nn,hv)),60.)*(gnd?.9:.35)*(1.-rough)/(1.+q*.2); } }
 // capture zone outline, projected on whatever stands in it
 if(uZone.z>0.&&n.y>.5&&vW.y>uZoneY.x&&vW.y<uZoneY.y){ vec2 q=abs(vW.xz-uZone.xy)-uZone.zw; float d=max(q.x,q.y); float e=smoothstep(.16,.03,abs(d+.1))+step(d,0.)*(.05+.10*smoothstep(.90,1.,sin((vW.x+vW.z)*2.2-uTime*2.5))); c+=uZoneC*e; }
 gl_FragColor=vec4(fogIt(c,vW),1.); }`, { glslVersion: null });

// ---------- lit solids (cars, robots, guns). ambient cube from the baked probes
mk('solid', `attribute vec3 aCol; attribute float aGlow; varying vec3 vW,vN,vC; varying float vG; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vN=normalize(mat3(modelMatrix)*normal); vN.y*=uFlip; vC=aCol; vG=aGlow; gl_Position=projectionMatrix*viewMatrix*w; }`,
`varying vec3 vW,vN,vC; varying float vG; uniform samplerCube uEnv; uniform float uEnvOn; void main(){ if(uFlip<0.&&vW.y<.0) discard; vec3 n=normalize(vN),v=normalize(uCam-vW); vec3 c=vC; if(vG<.5){ float fr=pow(1.-max(0.,dot(n,v)),4.); if(uEnvOn>.5) c+=textureLod(uEnv,reflect(-v,n),1.8).rgb*(.05+.5*fr); c+=dyn(vW,n)*vC*2.; } else c=vC*vG; gl_FragColor=vec4(fogIt(c,vW),1.); }`);
const robotU = () => ({ uP: { value: Array.from({ length: 12 }, () => new THREE.Matrix4()) }, uA: { value: Array.from({ length: 6 }, () => V3(.2, .2, .2)) }, uTint: { value: V3(1, 1, 1) }, uHurt: { value: 0 }, uGhost: { value: 0 }, uFogOn: { value: 1 }, uRot: { value: new THREE.Matrix3() } });
const rvs = `attribute vec3 aCol; attribute float aGlow; attribute float aPart; uniform mat4 uP[12]; varying vec3 vW,vN,vC,vO; varying float vG; void main(){ mat4 P=uP[int(aPart+.5)]; vec4 w=modelMatrix*(P*vec4(position,1.)); vW=vec3(w.x,w.y*uFlip,w.z); vN=normalize(mat3(modelMatrix)*(mat3(P)*normal)); vN.y*=uFlip; vC=aCol; vG=aGlow; vO=position; gl_Position=projectionMatrix*viewMatrix*w; }`;
const rfs = `varying vec3 vW,vN,vC,vO; varying float vG; uniform samplerCube uEnv; uniform float uEnvOn,uHurt,uGhost,uFogOn; uniform vec3 uA[6],uTint; uniform mat3 uRot; void main(){ if(uFlip<0.&&vW.y<.0) discard; vec3 n=normalize(vN),v=normalize(uFogOn>.5?uCam-vW:-vW); vec3 q=n*n; vec3 L=(n.x>0.?uA[0]:uA[1])*q.x+(n.y>0.?uA[2]:uA[3])*q.y+(n.z>0.?uA[4]:uA[5])*q.z; L=max(L,vec3(.10,.10,.13)); float fr=pow(1.-max(0.,dot(n,v)),3.);
 vec3 c; if(vG<.5){ vec3 al=vC; c=al*(L*.62+(uFogOn>.5?dyn(vW,n):vec3(0.))); if(uEnvOn>.5) c+=textureLod(uEnv,uRot*reflect(-v,n),2.6).rgb*(.05+.55*fr)*(.35+dot(L,vec3(.4))); c+=uTint*(fr*.30+.012); } else if(vG<1.5) c=uTint*1.0*(.25+dot(L,vec3(.33))); else c=mix(uTint,vec3(1.),.25)*(vG-1.)*vC;
 c+=vec3(1.6,.5,.4)*uHurt*(.3+fr); if(uGhost>.01){ float s=step(.5,fract(vW.y*14.-uTime*3.)); c=mix(c,uTint*(.5+fr*2.)*(.6+.4*s),uGhost); } if(uFogOn>.5) c=fogIt(c,vW); gl_FragColor=vec4(c,1.); }`;
GFX.robotMat = () => new THREE.ShaderMaterial({ uniforms: Object.assign(robotU(), U), vertexShader: COMMON + rvs, fragmentShader: COMMON + rfs });

// ---------- neon signs and light strips
mk('sign', `attribute vec3 aCol; attribute vec2 aU; attribute vec4 aS; varying vec2 vU; varying vec3 vC,vW; varying vec4 vS; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vU=aU; vC=aCol; vS=aS; gl_Position=projectionMatrix*viewMatrix*w; }`,
`varying vec2 vU; varying vec3 vC,vW; varying vec4 vS; uniform sampler2D uSign; void main(){ float t=texture2D(uSign,vec2((vS.x+vU.x)*.25,1.-(vS.y+1.-vU.y)*.25)).r; float s=vS.z; float fl=1.-.75*step(.985,h21(vec2(floor(uTime*18.),s)))*step(.6,h21(vec2(s,2.))); float sc=.86+.14*sin(vW.y*60.+uTime*5.); vec3 c=vC*(pow(t,1.3)*2.3+pow(t,5.)*.0)*fl+vec3(1.)*pow(t,7.)*1.5*fl; float b=max(abs(vU.x-.5),abs(vU.y-.5)); c+=vC*.055*sc*vS.w; c+=vC*smoothstep(.012,.0,abs(b-.485))*.6*vS.w; gl_FragColor=vec4(fogIt(c+vec3(.006),vW),1.); }`);
mk('glow', `attribute vec3 aCol; varying vec3 vC,vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vC=aCol; gl_Position=projectionMatrix*viewMatrix*w; }`, `varying vec3 vC,vW; void main(){ gl_FragColor=vec4(fogIt(vC,vW),1.); }`);
mk('shaft', `attribute vec3 aCol; attribute float aK; varying vec3 vC,vW,vN; varying float vK; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vC=aCol; vN=normal; vK=aK; gl_Position=projectionMatrix*viewMatrix*w; }`, `varying vec3 vC,vW,vN; varying float vK; void main(){ vec3 v=normalize(uCam-vW); float f=abs(dot(normalize(vN),v)); float near=smoothstep(.5,4.,length(uCam-vW)); gl_FragColor=vec4(vC*pow(f,1.6)*vK*vK*near*(.8+.2*vn(vW.xz*2.+uTime*.3)),1.); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
mk('holo', `attribute vec3 aCol; varying vec3 vW,vN; void main(){ vec3 p=position; float g=step(.985,h21(vec2(floor(uTime*9.),floor(p.y*6.)))); p.x+=g*.12; vec4 w=modelMatrix*vec4(p,1.); vW=vec3(w.x,w.y*uFlip,w.z); vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`, `varying vec3 vW,vN; void main(){ vec3 v=normalize(uCam-vW); float f=pow(1.-abs(dot(normalize(vN),v)),1.5); float s=.55+.45*step(.45,fract(vW.y*16.-uTime*1.2)); vec3 c=mix(vec3(.05,.75,1.),vec3(1.,.2,.7),smoothstep(3.,6.2,vW.y+sin(uTime*.7)*.6)); gl_FragColor=vec4(c*(.10+f*1.0)*s,1.); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
mk('sky', `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*vec3(position.x,position.y*uFlip,position.z),1.); gl_Position=p.xyww; }`, `varying vec3 vD; void main(){ gl_FragColor=vec4(skyCol(normalize(vD)),1.); }`, { side: THREE.DoubleSide, depthWrite: false });
mk('zone', `attribute vec2 aU; varying vec2 vU; varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; vU=aU; gl_Position=projectionMatrix*viewMatrix*w; }`, `varying vec2 vU; varying vec3 vW; uniform vec3 uZoneC; void main(){ float h=vU.y; float a=pow(1.-h,2.4)*.36+smoothstep(.03,.0,h)*.8; a*=.75+.25*sin(vU.x*3.+uTime*2.); a+=smoothstep(.93,1.,sin(vU.x*6.283*.5))*pow(1.-h,1.5)*.25; a*=smoothstep(.4,2.6,length(uCam-vW)); gl_FragColor=vec4(uZoneC*a,1.); }`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

// ---------- geometry builder: flat shaded primitives with colour, glow and body part
class Build {
  constructor() { this.p = []; this.n = []; this.c = []; this.g = []; this.a = []; this.m = new THREE.Matrix4(); this.st = []; this.part = 0; }
  push(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) { this.st.push(this.m.clone()); this.m.multiply(new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V3(s, s, s))); return this; }
  pop() { this.m = this.st.pop(); return this; }
  tri(a, b, c, col, glow = 0, N) { const A = V3(...a).applyMatrix4(this.m), B = V3(...b).applyMatrix4(this.m), C = V3(...c).applyMatrix4(this.m), n = B.clone().sub(A).cross(C.clone().sub(A)).normalize(); [A, B, C].forEach((q, i) => { const w = N ? V3(...N[i]).transformDirection(this.m) : n; this.p.push(q.x, q.y, q.z); this.n.push(w.x, w.y, w.z); this.c.push(...col); this.g.push(glow); this.a.push(this.part); }); return this; }
  quad(a, b, c, d, col, glow = 0, N) { return this.tri(a, b, c, col, glow, N && [N[0], N[1], N[2]]).tri(a, c, d, col, glow, N && [N[0], N[2], N[3]]); }
  // box centred at x,y,z with bevelled long edges; tx, tz taper the top
  box(x, y, z, w, h, d, col, glow = 0, bev = 0, tx = 1, tz = 1) {
    const X = w / 2, Y = h / 2, Z = d / 2, b = Math.min(bev, X * .6, Z * .6), ring = (yy, kx, kz) => { const q = [[X, -Z + b], [X, Z - b], [X - b, Z], [-X + b, Z], [-X, Z - b], [-X, -Z + b], [-X + b, -Z], [X - b, -Z]].map(([a, c]) => [x + a * kx, y + yy, z + c * kz]); return b ? q : [q[1], q[4], q[5], q[0]]; };
    const L = ring(-Y, 1, 1), T = ring(Y, tx, tz), n = L.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(L[j], L[i], T[i], T[j], col, glow); } for (let i = 1; i < n - 1; i++) { this.tri(T[0], T[i + 1], T[i], col, glow); this.tri(L[0], L[i], L[i + 1], col, glow); } return this;
  }
  // tube along local z from z0 to z1
  tube(x, y, z0, z1, r0, r1, n, col, glow = 0) { if (z0 > z1) { [z0, z1] = [z1, z0]; [r0, r1] = [r1, r0]; } for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, c = Math.cos(a), s = Math.sin(a), e = Math.cos(b), f = Math.sin(b), N = [[c, s, 0], [e, f, 0], [e, f, 0], [c, s, 0]]; this.quad([x + c * r0, y + s * r0, z0], [x + e * r0, y + f * r0, z0], [x + e * r1, y + f * r1, z1], [x + c * r1, y + s * r1, z1], col, glow, z1 > z0 ? N : N); if (z1 > z0) { this.tri([x, y, z0], [x + e * r0, y + f * r0, z0], [x + c * r0, y + s * r0, z0], col, glow); this.tri([x, y, z1], [x + c * r1, y + s * r1, z1], [x + e * r1, y + f * r1, z1], col, glow); } } return this; }
  cyl(x, y0, y1, z, r0, r1, n, col, glow = 0) { this.push(x, 0, z, -Math.PI / 2); this.tube(0, 0, y0, y1, r0, r1, n, col, glow); return this.pop(); }
  ball(x, y, z, r, col, glow = 0, n = 10, sy = 1) { const P = (i, j) => { const a = i / n * 6.2832, b = j / (n / 2) * Math.PI; return [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)]; }, T = q => [x + q[0] * r, y + q[1] * r * sy, z + q[2] * r]; for (let j = 0; j < n / 2; j++) for (let i = 0; i < n; i++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); if (j) this.tri(T(a), T(b), T(c), col, glow, [a, b, c]); if (j < n / 2 - 1) this.tri(T(a), T(c), T(d), col, glow, [a, c, d]); } return this; }
  geo() { const g = new THREE.BufferGeometry(), F = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); F('position', this.p, 3); F('normal', this.n, 3); F('aCol', this.c, 3); F('aGlow', this.g, 1); F('aPart', this.a, 1); return g; }
}
GFX.Build = Build;

// ---------- weapons: barrel points to -z, grip at the origin
const GM = [.055, .06, .075], GL = [.15, .16, .19], GD = [.018, .02, .027], WH = [1, 1, 1];
GFX.guns = [
  () => { const b = new Build(); b.box(0, .02, -.12, .075, .12, .46, GM, 0, .018); b.box(0, .095, -.10, .05, .04, .40, GL, 0, .012); b.box(0, .03, -.46, .055, .075, .26, GL, 0, .015); b.tube(0, .035, -.60, -.74, .02, .02, 10, GD); b.tube(0, .035, -.73, -.78, .032, .028, 10, GL); for (let i = 0; i < 5; i++) b.box(0, .03, -.37 - i * .045, .06, .05, .018, WH, 2.6); b.box(0, -.10, .03, .045, .15, .07, GD, 0, .012); b.box(0, -.12, -.17, .05, .20, .085, GL, 0, .012); b.box(.0, -.12, -.215, .02, .16, .006, WH, 2.2); b.box(0, .0, .20, .05, .10, .22, GD, 0, .015); b.box(0, -.02, .31, .055, .15, .03, GL, 0, .01); b.box(0, .13, -.14, .022, .03, .09, GD, 0, .006); for (const x of [.018, -.018]) b.box(x, .158, -.14, .005, .036, .05, GD); b.box(0, .176, -.14, .041, .005, .05, GD); b.box(0, .147, -.14, .010, .004, .012, WH, 2.4); b.box(.041, .04, -.05, .004, .02, .16, WH, 2.4); b.box(-.041, .04, -.05, .004, .02, .16, WH, 2.4); return b; },
  () => { const b = new Build(); b.box(0, .02, -.08, .10, .13, .38, GM, 0, .025); for (const x of [-.032, .032]) { b.tube(x, .05, -.26, -.62, .030, .030, 12, GL); b.tube(x, .05, -.60, -.65, .037, .037, 12, GD); } b.box(0, -.01, -.42, .085, .06, .20, GD, 0, .02); for (let i = 0; i < 4; i++) b.box(0, -.01, -.35 - i * .045, .092, .064, .014, GL, 0, .01); b.box(0, -.10, .06, .05, .16, .08, GD, 0, .015); b.box(0, -.01, .22, .06, .11, .22, GD, 0, .02); b.box(0, .093, -.05, .055, .02, .30, GD, 0, .008); b.box(0, .105, -.05, .016, .008, .24, WH, 2.4); for (let i = 0; i < 4; i++) b.box(.056, .02, -.18 + i * .06, .014, .05, .035, WH, 2.3); return b; },
  () => { const b = new Build(); b.box(0, .0, -.06, .07, .12, .44, GM, 0, .018); for (const y of [.055, -.02]) b.box(0, y, -.62, .035, .028, .86, GL, 0, .008); b.box(0, .018, -.62, .014, .04, .82, WH, 2.8); for (let i = 0; i < 5; i++) b.box(0, .018, -.34 - i * .15, .066, .125, .03, GD, 0, .01); b.box(0, -.12, .05, .045, .16, .07, GD, 0, .012); b.box(0, -.03, .27, .05, .12, .26, GD, 0, .015); b.box(0, -.035, .40, .06, .16, .03, GL, 0, .01); b.tube(0, .125, -.24, .06, .028, .028, 12, GD); b.tube(0, .125, -.30, -.24, .038, .030, 12, GL); b.tube(0, .125, -.303, -.301, .030, .030, 12, WH, 1.8); b.box(0, .085, -.09, .02, .04, .08, GL); return b; },
  () => { const b = new Build(); b.box(0, .02, -.04, .12, .15, .34, GM, 0, .03); b.tube(0, .03, -.20, -.52, .068, .062, 14, GL); b.tube(0, .03, -.50, -.58, .082, .074, 14, GD); b.tube(0, .03, -.583, -.581, .056, .056, 14, WH, 2.6); b.ball(0, .11, -.05, .062, WH, 2.4, 12); b.box(0, .11, -.05, .15, .02, .03, GD); b.box(0, .11, -.05, .03, .02, .15, GD); for (let i = 0; i < 3; i++) b.tube(0, .03, -.26 - i * .08, -.29 - i * .08, .076, .076, 14, GD); b.box(0, -.11, .06, .05, .16, .08, GD, 0, .015); b.box(0, .0, .20, .08, .12, .18, GD, 0, .02); b.box(0, -.09, -.28, .045, .10, .07, GD, 0, .012); return b; }
].map(f => f());

// ---------- robot: twelve rigid parts posed in the shader
const ROBOT = (() => {
  const b = new Build(), A = [.42, .44, .48], D = [.07, .075, .09], M = [.18, .19, .23], C = WH, part = (i, f) => { b.part = i; f(); };
  part(0, () => { b.box(0, .0, 0, .30, .17, .21, D, 0, .04); b.box(0, .02, -.105, .12, .11, .03, A, 0, .01); for (const s of [1, -1]) b.box(s * .17, -.02, 0, .06, .16, .17, A, 0, .02); });
  part(1, () => { b.box(0, .10, 0, .25, .16, .18, D, 0, .04); b.box(0, .34, 0, .42, .34, .27, A, 0, .07, 1.06, .9); b.box(0, .38, -.135, .27, .20, .05, M, 0, .03, .8, 1); b.box(0, .39, -.166, .09, .055, .012, C, 3.2); for (const s of [1, -1]) { b.box(s * .145, .30, -.142, .035, .15, .012, C, 1); b.box(s * .11, .37, .17, .12, .30, .10, M, 0, .03); b.box(s * .11, .26, .225, .07, .07, .02, C, 2.6); } b.box(0, .55, 0, .17, .08, .16, D, 0, .03); });
  part(2, () => { b.box(0, .12, .0, .21, .23, .25, A, 0, .06, .86, .86); b.box(0, .115, -.115, .175, .075, .06, C, 3.6, .02); b.box(0, .03, -.09, .13, .07, .09, D, 0, .02); for (const s of [1, -1]) b.box(s * .115, .11, .01, .03, .11, .11, M, 0, .02); b.box(.075, .29, .06, .012, .14, .012, D); b.box(.075, .365, .06, .02, .02, .02, C, 3); b.box(0, .245, .02, .05, .02, .18, C, 1); });
  for (const s of [-1, 1]) { const o = s < 0 ? 0 : 2; part(3 + o, () => { b.ball(0, 0, 0, .085, D, 0, 8); b.box(s * .035, .02, 0, .16, .15, .20, A, 0, .05, .8, .8); b.box(s * .105, .02, 0, .014, .08, .12, C, 1); b.box(0, -.16, 0, .09, .20, .10, D, 0, .025); }); part(4 + o, () => { b.ball(0, 0, 0, .06, M, 0, 8); b.box(0, -.13, 0, .11, .22, .13, A, 0, .035, .8, .8); b.box(0, -.27, 0, .085, .08, .10, D, 0, .025); });
    part(7 + o, () => { b.ball(0, 0, 0, .09, D, 0, 8); b.box(0, -.20, 0, .15, .30, .18, A, 0, .045, 1, 1); b.box(0, -.39, 0, .10, .10, .12, D, 0, .03); b.box(s * .08, -.2, 0, .012, .2, .05, C, 1); }); part(8 + o, () => { b.ball(0, 0, -.01, .075, M, 0, 8); b.box(0, -.19, .015, .13, .32, .17, A, 0, .045, 1, .9); b.box(0, -.12, -.075, .08, .14, .03, M, 0, .015); b.box(0, -.40, -.04, .13, .09, .28, D, 0, .035, .9, .8); b.box(0, -.30, .10, .05, .10, .02, C, 2.2); }); }
  return b.geo();
})();
const gunGeo = GFX.guns.map(b => { b.a.fill(11); return b.geo(); });
const mm = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V3(1, 1, 1));
class Robot {
  constructor(scene, col) { this.g = new THREE.Group(); this.m = GFX.robotMat(); this.m.uniforms.uTint.value.set(...COLORS[col % 8]); this.b = new THREE.Mesh(ROBOT, this.m); this.gun = new THREE.Mesh(gunGeo[0], this.m); this.b.frustumCulled = this.gun.frustumCulled = false; this.g.add(this.b, this.gun); scene.add(this.g); this.ph = 0; this.air = 0; this.lean = 0; this.leanS = 0; this.hurt = 0; this.w = 0; this.fire = 0; this.lyaw = null; }
  dispose() { this.g.parent?.remove(this.g); this.m.dispose(); }
  // vx,vz world velocity
  pose(x, y, z, yaw, pitch, vx, vz, ground, w, dt, reload) {
    const sp = Math.hypot(vx, vz), f = -Math.sin(yaw) * vx - Math.cos(yaw) * vz, s = Math.cos(yaw) * vx - Math.sin(yaw) * vz, run = Math.min(1, sp / 6); this.ph += dt * sp * 1.55 * (f < -.5 ? -1 : 1); this.air += ((ground ? 0 : 1) - this.air) * Math.min(1, dt * 12); this.lean += (f * .028 - this.lean) * Math.min(1, dt * 10); this.leanS += (s * .02 - this.leanS) * Math.min(1, dt * 10); this.hurt = Math.max(0, this.hurt - dt * 5); this.fire = Math.max(0, this.fire - dt * 9);
    this.g.position.set(x, y, z); this.g.rotation.set(0, yaw, 0, 'YXZ'); const side = Math.atan2(-s, Math.abs(f) + .5) * run * .7 * (f < -.5 ? -1 : 1);
    const P = this.m.uniforms.uP.value, ph = this.ph, k = run * (1 - this.air), bob = Math.abs(Math.sin(ph)) * .06 * k, hip = .90 - .03 * run - .04 * this.air + bob - .02;
    const R = mm(0, hip, 0, -this.lean * .6, side, -this.leanS); P[0].copy(R); const T = P[1].copy(R).multiply(mm(0, .06, 0, -this.lean * .8 + pitch * .28, -side + Math.sin(ph) * .07 * k, 0)); P[2].copy(T).multiply(mm(0, .60, 0, pitch * .55, 0, 0));
    const re = reload ? Math.sin(performance.now() * .008) * .25 : 0, ap = pitch * .72 + this.fire * .12;
    P[5].copy(T).multiply(mm(.26, .47, 0, .62 + ap, -.12, .12)); P[6].copy(P[5]).multiply(mm(0, -.28, 0, 1.12, -.30, 0)); P[3].copy(T).multiply(mm(-.26, .47, 0, 1.02 + ap + re, -.62, -.10)); P[4].copy(P[3]).multiply(mm(0, -.28, 0, .66 - re, .2, 0));
    P[11].copy(T).multiply(mm(.10, .38, -.02, ap, 0, 0)).multiply(mm(.03, -.06, -.36 + this.fire * .07, 0, .0, 0)); if (w === 3) P[11].multiply(mm(0, -.02, 0));
    for (const [i, o, sd] of [[7, 0, -1], [9, Math.PI, 1]]) { const c = ph + o, th = Math.sin(c) * .78 * k + .10 + this.air * (sd > 0 ? .95 : .35), kn = -(Math.max(0, Math.cos(c)) * 1.25 * k + .16 + this.air * (sd > 0 ? 1.3 : .8)); P[i].copy(R).multiply(mm(sd * .105, -.05, 0, th, 0, sd * .03)); P[i + 1].copy(P[i]).multiply(mm(0, -.43, 0, kn, 0, 0)); }
    if (this.w !== w) { this.w = w; this.gun.geometry = gunGeo[w]; } this.m.uniforms.uHurt.value = this.hurt; GFX.probe(x, y + 1, z, this.m.uniforms.uA.value);
  }
}
GFX.Robot = Robot;

// ---------- baked probes: six-sided ambient light anywhere in the map
let PR = null; const PX = 37, PZ = 29, PY = [1, 2.9, 5.4, 8];
GFX.probe = (x, y, z, out) => { if (!PR) return; const fx = Math.max(0, Math.min(PX - 1.001, (x + 36) / 2)), fz = Math.max(0, Math.min(PZ - 1.001, (z + 28) / 2)); let l = 0; while (l < 2 && y > PY[l + 1]) l++; const ty = Math.max(0, Math.min(1, (y - PY[l]) / (PY[l + 1] - PY[l]))), i = fx | 0, k = fz | 0, a = fx - i, b = fz - k; for (let s = 0; s < 6; s++) { let r = 0, g = 0, u = 0; for (let q = 0; q < 8; q++) { const w = (q & 1 ? a : 1 - a) * (q & 2 ? b : 1 - b) * (q & 4 ? ty : 1 - ty); if (!w) continue; const o = (((l + (q >> 2)) * PZ + k + (q >> 1 & 1)) * PX + i + (q & 1)) * 18 + s * 3; r += PR[o] * w; g += PR[o + 1] * w; u += PR[o + 2] * w; } out[s].set(r, g, u); } };

// ---------- billboards
class Sprites {
  constructor(scene, cap) {
    this.cap = cap; this.n = 0; const g = this.g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const mkA = k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; }; g.setAttribute('iP', this.p = mkA(4)); g.setAttribute('iC', this.c = mkA(4)); g.setAttribute('iD', this.d = mkA(4));
    const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: COMMON + `attribute vec4 iP,iC,iD; varying vec2 vU; varying vec4 vC; varying float vK,vF; void main(){ vU=position.xy; vC=iC; vK=iD.w; vec3 p=iP.xyz; p.y*=uFlip; vec4 m; float L=length(iD.xyz);
 if(vK>4.5){ vec3 dir=iD.xyz; dir.y*=uFlip; vec3 a=p+dir*(position.y*.5+.5); vec3 e=(uFlip<0.?vec3(uCam.x,uCam.y,uCam.z):uCam)-a; vec3 sd=normalize(cross(dir,e)); m=viewMatrix*vec4(a+sd*position.x*iP.w,1.); }
 else { m=viewMatrix*vec4(p,1.); float a=iD.x; vec2 q=position.xy; q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); m.xy+=q*iP.w; m.z+=iD.y; }
 vF=exp(-length(m.xyz)*.010); gl_Position=projectionMatrix*m; }`,
      fragmentShader: `varying vec2 vU; varying vec4 vC; varying float vK,vF; void main(){ float r=length(vU),a; if(vK>4.5){ float s=1.-abs(vU.x); a=s*s*.5+smoothstep(.75,1.,s)*1.4; a*=vK>5.5?smoothstep(-1.,.6,vU.y)*smoothstep(1.,.92,vU.y):1.; } else { if(r>1.) discard;
 if(vK<.5){ a=1.-r; a=a*a*a+.3*smoothstep(.22,.0,r); } else if(vK<1.5) a=smoothstep(1.,.1,r)*.8; else if(vK<2.5) a=smoothstep(.12,.02,abs(r-.86)); else if(vK<3.5){ vec2 q=abs(vU); a=max(0.,1.-r)*(.02/(q.x*q.y+.02)); a*=a; a+=smoothstep(.25,.0,r); } else a=pow(1.-r,1.4); }
 a*=vF; gl_FragColor=vec4(vC.rgb*a,a*vC.a); }` });
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; scene.add(this.mesh);
  }
  begin() { this.n = 0; }
  // kinds: 0 glow 1 puff 2 ring 3 star 4 soft. solid 0 adds light, 1 covers
  add(x, y, z, s, c, k = 1, solid = 0, kind = 0, rot = 0, push = 0) { if (this.n >= this.cap) return; const a = this.n++ * 4; this.p.array.set([x, y, z, s], a); this.c.array.set([c[0] * k, c[1] * k, c[2] * k, solid], a); this.d.array.set([rot, push, 0, kind], a); }
  // beam from a to b. head 1 fades toward the start
  beam(x, y, z, X, Y, Z, w, c, k = 1, head = 0) { if (this.n >= this.cap) return; const a = this.n++ * 4; this.p.array.set([x, y, z, w], a); this.c.array.set([c[0] * k, c[1] * k, c[2] * k, 0], a); this.d.array.set([X - x, Y - y, Z - z, head ? 6 : 5], a); }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of [this.p, this.c, this.d]) { a.clearUpdateRanges?.(); a.addUpdateRange?.(0, this.n * 4); a.needsUpdate = true; } }
}

// ---------- the city
const cityGeo = () => {
  const p = [], n = [], t = [], m = [], u = [], l = [], { faces, AW, AH } = FACES; faces.forEach((f, i) => {
    const seed = Math.round(Math.abs(f.n[0]) > .5 ? f.o[0] * 3 + f.o[2] * .1 : f.o[2] * 3 + f.o[0] * .1), fl = Math.abs(f.n[1]) > .5, vs = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]; const list = f.tri ? (f.up ? [[0, 0], [1, 0], [1, 1]] : [[0, 0], [1, 0], [0, 1]]) : vs; const flip = f.tri && ((f.u[0] ? f.n[2] < 0 : f.n[0] > 0));
    const ud = f.u.map(q => q / f.U); for (const [s, r] of flip ? [list[0], list[2], list[1]] : list) { const q = [0, 1, 2].map(k => f.o[k] + f.u[k] * s + f.v[k] * r); p.push(...q); n.push(...f.n); t.push(...f.tint); m.push(f.mat, seed, f.far); if (fl) u.push(q[0], -q[2]); else u.push(ud[0] * q[0] + ud[2] * q[2], q[1]); l.push((f.ax + .5 + s * (f.w - 1)) / AW, (f.ay + .5 + r * (f.h - 1)) / AH); }
  });
  const g = new THREE.BufferGeometry(); for (const [k, a, c] of [['position', p, 3], ['normal', n, 3], ['aT', t, 3], ['aM', m, 3], ['aU', u, 2], ['aL', l, 2]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, c)); return g;
};
const signGeo = () => { const p = [], c = [], u = [], s = []; MAP.signs.forEach((q, i) => { const r = { s: [1, 0, 0, 1], n: [-1, 0, 0, -1], e: [0, -1, 1, 0], w: [0, 1, -1, 0] }[q.face], X = q.w / 2, Y = q.h / 2; for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push(q.x + r[0] * (a - .5) * q.w + r[2] * .03, q.y + (b - .5) * q.h, q.z + r[1] * (a - .5) * q.w + r[3] * .03); c.push(...q.col); u.push(a, b); s.push(q.cell & 3, q.cell >> 2, i, q.y < 5 ? 1 : .55); } }); const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', p, 3], ['aCol', c, 3], ['aU', u, 2], ['aS', s, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); return g; };
// light panels, bridge strips and cables: plain glowing or dark shapes
const glowGeo = () => { const b = new Build(); for (const l of MAP.lamps) { b.box(l.x, l.y - .02 + (l.post ? .08 : .02), l.z, l.w, .05, l.d, l.col.map(c => c * (l.post ? 3.2 : 2.6))); if (l.post) b.box(l.x, l.y + .14, l.z, l.w + .12, .08, l.d + .12, [.03, .03, .04]); }
  const S = (x0, y, z0, x1, z1, c, k = 2.2) => b.box((x0 + x1) / 2, y, (z0 + z1) / 2, Math.max(.05, Math.abs(x1 - x0)), .05, Math.max(.05, Math.abs(z1 - z0)), c.map(v => v * k)), y = MAP.UP - .2, C = [.1, .85, 1], P = [1, .12, .55], O = [1, .42, .08], G = [.2, 1, .45];
  S(-13.8, y, -10.97, 9.6, -10.97, C); S(-13.8, y, -14.23, 9.6, -14.23, C); S(10.57, y, -8, 10.57, 8, O); S(14.03, y, -8, 14.03, 8, O); S(-25.03, y, -7.8, -25.03, 8.8, G); S(-21.77, y, -7.8, -21.77, 8.8, G); S(14, y, 7.97, 29, 7.97, C); S(-27.2, y, 8.77, -25, 8.77, P); S(-21.8, y, 8.77, -11.8, 8.77, P); S(-11.77, y, 8.8, -11.77, 20.2, P); S(-28.2, y, -7.77, -25, -7.77, O); S(-21.8, y, -7.77, -13.8, -7.77, O); S(-13.77, y, -11, -13.77, -7.8, O);
  for (const [x, z, X, Z, h] of [[-13.8, -9, -9, -28, 9], [10, -27, 14, -13, 10], [-28, 3, -36, 8, 8], [29, 4, 36, -6, 9], [-12, 26, -3, 16, 9]]) for (let k = 0; k < 2; k++) { let a = null; for (let i = 0; i <= 10; i++) { const t = i / 10, q = [x + (X - x) * t + k * .3, h + k * .4 - Math.sin(t * 3.1416) * 1.3, z + (Z - z) * t]; if (a) { const L = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2]); b.push((a[0] + q[0]) / 2, (a[1] + q[1]) / 2, (a[2] + q[2]) / 2, Math.asin((q[1] - a[1]) / L), Math.atan2(-(q[0] - a[0]), -(q[2] - a[2]))); b.box(0, 0, 0, .03, .03, L, [.012, .012, .018]); b.pop(); } a = q; } }
  for (const d of MAP.pads) { b.cyl(d.x, .0, .10, d.z, .98, .90, 20, [.06, .07, .08]); b.cyl(d.x, .10, .115, d.z, .72, .72, 20, G.map(v => v * 1.5)); b.cyl(d.x, .115, .13, d.z, .56, .56, 20, [.05, .06, .07]); }
  return b.geo(); };
const shaftGeo = () => { const p = [], n = [], c = [], k = []; const cone = (x, y, z, r0, r1, h, col, s) => { for (let i = 0; i < 20; i++) { const P = (j, r, yy) => [x + Math.cos(j / 20 * 6.2832) * r, yy, z + Math.sin(j / 20 * 6.2832) * r], N = j => [Math.cos(j / 20 * 6.2832), .2, Math.sin(j / 20 * 6.2832)], q = [[P(i, r0, y), N(i), 1], [P(i, r1, y - h), N(i), 0], [P(i + 1, r1, y - h), N(i + 1), 0], [P(i, r0, y), N(i), 1], [P(i + 1, r1, y - h), N(i + 1), 0], [P(i + 1, r0, y), N(i + 1), 1]]; for (const [a, b, e] of q) { p.push(...a); n.push(...b); c.push(...col.map(v => v * s)); k.push(e); } } }; for (const l of MAP.lamps) if (l.post) cone(l.x, l.y - .02, l.z, .6, 2.6, 4.9, l.col, .20); for (const d of MAP.pads) cone(d.x, 2.6, d.z, .9, .8, 2.5, [.2, 1, .45], .001); const g = new THREE.BufferGeometry(); for (const [a, b, m] of [['position', p, 3], ['normal', n, 3], ['aCol', c, 3], ['aK', k, 1]]) g.setAttribute(a, new THREE.Float32BufferAttribute(b, m)); return g; };
const carGeo = () => { const b = new Build(), A = Array.from({ length: 6 }, () => V3()); for (const q of MAP.boxes) if (q.car) { const X = q.x1 - q.x0, Z = q.z1 - q.z0, along = Z > X, x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2, s0 = b.p.length / 3; b.push(x, q.y0, z, 0, along ? 0 : Math.PI / 2); const C = q.tint.map(v => v * 1.6), K = [.02, .022, .03], T = [.05, .055, .07];
    b.box(0, .52, 0, 2.05, .46, 4.3, C, 0, .28, .95, .96); b.box(0, .98, .25, 1.72, .50, 2.3, K, 0, .3, .78, .66); b.box(0, 1.24, .28, 1.2, .04, 1.3, C, 0, .1); b.box(0, .30, 0, 1.7, .16, 3.7, T, 0, .2); for (const sx of [1, -1]) { b.box(sx * .72, .60, -2.12, .42, .07, .08, [2.6, 2.7, 3.2], 1); b.box(sx * .66, .64, 2.10, .60, .06, .08, [3.2, .12, .10], 1); b.box(sx * .86, .24, 0, .05, .04, 3.2, [.1, .7, 1.1], 1); for (const sz of [1.35, -1.35]) b.box(sx * .82, .24, sz, .34, .30, .74, T, 0, .1); }
    b.pop(); GFX.probe(x, q.y0 + 1.2, z, A); for (let i = s0; i < b.p.length / 3; i++) if (!b.g[i]) { const nx = b.n[i * 3], ny = b.n[i * 3 + 1], nz = b.n[i * 3 + 2], a = A[nx > 0 ? 0 : 1], u = A[ny > 0 ? 2 : 3], w = A[nz > 0 ? 4 : 5]; ['x', 'y', 'z'].forEach((k, j) => { b.c[i * 3 + j] *= Math.max(.07, a[k] * nx * nx + u[k] * ny * ny + w[k] * nz * nz) * .7; }); } } return b.geo(); };
const holoGeo = () => { const b = new Build(); b.push(0, 0, 0, 0, 0, 0, 1); const O = []; for (let i = 0; i < 3; i++) { b.push(0, 4.5, 0, .5 + i * .9, i * 1.1, i * .4); for (let k = 0; k < 40; k++) { const a = k / 40 * 6.2832, c = (k + 1) / 40 * 6.2832, r = 1.75 - i * .28, w = .07; b.quad([Math.cos(a) * r, -w, Math.sin(a) * r], [Math.cos(c) * r, -w, Math.sin(c) * r], [Math.cos(c) * r, w, Math.sin(c) * r], [Math.cos(a) * r, w, Math.sin(a) * r], WH); } b.pop(); } b.ball(0, 4.5, 0, .85, WH, 0, 14); b.cyl(0, 2.6, 3.7, 0, .12, .7, 16, WH); b.pop(); return b.geo(); };

// ---------- rain: streaks that stop at roofs
const makeRain = (scene, n) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = Math.random(); g.setAttribute('iR', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({ uniforms: Object.assign({ uAmt: { value: 1 } }, U), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: COMMON + `attribute vec4 iR; uniform sampler2D uRoof; varying float vA; varying vec2 vU; void main(){ vec3 B=vec3(26.,15.,26.); vec3 q=iR.xyz*B; q.y-=uTime*(17.+iR.w*6.); q.x+=q.y*.0; vec3 o=uCam-B*vec3(.5,.42,.5); vec3 w=mod(q-o,B)+o; float roof=texture2D(uRoof,(w.xz+vec2(46.,38.))/vec2(92.,76.)).r*31.9; float ok=step(roof-.1,w.y)*step(0.,w.y); vec3 e=uCam-w; float d=length(e); vec3 dir=vec3(.05,1.,.02); vec3 sd=normalize(cross(dir,e)); w+=dir*position.y*(.42+iR.w*.3)+sd*position.x*(.0035+d*.0006); vA=ok*smoothstep(.7,2.5,d)*smoothstep(13.,7.,d)*.17; vU=vec2(position.x,position.y); vec3 L=dyn(w,vec3(0.,1.,0.)); vA+=min(.5,dot(L,vec3(.1)))*ok*smoothstep(.7,2.,d); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: `varying float vA; varying vec2 vU; void main(){ gl_FragColor=vec4(vec3(.62,.70,.95)*vA*(1.-abs(vU.x))*sin(vU.y*3.14),1.); }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 9; scene.add(o); return o; };

// ---------- final image
class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new THREE.Scene(); this.q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.q.frustumCulled = false; this.sc.add(this.q); const vs = `varying vec2 v; void main(){ v=uv; gl_Position=vec4(position.xy,0.,1.); }`, M = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: f, depthTest: false, depthWrite: false });
    this.down = M({ t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 0 } }, `varying vec2 v; uniform sampler2D t; uniform vec2 px; uniform float th; void main(){ vec3 c=(min(texture2D(t,v+px*vec2(-1,-1)).rgb,vec3(9.))+min(texture2D(t,v+px*vec2(1,-1)).rgb,vec3(9.))+min(texture2D(t,v+px*vec2(-1,1)).rgb,vec3(9.))+min(texture2D(t,v+px).rgb,vec3(9.)))*.25; if(th>0.){ float l=max(c.r,max(c.g,c.b)); c*=max(0.,l-th)/max(l,.001);} gl_FragColor=vec4(c,1.); }`);
    this.blur = M({ t: { value: null }, d: { value: new THREE.Vector2() } }, `varying vec2 v; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,v).rgb*.227; c+=(texture2D(t,v+d*1.385).rgb+texture2D(t,v-d*1.385).rgb)*.316; c+=(texture2D(t,v+d*3.23).rgb+texture2D(t,v-d*3.23).rgb)*.0702; gl_FragColor=vec4(c,1.); }`);
    this.fin = M({ t: { value: null }, b1: { value: null }, b2: { value: null }, hurt: { value: 0 }, low: { value: 0 }, dead: { value: 0 }, dash: { value: 0 }, over: { value: 0 }, scope: { value: 0 }, tm: U.uTime, asp: { value: 1 }, bri: { value: 1 } }, `varying vec2 v; uniform sampler2D t,b1,b2; uniform float hurt,low,dead,dash,over,scope,tm,asp,bri; float h(vec2 p){ return fract(sin(dot(p,vec2(12.98,78.23)))*43758.54); } vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 c=v-.5; float r=length(c*vec2(1.,.8)); vec2 o=c*r*r*(.006+hurt*.03+dash*.02); vec3 s=vec3(texture2D(t,v-o).r,texture2D(t,v).g,texture2D(t,v+o).b); if(dash>.02){ vec3 a=s; for(int i=1;i<5;i++) a+=texture2D(t,v-c*float(i)*.014*dash*smoothstep(.1,.6,r)).rgb; s=a/5.; }
 s+=texture2D(b1,v).rgb*.42+texture2D(b2,v).rgb*.62; s*=1.-smoothstep(.35,.85,r)*.42; float e=smoothstep(.22,.72,r); s=mix(s,vec3(.9,.03,.05)*(.4+s),e*min(.85,hurt+low*(.30+.12*sin(tm*6.)))); s+=vec3(.35,.10,.5)*over*e*.5; float g=dot(s,vec3(.3,.6,.1)); s=mix(s,vec3(g)*vec3(.7,.8,1.),dead*.8); if(scope>.01){ float q=length(c*vec2(asp,1.)); s*=mix(1.,smoothstep(.49,.46,q),scope); }
 s=aces(s*1.5*bri); s=pow(s,vec3(1./2.2)); s=mix(s,s*s*(3.-2.*s),.25); s+=(h(v*917.+fract(tm))-.5)*.022; gl_FragColor=vec4(s,1.); }`);
  }
  size(w, h, ms) { this.dispose(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }; this.a = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: Math.min(ms, GFX.maxMs ??= (() => { const g = GFX.r.getContext(), l = g.getInternalformatParameter(g.RENDERBUFFER, g.RGBA16F, g.SAMPLES); return l?.length ? l[0] : 0; })()) }); const m = k => new THREE.WebGLRenderTarget(Math.max(2, w / k | 0), Math.max(2, h / k | 0), o); this.h = m(2); this.s1 = m(4); this.s2 = m(4); this.w1 = m(12); this.w2 = m(12); this.fin.uniforms.asp.value = w / h; }
  dispose() { for (const k of ['a', 's1', 's2', 'w1', 'w2', 'h']) this[k]?.dispose(); }
  pass(m, to) { this.q.material = m; this.r.setRenderTarget(to); this.r.render(this.sc, this.cam); }
  finish() { const D = this.down.uniforms, B = this.blur.uniforms, F = this.fin.uniforms, dn = (s, t, th) => { D.t.value = s.texture; D.px.value.set(.5 / t.width, .5 / t.height); D.th.value = th; this.pass(this.down, t); }, bl = (x, y, k) => { B.t.value = x.texture; B.d.value.set(k / x.width, 0); this.pass(this.blur, y); B.t.value = y.texture; B.d.value.set(0, k / x.height); this.pass(this.blur, x); }; dn(this.a, this.h, .8); dn(this.h, this.s1, 0); bl(this.s1, this.s2, 1); dn(this.s1, this.w1, 0); bl(this.w1, this.w2, 1); bl(this.w1, this.w2, 2.2); F.t.value = this.a.texture; F.b1.value = this.s1.texture; F.b2.value = this.w1.texture; this.pass(this.fin, null); }
}

// ---------- set-up and frame
GFX.init = async (canvas, progress = () => { }) => {
  const r = GFX.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false }); r.autoClear = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; THREE.ColorManagement.enabled = false;
  progress(.1, 'Loading city light'); const img = await new Promise((ok, no) => new THREE.TextureLoader().load(BAKED.light, ok, undefined, no)); img.flipY = false; img.minFilter = img.magFilter = THREE.LinearFilter; img.generateMipmaps = false; U.uLight.value = img;
  const pb = Uint8Array.from(atob(BAKED.probes), c => c.charCodeAt(0)); PR = new Float32Array(pb.length); for (let i = 0; i < pb.length; i++) PR[i] = (pb[i] / 255) ** 2 * 6;
  progress(.4, 'Painting surfaces'); await new Promise(q => setTimeout(q, 20)); try { await Promise.race([document.fonts.load('800 40px "Big Shoulders Display"'), new Promise(q => setTimeout(q, 2500))]); } catch { }
  [U.uTexA.value, U.uTexB.value] = TEX.make(); [U.uRoad.value, U.uRoof.value] = TEX.ground(); U.uSign.value = TEX.signs(); progress(.8, 'Building the district'); await new Promise(q => setTimeout(q, 20));
  const sc = GFX.scene = new THREE.Scene(), W = GFX.world = new THREE.Group(); sc.add(W); GFX.cam = new THREE.PerspectiveCamera(80, 1, .05, 260);
  const mesh = (g, m, o = 0) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = o; W.add(q); return q; };
  mesh(new THREE.IcosahedronGeometry(1, 3), GFX.mat.sky, 5); mesh(cityGeo(), GFX.mat.city); mesh(signGeo(), GFX.mat.sign, 1); mesh(glowGeo(), GFX.mat.glow, 1); mesh(carGeo(), GFX.mat.solid, 1); GFX.shafts = mesh(shaftGeo(), GFX.mat.shaft, 8); GFX.holo = mesh(holoGeo(), GFX.mat.holo, 8);
  { const p = [], u = []; const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; for (const [s, h] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push(a[0] + (b[0] - a[0]) * s, h, a[1] + (b[1] - a[1]) * s); u.push((i + s) * 4, h); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(u, 2)); GFX.zone = mesh(g, GFX.mat.zone, 8); GFX.zone.visible = false; }
  GFX.sp = new Sprites(W, 2600); GFX.rain = makeRain(sc, 2600); GFX.post = new Post(r);
  GFX.vscene = new THREE.Scene(); GFX.vcam = new THREE.PerspectiveCamera(54, 1, .01, 10);
  // one reflection cube for everything that is not the road
  const ct = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cc = new THREE.CubeCamera(.1, 260, ct); cc.position.set(-2, 3.2, 8.4); U.uCam.value.copy(cc.position); GFX.rain.visible = false; sc.add(cc); cc.update(r, sc); sc.remove(cc); GFX.rain.visible = true; U.uEnv.value = ct.texture; U.uEnvOn.value = 1;
  GFX.q = { scale: 1, refl: 1, rain: 1 }; GFX.resize();
};
GFX.resize = () => { const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, 1.5) * GFX.q.scale; GFX.r.setPixelRatio(1); GFX.r.setSize(Math.max(2, w * d | 0), Math.max(2, h * d | 0), false); const W = GFX.r.domElement.width, H = GFX.r.domElement.height; GFX.post.size(W, H, d <= 1.1 ? 4 : 2); U.uRes.value.set(W, H); GFX.refl?.dispose(); GFX.refl = new THREE.WebGLRenderTarget(W / 2 | 0, H / 2 | 0, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); U.uRefl.value = GFX.refl.texture; GFX.cam.aspect = GFX.vcam.aspect = w / h; };
// dynamic lights for this frame
let nl = 0; GFX.lightsBegin = () => { nl = 0; for (let i = 0; i < NDL; i++) { U.uDC.value[i].set(0, 0, 0); U.uDL.value[i].set(0, -99, 0, 1); } }; GFX.light = (x, y, z, r, c, k) => { if (nl >= NDL) return; U.uDL.value[nl].set(x, y, z, r); U.uDC.value[nl++].set(c[0] * k, c[1] * k, c[2] * k); };
GFX.frame = () => {
  const r = GFX.r, c = GFX.cam; c.updateProjectionMatrix(); c.updateMatrixWorld(); U.uCam.value.copy(c.position); GFX.holo.rotation.y = U.uTime.value * .4;
  if (GFX.q.refl && c.position.y < 14) { // draw the city upside down, then let the wet road show it
    U.uFlip.value = -1; U.uReflOn.value = 0; U.uRefl.value = null; GFX.world.scale.y = -1; GFX.world.updateMatrixWorld(true); GFX.rain.visible = false; r.setRenderTarget(GFX.refl); r.clear(); r.render(GFX.scene, c); GFX.world.scale.y = 1; GFX.world.updateMatrixWorld(true); U.uFlip.value = 1; U.uRefl.value = GFX.refl.texture; U.uReflOn.value = 1;
  } else U.uReflOn.value = 0;
  GFX.rain.visible = GFX.q.rain > 0; r.setRenderTarget(GFX.post.a); r.clear(); r.render(GFX.scene, c); if (GFX.vscene.visible) { r.clearDepth(); GFX.vcam.updateProjectionMatrix(); r.render(GFX.vscene, GFX.vcam); } GFX.post.finish();
};
}
