'use strict';
// People and droids: one skeleton of 22 joints (plus 4 that only twist), recorded motion, hands and feet placed by inverse kinematics.
// Models and motion come from assets/fig, made by dev/tools/figures. Everything faces -z with the feet at y 0.
{
const U = GFX.U, C0 = GFX.COMMON, TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, wrap = a => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
// ---------- small vector and quaternion kit on plain arrays: the first argument receives the result
const V = (x = 0, y = 0, z = 0) => [x, y, z], Q1 = () => [0, 0, 0, 1];
const set = (o, a) => { for (let i = 0; i < a.length; i++) o[i] = a[i]; return o; }, add = (o, a, b, k = 1) => { o[0] = a[0] + b[0] * k; o[1] = a[1] + b[1] * k; o[2] = a[2] + b[2] * k; return o; }, sub = (o, a, b) => add(o, a, b, -1), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = a => Math.hypot(a[0], a[1], a[2]);
const nrm = o => { const l = len(o) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return o; }, cross = (o, a, b) => { const x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; return o; };
const qm = (o, a, b) => { const x = a[0], y = a[1], z = a[2], w = a[3], X = b[0], Y = b[1], Z = b[2], W = b[3]; o[0] = w * X + x * W + y * Z - z * Y; o[1] = w * Y - x * Z + y * W + z * X; o[2] = w * Z + x * Y - y * X + z * W; o[3] = w * W - x * X - y * Y - z * Z; return o; };
const qc = (o, a) => { o[0] = -a[0]; o[1] = -a[1]; o[2] = -a[2]; o[3] = a[3]; return o; }, qn = o => { const l = Math.hypot(o[0], o[1], o[2], o[3]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; o[3] /= l; return o; };
const qr = (o, q, v) => { const x = q[0], y = q[1], z = q[2], w = q[3], a = v[0], b = v[1], c = v[2], tx = 2 * (y * c - z * b), ty = 2 * (z * a - x * c), tz = 2 * (x * b - y * a); o[0] = a + w * tx + y * tz - z * ty; o[1] = b + w * ty + z * tx - x * tz; o[2] = c + w * tz + x * ty - y * tx; return o; };
const ql = (o, a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t, u = 1 - t; o[0] = a[0] * u + b[0] * s; o[1] = a[1] * u + b[1] * s; o[2] = a[2] * u + b[2] * s; o[3] = a[3] * u + b[3] * s; return qn(o); };
const qe = (o, x, y, z) => { const a = Math.cos(x / 2), b = Math.sin(x / 2), c = Math.cos(y / 2), d = Math.sin(y / 2), e = Math.cos(z / 2), f = Math.sin(z / 2); o[0] = b * c * e + a * d * f; o[1] = a * d * e - b * c * f; o[2] = a * c * f - b * d * e; o[3] = a * c * e + b * d * f; return o; }; // turns in the order y, x, z
const qb = (o, X, Y, Z) => { const t = X[0] + Y[1] + Z[2]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; o[3] = s / 4; o[0] = (Y[2] - Z[1]) / s; o[1] = (Z[0] - X[2]) / s; o[2] = (X[1] - Y[0]) / s; } else if (X[0] > Y[1] && X[0] > Z[2]) { const s = Math.sqrt(1 + X[0] - Y[1] - Z[2]) * 2; o[3] = (Y[2] - Z[1]) / s; o[0] = s / 4; o[1] = (Y[0] + X[1]) / s; o[2] = (Z[0] + X[2]) / s; } else if (Y[1] > Z[2]) { const s = Math.sqrt(1 + Y[1] - X[0] - Z[2]) * 2; o[3] = (Z[0] - X[2]) / s; o[0] = (Y[0] + X[1]) / s; o[1] = s / 4; o[2] = (Z[1] + Y[2]) / s; } else { const s = Math.sqrt(1 + Z[2] - X[0] - Y[1]) * 2; o[3] = (X[1] - Y[0]) / s; o[0] = (Z[0] + X[2]) / s; o[1] = (Z[1] + Y[2]) / s; o[2] = s / 4; } return qn(o); };
// frame from a main direction and a second one: used for limbs (bone, hinge), hands (fingers, palm) and the trunk
const FX = V(), FY = V(), FZ = V(), frame = (o, d, h) => { set(FX, d); nrm(FX); add(FY, h, FX, -dot(h, FX)); nrm(FY); cross(FZ, FX, FY); return qb(o, FX, FY, FZ); };

// ---------- files
let D = null, NB = 0, B = null, REST = null; const LAY = ['ops', 'opsgear', 'street', 'army', 'armygear', 'heads', 'droid', 'gear', 'cloth'];
GFX.loadFigures = async () => {
  const big = !matchMedia('(pointer: coarse)').matches, v = typeof window.V === 'undefined' ? '' : '?v=' + window.V, img = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'assets/fig/' + (big ? 'l-' : 's-') + n + '.webp' + v; });
  const [buf, pics] = await Promise.all([fetch('assets/fig/fig.bin' + v).then(r => r.arrayBuffer()), Promise.all(LAY.map(n => Promise.all([img(n), img(n + '-n')])))]);
  const n = new Uint32Array(buf, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), at = (T, i) => new T(buf, 4 + n + h.off[i][0], h.off[i][1]); D = h; D.pos = at(Int16Array, 0); D.anim = at(Int16Array, 1); D.uv = at(Uint16Array, 2); D.idx = at(Uint16Array, 3); D.nor = at(Int8Array, 4); D.lay = at(Uint8Array, 5); D.bi = at(Uint8Array, 6); D.bw = at(Uint8Array, 7);
  NB = h.bones.length; B = {}; h.bones.forEach((b, i) => { B[b] = i; }); REST = rest();
  const M = big ? 1024 : 512, L = LAY.length, X = new Uint8Array(M * M * 4 * L), Y = new Uint8Array(M * M * 4 * L), c = document.createElement('canvas'); c.width = c.height = M; const g = c.getContext('2d', { willReadFrequently: true });
  for (let l = 0; l < L; l++) { const o = l * M * M * 4, [a, b] = pics[l], w = b.width, get = (i, y, s) => { g.drawImage(i, 0, y, s, s, 0, 0, M, M); return g.getImageData(0, 0, M, M).data; }; X.set(get(a, 0, a.width), o); [[Y, 0], [Y, 1], [Y, 2], [Y, 3], [X, 3]].forEach(([T, ch], i) => { const d = get(b, i * w, w); for (let p = 0; p < d.length; p += 4) T[o + p + ch] = d[p]; }); if (l & 1) await new Promise(q => setTimeout(q, 0)); }
  [FU.uFA.value, FU.uFB.value] = [X, Y].map(d => { const t = new THREE.DataArrayTexture(d, M, M, L); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = big ? 8 : 4; t.needsUpdate = true; return t; });
};
// what never changes: bone lengths and directions in the rest pose
const rest = () => {
  const P = D.bind, d = (a, b) => nrm(sub(V(), P[B[b]], P[B[a]])), l = (a, b) => len(sub(V(), P[B[b]], P[B[a]])), R = { limb: {}, hand: {} };
  for (const s of 'LR') for (const [a, b, c] of [['upper', 'fore', 'hand'], ['thigh', 'calf', 'foot']]) { const u = d(a + s, b + s), v = d(b + s, c + s), h = nrm(cross(V(), u, v)); if (a === 'thigh') { h[0] = -1; h[1] = h[2] = 0; } R.limb[a + s] = { a: B[a + s], b: B[b + s], l1: l(a + s, b + s), l2: l(b + s, c + s), u, v, q1: qc(Q1(), frame(Q1(), u, h)), q2: qc(Q1(), frame(Q1(), v, h)) }; }
  for (const s of 'LR') { const h = D.hand[s], q = frame(Q1(), h.fwd, h.palm), c = V(); for (let i = 0; i < 3; i++) c[i] = h.mid[i] + h.palm[i] * .030 - h.fwd[i] * .012 - h.wrist[i]; R.hand[s] = { q: qc(Q1(), q), c }; }
  return R;
};
// ---------- shader: photographed cloth, skin and metal in the same light as everything else
const FU = { uFA: { value: null }, uFB: { value: null } };
const figU = () => ({ uB: { value: new Float32Array(26 * 12) }, uDrag: { value: new THREE.Vector3() }, uA: { value: Array.from({ length: 6 }, () => new THREE.Vector3(.2, .2, .2)) }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uDye: { value: [0, 1, 2].map(() => new THREE.Vector3(1, 1, 1)) }, uHurt: { value: 0 }, uGhost: { value: 0 }, uFeet: { value: 0 }, uGone: { value: 0 }, uDead: { value: 0 }, uScene: { value: null }, uEdge: { value: new THREE.Vector4(0, 0, 0, 0) } });
const VS = `attribute vec4 aB,aW; attribute vec3 aT; uniform vec4 uB[78]; uniform vec3 uDrag; varying vec3 vW,vN,vT;
void main(){ ivec4 b=ivec4(aB+.5)*3; vec4 r0=uB[b.x]*aW.x+uB[b.y]*aW.y+uB[b.z]*aW.z+uB[b.w]*aW.w,r1=uB[b.x+1]*aW.x+uB[b.y+1]*aW.y+uB[b.z+1]*aW.z+uB[b.w+1]*aW.w,r2=uB[b.x+2]*aW.x+uB[b.y+2]*aW.y+uB[b.z+2]*aW.z+uB[b.w+2]*aW.w;
 vec4 p=vec4(position,1.),w=modelMatrix*vec4(dot(r0,p),dot(r1,p),dot(r2,p),1.); if(aT.z>7.5){ float k=aT.y*aT.y; w.xyz+=uDrag*k*(1.+.3*sin(aT.x*9.+uTime*7.))+vec3(sin(uTime*2.1+aT.x*7.),0.,cos(uTime*1.7+aT.x*5.))*k*(.018+length(uDrag)*.09)*sin(aT.y*5.-uTime*4.+aT.x*3.); } vW=vec3(w.x,w.y*uFlip,w.z); vN=(mat3(modelMatrix)*vec3(dot(r0.xyz,normal),dot(r1.xyz,normal),dot(r2.xyz,normal))); vN.y*=uFlip; vT=aT; gl_Position=projectionMatrix*viewMatrix*w; }`;
const FS = `varying vec3 vW,vN,vT; uniform vec3 uA[6],uTint,uDye[3]; uniform samplerCube uEnv; uniform sampler2D uSheet,uScene; uniform sampler2DArray uFA,uFB; uniform float uEnvOn,uHurt,uGhost,uFeet,uGone,uDead; uniform vec4 uEdge; uniform vec2 uRes;
vec3 cube(vec3 n){ vec3 q=n*n; return (n.x>0.?uA[0]:uA[1])*q.x+(n.y>0.?uA[2]:uA[3])*q.y+(n.z>0.?uA[4]:uA[5])*q.z; }
void main(){ vec3 t=vec3(vT.xy,floor(vT.z+.5)); vec4 A=texture(uFA,t),M=texture(uFB,t); vec3 v=normalize(uCam-vW),g=dot(vN,vN)>1e-5?normalize(vN):v,n=g; float dist=length(uCam-vW),near=1.-smoothstep(2.5,9.,dist),bead=0.;
 vec3 dpx=dFdx(vW),dpy=dFdy(vW); vec2 dux=dFdx(vT.xy),duy=dFdy(vT.xy); vec3 p2=cross(dpy,g),p1=cross(g,dpx),T=p2*dux.x+p1*duy.x,Bt=p2*dux.y+p1*duy.y; float im=1./sqrt(max(max(dot(T,T),dot(Bt,Bt)),1e-20)); T*=im; Bt*=im;
 vec2 nm=(M.xy-.5)*2.; n=normalize(g*sqrt(max(.05,1.-dot(nm,nm)))+T*nm.x-Bt*nm.y); if(dot(n,v)<0.) n=normalize(n-v*dot(n,v)*1.02);
 vec3 al=A.rgb*A.rgb; float ro=M.z,met=M.w; if(t.z>7.5){ if(A.a<.5) discard; A.a=0.; } float skin=t.z>5.5?0.:smoothstep(.06,.16,A.r-A.b)*(1.-met); { vec3 k=t.z>5.5?mix(vec3(1.),uDye[2],smoothstep(.09,.20,al.g)*step(t.z,7.5)):mix(t.z>4.5?vec3(1.):t.z==1.||t.z==4.?uDye[1]:uDye[0],vec3(1.),skin); al=al*k/(1.+al*(k-1.)); }
 if(uGone>0.&&fract(sin(dot(floor(vW.xy*90.)+floor(vW.zz*90.),vec2(12.9898,78.233)))*43758.5453)<uGone*1.05) discard;
 // rain: cloth soaks from above, hard parts carry beads. Mud climbs up from the ground
 float wet=smoothstep(-.35,.75,g.y)*(1.-skin*.6),hard=smoothstep(.70,.48,ro); al=mix(al,vec3(dot(al,vec3(.3,.59,.11))),skin*.30); al*=mix(1.,.68,wet*(1.-hard)); ro=mix(ro,ro*.66,wet); float mud=smoothstep(.55,.02,vW.y-uFeet+(A.g-.2)*.25); al=mix(al,vec3(.040,.038,.035),mud*.6*(1.-met));
 if(near>0.&&hard+skin>.15) for(int i=0;i<2;i++){ float k=i==0?150.:310.; vec2 c=vT.xy*k*1.6+float(i)*7.3,id=floor(c),f=fract(c)-.5; float h=fract(sin(dot(id,vec2(12.9898,78.233)))*43758.5453); vec2 o=f-(vec2(fract(h*17.31),fract(h*91.7))-.5)*.45; float r=.12+.16*fract(h*7.7),l=length(o)/r; if(l<1.&&h>.80&&n.y>-.2){ float a=near*min(1.,hard+skin*.5); n=normalize(n+(T*o.x+Bt*o.y)/r*.9*a); bead=max(bead,a*smoothstep(1.,.75,l)); } }
 // a surface that turns within one pixel gets duller instead of glittering
 vec3 nx=dFdx(n),ny=dFdy(n); ro=clamp(sqrt(ro*ro+min(.30,1.2*(dot(nx,nx)+dot(ny,ny)))),.06,1.); ro=mix(ro,.12,bead*.8); al*=1.-bead*.2; vec3 R=reflect(-v,n),L=max(cube(n),vec3(.055,.055,.075)),Lr=max(cube(R),vec3(.05,.05,.07)); L*=1.05+.55*smoothstep(6.,20.,dist); L=mix(L,L*.6+max(cube(g),vec3(.05))*vec3(.46,.38,.33),skin*.6);
 float nv=max(0.,dot(n,v)); vec3 F0=mix(vec3(.042),al,met),F=F0+(max(vec3(1.-ro),F0)-F0)*pow(1.-max(nv,.10),5.)*mix(.45,1.,hard); vec3 env=uEnvOn>.5?textureLod(uEnv,R,ro*6.2).rgb:Lr; float bright=dot(Lr,vec3(.33)),hz=clamp(1.+1.4*dot(R,g),0.,1.); vec3 spec=(env*(.25+1.5*min(bright,1.4))*1.5+Lr*.35*ro)*F*hz*hz;
 vec3 dl=dyn(vW,n); vec3 c=al*(1.-met*.85)*(L*.92+dl)+spec+F0*dl*.6; vec3 kd=vec3(dot(uA[0]-uA[1],vec3(.33)),dot(uA[2]-uA[3],vec3(.33)),dot(uA[4]-uA[5],vec3(.33))); kd=normalize(kd+vec3(0.,.12,0.)); vec3 h=normalize(kd+v); c+=cube(kd)*F*pow(max(0.,dot(n,h)),mix(180.,10.,ro))*mix(4.,.5,ro); c+=al*cube(kd)*max(0.,dot(n,kd))*.55;
 float far=smoothstep(7.,32.,dist),rim=pow(1.-max(0.,dot(g,v)),3.); { float pk=max(c.r,max(c.g,c.b)); if(pk>.75) c*=(.75+(pk-.75)/(1.+(pk-.75)*2.2))/pk; }
 vec3 neon=uTint*uTint; neon/=max(.2,max(neon.r,max(neon.g,neon.b))); c=mix(c,neon*(1.5+1.2*far)*(.8+.3*nv)*(1.-.97*uDead),smoothstep(.35,.65,A.a)); c+=vec3(1.,.62,.32)*(.02+rim*.24)*uHurt; if(uEdge.a>0.) c+=uEdge.rgb*(pow(1.-nv,mix(3.,1.8,far))*(.02+.42*far)+.012*far)*uEdge.a;
 c=mix(c,fogIt(c,vW),.5);
 if(uGhost>0.){ // optical camouflage: shows what is behind it, bent by the shape of the body, and breaks up in patches
  vec3 e=mat3(viewMatrix)*n; vec2 at=gl_FragCoord.xy/uRes,o=e.xy*vec2(uRes.y/uRes.x,1.)*(.16/(1.+dist*.22))*(1.+.12*sin(vW.y*26.-uTime*5.)); vec3 b=vec3(texture2D(uScene,at+o*.92).r,texture2D(uScene,at+o).g,texture2D(uScene,at+o*1.08).b); b=b*(.93-.16*(1.-nv))+(spec*.10+vec3(.030,.034,.038)*pow(1.-nv,2.5));
  vec3 q=vW*vec3(5.,4.,5.); float x=0.; for(int k=0;k<3;k++){ vec3 a=floor(q),f=fract(q); f=f*f*(3.-2.*f); float w=0.; for(int j=0;j<8;j++){ vec3 d=vec3(j&1,(j>>1)&1,j>>2); vec3 m=mix(1.-f,f,d); w+=m.x*m.y*m.z*fract(sin(dot(a+d,vec3(12.99,78.23,37.72)))*43758.5453); } x+=w*(k==0?.56:k==1?.27:.17); q=q*3.7+5.; }
  x=uGhost*1.08-smoothstep(.22,.78,x); float m=smoothstep(0.,.05,x); c=mix(c,b,m)+(b*.9+vec3(.012,.018,.022))*m*(1.-smoothstep(.04,.12,x))*step(uGhost,.985); }
 gl_FragColor=vec4(c.r<1e3&&c.g<1e3&&c.b<1e3?c:vec3(.02),1.); }`;
const figMat = () => new THREE.ShaderMaterial({ uniforms: Object.assign(figU(), FU, U), vertexShader: C0 + VS, fragmentShader: C0 + FS });

// ---------- looks: which pieces one figure wears
// what a figure can wear. d: dye for cloth, for what is strapped on and for hard shells (times the photographed colour)
const BLACK = [.26, .27, .29], BONE = [.95, .92, .86], ASH = [.52, .53, .55];
const OUTFIT = [['Black techwear', { k: 'ops', x: ['opsgear'], d: [[1.4, 1.45, 1.6], [1.7, 1.7, 1.8], BLACK] }], ['Leather jacket', { k: 'street', x: [], d: [[1.4, 1.35, 1.4], [1, 1, 1], ASH] }], ['Field grey', { k: 'army', x: ['armygear'], d: [[2.4, 2.5, 2.8], [2.4, 2.4, 2.6], BONE] }], ['White techwear', { k: 'ops', x: ['opsgear'], d: [[7.4, 7.1, 6.5], [2.0, 2.0, 2.1], BONE] }], ['Worn brown', { k: 'street', x: [], d: [[2.2, 1.7, 1.55], [1, 1, 1], BLACK] }], ['Field white', { k: 'army', x: ['armygear'], d: [[6.2, 6.0, 5.6], [2.0, 2.0, 2.1], ASH] }]];
const HEADS = [['Visor helmet', ['hood', 'visor']], ['Lens mask', ['hood', 'lens']], ['Breather', ['faceA', 'breather']], ['Bare head', ['faceB']], ['Breather, red hair', ['faceB', 'breather']], ['Cap', ['faceC']]], ARMOUR = [['Shoulder plates', ['paulL', 'paulR']], ['None', []], ['Full plates', ['paulL', 'paulR', 'chest', 'shinL', 'shinR']], ['One shoulder', ['paulR', 'shinL', 'shinR']]], ARMS = [['Metal arm', ['armL'], 'L'], ['Sleeves', [], ''], ['Wrist screen', ['guard'], ''], ['Two metal arms', ['armL', 'armR'], 'LR']], BACK = [['Power pack', ['pack']], ['Torn cape', ['cape']], ['None', []]];
const SHELL = [['Bone white', [.95, .92, .86]], ['Black', [.13, .135, .15]], ['Ash', [.36, .37, .39]], ['Sand', [.62, .52, .38]]].map(([n, c]) => [n, { k: '', x: ['droid'], d: [[1, 1, 1], [1, 1, 1], c] }]), SKULL = [['Visor', ['dHeadA']], ['Slit mask', ['dHeadB']], ['Visor and lenses', ['dHeadA', 'lens']]], EXTRA = [['None', []], ['Shoulder plates', ['paulL', 'paulR']], ['One shoulder', ['paulR']]], LIMB = [['Metal arms', ['armL', 'armR'], 'LR']], REAR = [['Power pack', ['pack']], ['None', []], ['Torn cape', ['cape']]];
const KIT = [[OUTFIT, HEADS, ARMOUR, ARMS, BACK], [SHELL, SKULL, EXTRA, LIMB, REAR]];
const pick = (l, n) => l[n % l.length], wears = look => { const [o, h, p, a, b] = KIT[look & 1].map((l, i) => pick(l, look >> (1 + i * 3) & 7)), k = o[1].k; return { o: o[1], list: [...(k ? [k, ...['L', 'R'].filter(s => !a[2].includes(s)).map(s => k + '_' + s)] : []), ...o[1].x, ...h[1], ...p[1], ...a[1], ...b[1]] }; };
const made = new Map();
const model = look => {
  const { list } = wears(look), key = list.join(); let G = made.get(key); if (G) return G; let n = 0; const c = [0, 0, 0]; for (const k of list) { const p = D.pieces[k]; n += p.v[1]; p.i.forEach((q, i) => { c[i] += q[1]; }); }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), T = new Float32Array(n * 3), bi = new Uint8Array(n * 4), bw = new Uint8Array(n * 4), I = c.map(q => new Uint16Array(q)), at = [0, 0, 0]; let v = 0;
  for (const k of list) { const { v: [o, m], i } = D.pieces[k]; for (let q = 0; q < m * 3; q++) { P[v * 3 + q] = D.pos[o * 3 + q] / 16000; N[v * 3 + q] = D.nor[o * 3 + q] / 127; } for (let q = 0; q < m; q++) { T[(v + q) * 3] = D.uv[(o + q) * 2] / 65535; T[(v + q) * 3 + 1] = D.uv[(o + q) * 2 + 1] / 65535; T[(v + q) * 3 + 2] = D.lay[o + q]; } bi.set(D.bi.subarray(o * 4, (o + m) * 4), v * 4); bw.set(D.bw.subarray(o * 4, (o + m) * 4), v * 4); i.forEach(([a, l], j) => { for (let q = 0; q < l; q++) I[j][at[j]++] = D.idx[a + q] + v; }); v += m; }
  const A = [['position', P, 3], ['normal', N, 3], ['aT', T, 3], ['aB', bi, 4], ['aW', bw, 4, true]].map(([k, d, s, z]) => [k, new THREE.BufferAttribute(d, s, !!z)]); G = I.map(ix => { const g = new THREE.BufferGeometry(); for (const [k, a] of A) g.setAttribute(k, a); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g; }); made.set(key, G); return G;
};
// ---------- motion
const SQ = Array.from({ length: 22 }, Q1), SP = V(), FQ = Array.from({ length: 22 }, Q1), FP = Array.from({ length: 22 }, () => V()), qa = Q1(), qd = Q1(), qf = Q1(), va = V(), vb = V(), vd = V(), ve = V(), vf = V();
let SW = 0; const begin = () => { SW = 0; SP[0] = SP[1] = SP[2] = 0; for (const q of SQ) q[0] = q[1] = q[2] = q[3] = 0; };
// adds one clip at phase u (0..1) with weight w
const mix = (name, u, w) => {
  if (w < .004) return; const c = D.clips[name], A = D.anim, S = 22 * 4 + 3 + 2, x = c.loop ? (u - Math.floor(u)) * c.n : clamp(u, 0, 1) * (c.n - 1), a = Math.min(c.n - 1, x | 0), b = c.loop ? (a + 1) % c.n : Math.min(c.n - 1, a + 1), f = x - a, i = c.o + a * S, j = c.o + b * S;
  for (let k = 0; k < 22; k++) { const p = i + k * 4, r = j + k * 4, q = SQ[k], d = A[p] * A[r] + A[p + 1] * A[r + 1] + A[p + 2] * A[r + 2] + A[p + 3] * A[r + 3] < 0 ? -f : f, e = 1 - f; const X = A[p] * e + A[r] * d, Y = A[p + 1] * e + A[r + 1] * d, Z = A[p + 2] * e + A[r + 2] * d, W = A[p + 3] * e + A[r + 3] * d, s = (q[0] * X + q[1] * Y + q[2] * Z + q[3] * W < 0 ? -w : w) / 32767; q[0] += X * s; q[1] += Y * s; q[2] += Z * s; q[3] += W * s; }
  for (let k = 0; k < 3; k++) SP[k] += (A[i + 88 + k] * (1 - f) + A[j + 88 + k] * f) / 16000 * w; SW += w;
};
const contact = (name, u, foot) => { const c = D.clips[name], a = Math.floor((u - Math.floor(u)) * c.n) % c.n; return D.anim[c.o + a * 93 + 91 + foot]; };
const end = () => { for (const q of SQ) qn(q); const k = 1 / (SW || 1); SP[0] *= k; SP[1] *= k; SP[2] *= k; };
// joints of the recorded pose in its own frame, travelling towards -z
const forward = () => { const P = D.bind, R = D.par; for (let i = 0; i < 22; i++) { const a = R[i]; if (a < 0) { set(FQ[i], SQ[i]); add(FP[i], P[i], SP); } else { qm(FQ[i], FQ[a], SQ[i]); sub(va, P[i], P[a]); add(FP[i], FP[a], qr(vb, FQ[a], va)); } } };
// middle direction of the chest against the hips over a whole cycle: what is left is the swing
const chestMid = {}, mid = n => chestMid[n] ||= (() => { const c = D.clips[n], o = [0, 0, 0, 0]; for (let i = 0; i < c.n; i++) { begin(); mix(n, i / c.n, 1); end(); set(qa, SQ[1]); qm(qa, qa, SQ[2]); qm(qa, qa, SQ[3]); const s = qa[3] < 0 ? -1 : 1; for (let k = 0; k < 4; k++) o[k] += qa[k] * s; } return qc(Q1(), qn(o)); })();

// how each weapon sits: middle of the stock end, where the left hand holds
const BUTT = [[0, .010, .325], [0, -.012, .350], [0, -.020, .385], [0, .004, .305]], HOLD = [[0, .012, -.36], [0, -.004, -.40], [0, -.012, -.31], [0, -.110, -.30]];
const hq = (f, p) => frame(Q1(), f, p), GRIPR = [-.06, -.16, -1], PALMR = [-1, .02, .05], GRIPL = [.66, .16, -.72], PALML = [.24, .95, .20], GRIPV = [.10, -.10, -1], PALMV = [1, 0, 0];
const GR = hq(GRIPR, PALMR), GL = hq(GRIPL, PALML), GV = hq(GRIPV, PALMV);

GFX.robots = new Set();
class Robot {
  constructor(scene, col, look = 0) {
    this.look = look; this.droid = look & 1; this.lamp = this.droid || (look >> 4 & 7) % HEADS.length < 3 ? 1 : 0; this.g = new THREE.Group(); const m = this.m = figMat(), gm = this.gm = GFX.robotMat(); m.uniforms.uTint.value.set(...GFX.COLORS[col % 8]); for (const k of ['uTint', 'uHurt', 'uGhost', 'uFeet', 'uGone', 'uDead', 'uScene', 'uEdge', 'uA']) gm.uniforms[k] = m.uniforms[k]; gm.uniforms.uMach.value = 1; gm.uniforms.uWet.value = .4; wears(look).o.d.forEach((d, i) => m.uniforms.uDye.value[i].set(...d));
    this.geo = model(look); this.b = new THREE.Mesh(this.geo[0], m); this.gun = new THREE.Mesh(GFX.worldGuns()[0], gm); this.b.frustumCulled = this.gun.frustumCulled = false; this.gun.matrixAutoUpdate = false; this.g.add(this.b, this.gun); scene.add(this.g); GFX.robots.add(this);
    this.Q = Array.from({ length: NB }, Q1); this.P = Array.from({ length: NB }, () => V()); this.G = { q: Q1(), p: V() };
    Object.assign(this, { far: 0, ph: 0, u: 0, t: Math.random() * 9, w: 0, fire: 0, shot: 9, hurt: 0, dmg: 0, cl: 0, mv: 0, air: 0, land: 0, back: 0, hip: 0, dir: 0, of: 0, os: 0, px: 0, pz: 0, pw: 0, tx: 0, tz: 0, tw: 0, low: 0, hy: null, drop: 0, thud: 0 });
    this.ft = [0, 1].map(() => ({ on: 0, x: 0, y: 0, z: 0, a: 0, ox: 0, oz: 0, oa: 0, s: 0, sx: 0, sz: 0, sa: 0, ex: 0, ez: 0, ea: 0 }));
  }
  dispose() { GFX.hidden.delete(this); GFX.robots.delete(this); this.g.parent?.remove(this.g); this.m.dispose(); this.gm.dispose(); }
  detail(l) { this.b.geometry = this.geo[l]; }
  // where a joint is in the world
  joint(n, o = V()) { const p = this.P[B[n]], y = this.g.rotation.y, c = Math.cos(y), s = Math.sin(y), g = this.g.position; o[0] = g.x + p[0] * c + p[2] * s; o[1] = g.y + p[1]; o[2] = g.z - p[0] * s + p[2] * c; return o; }
  // how clearly this one stands out: colour of the light on its edges, or null for none
  edge(c) { const e = this.m.uniforms.uEdge.value; c ? e.set(c[0], c[1], c[2], 1) : e.set(0, 0, 0, 0); }
  // optical camouflage: g 1 hidden, 0 seen
  veil(g) { this.m.uniforms.uGhost.value = this.cl = g; for (const m of [this.b, this.gun]) m.layers.set(g > 0 ? 1 : 0); g > 0 ? GFX.hidden.add(this) : GFX.hidden.delete(this); }
  cloak(on, dt) { this.veil(on ? Math.min(1, this.cl + dt * 6) : Math.max(0, this.cl - dt * 2.2)); }
  // a hit: dx,dz is the way the shot flew, d the damage
  hit(dx, dz, d, head) { const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; const y = this.g.rotation.y, f = -Math.sin(y) * dx - Math.cos(y) * dz, s = Math.cos(y) * dx - Math.sin(y) * dz, p = Math.min(1, .25 + d / 45); this.px -= f * p * 5; this.pz -= s * p * 4; this.pw += (Math.random() - .5 + s) * p * 7 * (head ? 1.4 : 1); this.hurt = 1; this.dmg = Math.min(1, this.dmg + d / 110); }

  pose(x, y, z, yaw, pitch, vx, vz, ground, w, dt, reload) {
    const { Q, P, G } = this, R = D.bind, q = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)), cy = Math.cos(yaw), sy = Math.sin(yaw), sp = Math.hypot(vx, vz), f = -sy * vx - cy * vz, s = cy * vx - sy * vz, d2 = U.uCam.value.distanceToSquared(this.g.position); this.t += dt; this.far = d2 < (GAME.touch ? 36 : 120) ? GAME.touch ? 1 : 0 : d2 < 560 ? 1 : 2; this.detail(this.far); this.g.position.set(x, y, z); this.g.rotation.set(0, yaw, 0, 'YXZ');
    { const D = this.m.uniforms.uDrag.value, k = 1 - Math.exp(-dt * 5); D.x += (-vx * .060 - D.x) * k; D.z += (-vz * .060 - D.z) * k; D.y += (sp * .022 - D.y) * k; } const was = this.air; this.air = q(this.air, ground ? 0 : 1, 12); if (ground && was > .6) this.land = 1; this.land = q(this.land, 0, 5); this.hurt = Math.max(0, this.hurt - dt * 7); this.dmg = Math.max(0, this.dmg - dt * .03); if (this.fire >= 1) this.shot = 0; this.shot += dt; this.fire = Math.max(0, this.fire - dt * 8); this.mv = q(this.mv, sp > .35 ? 1 : 0, 10); const mv = this.mv;
    // weight: the trunk leans into a start, pitches over on a stop and swings back from a hit
    const af = dt > 0 ? clamp((f - this.of) / dt, -40, 40) : 0, as = dt > 0 ? clamp((s - this.os) / dt, -40, 40) : 0; this.of = f; this.os = s; this.px += (-af * .05 - this.tx * 110 - this.px * 13) * dt; this.pz += (-as * .045 - this.tz * 110 - this.pz * 13) * dt; this.pw += (-this.tw * 100 - this.pw * 12) * dt; this.tx = clamp(this.tx + this.px * dt, -.45, .45); this.tz = clamp(this.tz + this.pz * dt, -.35, .35); this.tw = clamp(this.tw + this.pw * dt, -.5, .5);
    // hips turn towards the way it goes, as far as a waist allows; the legs swing along the rest
    const way = Math.atan2(-s, f); if (sp > .35) { this.back = Math.abs(way) > (this.back ? 1.5 : 1.95) ? 1 : 0; } if (this.hy === null) this.hy = yaw;
    const go = this.back ? wrap(way - Math.PI) : way; if (sp > .35) { this.hip += wrap(clamp(go * .85, -1.15, .85) - this.hip) * (1 - Math.exp(-dt * 10)); this.dir += wrap(go - this.dir) * (1 - Math.exp(-dt * 14)); this.hy = yaw + this.hip * .3; } else { const e = wrap(yaw - this.hy); if (Math.abs(e) > .62) this.turn = 1; if (this.turn) { this.hy += e * (1 - Math.exp(-dt * 7)); if (Math.abs(e) < .06) this.turn = 0; } this.hip = q(this.hip, clamp(wrap(this.hy - yaw) * .7 - .30, -.9, .7), 7); this.dir = this.hip; }
    // recorded steps, all counted from the moment the left foot lands
    const a = clamp((sp - 1.5) / 1.57, 0, 1), b = clamp((sp - 3.07) / 2.77, 0, 1), C = D.clips, W = [1 - a, a * (1 - b), b], bk = this.back, stride = (W[0] * (bk ? C.back.s : C.walk.s) + W[1] * C.jog.s + W[2] * C.run.s) * (1 + .12 * sm(6, 9, sp)); this.u += dt * sp / stride; let u = this.u; this.ph = u * TAU; if (this.droid) { const k = u * 6, i = Math.floor(k); u = (i + sm(.22, .82, k - i)) / 6; } // machines move from pose to pose begin(); if (bk) { mix('back', u, W[0]); mix('jog', .5 - u, W[1]); mix('run', .5 - u, W[2]); } else { mix('walk', u, W[0]); mix('jog', u, W[1]); mix('run', u, W[2]); } end(); forward();
    const main = W[2] > .5 ? 'run' : W[1] > .5 ? 'jog' : bk ? 'back' : 'walk', mu = bk && main !== 'back' ? .5 - u : u;
    // ---- hips
    const crouch = .060 + .10 * this.land + this.drop, bob = this.droid ? 0 : Math.sin(this.t * 1.7) * .004; qe(qa, 0, this.hip, 0); qm(qd, qa, FQ[0]); qe(qf, -.10, this.hip, 0); ql(Q[0], qf, qd, mv); set(va, SP); va[1] = 0; qr(vb, qa, va); P[0][0] = vb[0] * mv + .012 * (1 - mv); P[0][1] = R[0][1] + SP[1] * mv - crouch * (1 - mv * .55) + bob * (1 - mv) - .10 * this.air; P[0][2] = vb[2] * mv;
    // ---- feet: where the recording wants them, then held where they stand
    const res = wrap(this.dir - this.hip), cw = Math.cos(this.dir), sw = Math.sin(this.dir), ch = Math.cos(this.hip), sh = Math.sin(this.hip), gx = (X, Z) => x + X * cy + Z * sy, gz = (X, Z) => z - X * sy + Z * cy, lx = (X, Z) => (X - x) * cy - (Z - z) * sy, lz = (X, Z) => (X - x) * sy + (Z - z) * cy; let need = 0;
    for (let i = 0; i < 2; i++) {
      const F = this.ft[i], e = i ? 1 : -1, an = FP[i ? 20 : 16], bx = e * .100, ax = an[0] - FP[0][0] - bx, az = an[2] - FP[0][2]; // base stance follows the hips, the stride follows the way
      let X = P[0][0] + bx * ch + ax * cw + az * sw, Z = P[0][2] - bx * sh - ax * sw + az * cw, Y = an[1], A = this.hip + res * .5; const sl = wrap(this.hy - yaw), cs = Math.cos(sl), ss = Math.sin(sl), ix = i ? .150 : -.130, iz = i ? .170 : -.170, IX = ix * cs + iz * ss, IZ = -ix * ss + iz * cs, IA = sl + (i ? -.62 : .10);
      if (this.air > .3) { F.on = 0; F.ox = F.oz = F.oa = 0; const k = this.air; X = X * (1 - k) + (e * .11) * k; Z = Z * (1 - k) + (i ? .16 : -.10) * k; Y = Y * (1 - k) + (i ? .26 : .20) * k; F.mv = 1; }
      else if (mv > .5) { const c = contact(main, mu, i), wx = gx(X, Z), wz = gz(X, Z); if (!F.mv) { F.ox = F.x - wx; F.oz = F.z - wz; F.oa = wrap(F.a - yaw - A); F.on = 0; F.mv = 1; } if (c && !F.on) { F.on = 1; F.x = wx + F.ox; F.z = wz + F.oz; F.a = yaw + A + F.oa; } if (!c) F.on = 0; if (F.on) { F.ox = F.x - wx; F.oz = F.z - wz; F.oa = wrap(F.a - yaw - A); const l = Math.hypot(F.ox, F.oz); if (l > .20) { F.ox *= .20 / l; F.oz *= .20 / l; F.x = wx + F.ox; F.z = wz + F.oz; } F.oa = clamp(F.oa, -.5, .5); } else { const k = Math.exp(-dt * 12); F.ox *= k; F.oz *= k; F.oa *= k; } X = lx(wx + F.ox, wz + F.oz); Z = lz(wx + F.ox, wz + F.oz); A += F.oa; }
      else { // standing: a foot stays put until the body has turned or moved away from it, then it steps
        const tx = gx(IX, IZ), tz = gz(IX, IZ), ta = yaw + IA; if (F.mv) { F.mv = 0; F.s = 0; F.x = gx(X, Z) + F.ox; F.z = gz(X, Z) + F.oz; F.a = yaw + A + F.oa; F.y = Math.max(0, Y - .102); if (F.y > .02 || Math.hypot(F.x - tx, F.z - tz) > .5) { F.s = .001; F.sx = F.x; F.sz = F.z; F.sa = F.a; F.sy = F.y; } } const o = this.ft[1 - i];
        if (!F.s && !(o.s > 0 && o.s < .75) && (Math.hypot(F.x - tx, F.z - tz) > .11 || Math.abs(wrap(F.a - ta)) > .5)) { F.s = .001; F.sx = F.x; F.sz = F.z; F.sa = F.a; F.sy = 0; } if (F.s) { F.s = Math.min(1, F.s + dt / .27); const k = sm(0, 1, F.s); F.x = F.sx + (tx - F.sx) * k; F.z = F.sz + (tz - F.sz) * k; F.a = F.sa + wrap(ta - F.sa) * k; F.y = (F.sy || 0) * (1 - k) + Math.sin(F.s * Math.PI) * .055; if (F.s >= 1) { F.s = 0; F.y = 0; } } X = lx(F.x, F.z); Z = lz(F.x, F.z); A = wrap(F.a - yaw); Y = R[16][1] + F.y; }
      F.X = X; F.Y = Y; F.Z = Z; F.A = A; const L = REST.limb[i ? 'thighR' : 'thighL'], j = i ? 18 : 14; sub(va, R[j], R[0]); add(P[j], P[0], qr(vb, Q[0], va)); need = Math.max(need, Math.hypot(X - P[j][0], Y - P[j][1], Z - P[j][2]) - (L.l1 + L.l2) * .995);
    }
    if (need > 0) P[0][1] -= Math.min(.16, need * 1.05); // a leg that is too short pulls the hips down
    for (let i = 0; i < 2; i++) { const F = this.ft[i], j = i ? 18 : 14, k = this.dir * .4 + this.hip * .6, m = Math.min(1, mv * (1 - this.air)); sub(va, R[j], R[0]); add(P[j], P[0], qr(vb, Q[0], va)); set(vd, [F.X, F.Y, F.Z]); // knees point the way the recording bends them
      const kn = FP[j + 1], hp = FP[j], an = FP[j + 2]; ve[0] = kn[0] - (hp[0] + an[0]) / 2; ve[1] = 0; ve[2] = kn[2] - (hp[2] + an[2]) / 2 - .06; const c = Math.cos(k), n = Math.sin(k); vf[0] = (ve[0] * c + ve[2] * n) * m - Math.sin(F.A) * .2 * (1 - m); vf[1] = 0; vf[2] = (-ve[0] * n + ve[2] * c) * m - Math.cos(F.A) * .2 * (1 - m); limb(this, i ? 'thighR' : 'thighL', vd, vf);
      qe(qa, 0, F.A, 0); set(qd, Q1()); if (mv > .02) ql(qd, qd, FQ[j + 2], mv); if (!mv && F.y > 0) qe(qd, -F.y * 5, 0, 0); if (this.air > .02) { qe(qf, -.55, 0, 0); ql(qd, qd, qf, this.air); } qm(Q[j + 2], qa, qd); set(P[j + 2], vd); qm(Q[j + 3], Q[j + 2], SQ[j + 3]); if (mv < .98) ql(Q[j + 3], Q[j + 2], Q[j + 3], mv); sub(va, R[j + 3], R[j + 2]); add(P[j + 3], P[j + 2], qr(vb, Q[j + 2], va)); }
    if (this.droid) pitch = this.servo(yaw, pitch, dt); this.trunk(pitch, sp, f, main, mu, w, dt, reload); this.show(w, x, y, z);
  }
  // a machine turns its trunk with motors: it waits, turns at full speed and stops dead. The head looks around in jerks
  servo(yaw, pitch, dt) {
    const S = this.sv ||= { y: yaw, p: pitch, my: 0, mp: 0, h: 0, ht: 0, n: 0, k: 0 }, go = (v, t, on, a, r) => { const e = wrap(t - v), m = on ? Math.abs(e) > .012 : Math.abs(e) > a; return [m ? v + clamp(e, -r * dt, r * dt) : v, m ? 1 : 0]; };
    [S.y, S.my] = go(S.y, yaw, S.my, .09, 7); [S.p, S.mp] = go(S.p, pitch, S.mp, .05, 5); const o = wrap(S.y - yaw); if (Math.abs(o) > .28) S.y = yaw + Math.sign(o) * .28; if (Math.abs(S.p - pitch) > .2) S.p = pitch + Math.sign(S.p - pitch) * .2; if (S.was && !S.my) S.k = 1; S.was = S.my; S.k = Math.max(0, S.k - dt * 9);
    S.n -= dt; if (S.n < 0) { S.n = .5 + Math.random() * 1.8; S.ht = this.shot > 1.5 && this.mv < .5 ? (Math.random() * 2 - 1) * .75 : 0; } if (this.shot < .3) S.ht = 0; S.h += clamp(S.ht - S.h, -9 * dt, 9 * dt); this.sy = wrap(S.y - yaw) + Math.sin(this.t * 70) * .010 * S.k; return S.p;
  }
  // spine, head, weapon and arms
  trunk(pitch, sp, f, main, mu, w, dt, reload) {
    const { Q, P, G } = this, R = D.bind, mv = this.mv, q = (a, b, k) => a + (b - a) * (1 - Math.exp(-dt * k)); this.low = q(this.low, sp > 5 && !this.back && this.shot > 1.1 && !reload && Math.abs(this.hip) < .6 ? 1 : reload ? .45 : 0, reload ? 7 : this.shot < .5 ? 22 : 6); const lo = this.low, kick = this.fire;
    // chest: bladed to the target, leaning over the weapon, with what is left of the recorded swing
    const hd = this.droid ? this.sv.h : 0, ty = this.droid ? this.sy : 0, blade = ty - .62 * (1 - lo * .75) + this.hip * .22 * lo, lean = .13 + .055 * mv + clamp(f, 0, 8) * .018 + sm(4.5, 7.5, f) * .13; qe(qa, -lean + pitch * .55 + this.tx + kick * .035 - this.land * .18, blade + this.tw * .6, this.tz * .7); if (mv > .02) { set(qd, SQ[1]); qm(qd, qd, SQ[2]); qm(qd, qd, SQ[3]); qm(qd, qd, mid(main)); ql(qd, Q1(), qd, (this.droid ? .30 : .75) * mv); qe(qf, 0, this.hip, 0); qm(qd, qf, qd); qc(qf, qf); qm(qd, qd, qf); qm(qa, qd, qa); }
    { const br = this.droid ? 0 : Math.sin(this.t * 1.7) * .008 * (1 - mv); qe(qf, br, 0, 0); qm(qa, qa, qf); }
    ql(Q[1], Q[0], qa, .28); ql(Q[2], Q[0], qa, .62); set(Q[3], qa); for (const i of [1, 2, 3]) { const p = i - 1; sub(va, R[i], R[p]); add(P[i], P[p], qr(vb, Q[p], va)); }
    // head: on the target, cheek down to the stock
    qe(qd, pitch * .92 - .05 + this.tx * .4, this.tw * .3 + lo * this.hip * .15 + ty + hd, (this.droid ? -.05 : -.16) * (1 - lo)); set(Q[5], qd); ql(Q[4], Q[3], qd, .5); for (const i of [4, 5]) { const p = i - 1; sub(va, R[i], R[p]); add(P[i], P[p], qr(vb, Q[p], va)); }
    // shoulders: the right one comes up behind the stock, the left one reaches forward
    qe(qd, 0, .10, .10); qm(Q[10], Q[3], qd); qe(qd, 0, -.26 * (1 - lo * .5), -.02); qm(Q[6], Q[3], qd); for (const [c, u] of [[6, 7], [10, 11]]) { sub(va, R[c], R[3]); add(P[c], P[3], qr(vb, Q[3], va)); sub(va, R[u], R[c]); add(P[u], P[c], qr(vb, Q[c], va)); }
    // weapon: in the shoulder and on the target, or held low across the body on the run
    const bt = BUTT[w]; qe(G.q, pitch + kick * .055 + this.tx * .35 + (reload ? .22 : 0), this.tw * .4 + ty, reload ? .30 : 0); set(va, [-.050, .030, -.085]); qr(vb, Q[3], va); add(vd, P[11], vb); set(va, bt); va[2] -= kick * .045; qr(vb, G.q, va); sub(G.p, vd, vb);
    if (lo > .01 && !reload) { const sw = Math.sin(this.u * TAU) * .05 * mv; qe(qd, -.62 + sw * .5, .95, .35); qm(qd, Q[3], qd); set(va, [.115, -.235 + sw * .3, -.265]); add(ve, P[3], qr(vb, Q[3], va)); ql(G.q, G.q, qd, lo); for (let i = 0; i < 3; i++) G.p[i] += (ve[i] - G.p[i]) * lo; }
    this.hand('R', GR, [0, -.070, .024], [.62, -.72, .30]); const h = HOLD[w], rl = reload ? .5 + .5 * Math.sin(this.t * 7.5) : 0; this.hand('L', w === 3 ? GV : GL, [h[0] - rl * .02, h[1] - .012 - rl * .13, h[2] + rl * .22], [-.50, -.85, .10], 1);
  }
  // puts a hand on a point of the weapon
  hand(s, grip, at, pole, slide) {
    const { Q, P, G } = this, H = REST.hand[s], i = B['hand' + s], L = REST.limb['upper' + s], u = P[L.a]; qm(Q[i], G.q, grip); qm(Q[i], Q[i], H.q); qr(vb, Q[i], H.c); const max = (L.l1 + L.l2) * .985; let z = at[2];
    for (let k = 0; k < 8; k++) { set(va, [at[0], at[1], z]); add(vd, G.p, qr(ve, G.q, va)); sub(vd, vd, vb); if (!slide || Math.hypot(vd[0] - u[0], vd[1] - u[1], vd[2] - u[2]) < max) break; z += .018; } // an arm that is too short takes hold further back
    qr(vf, Q[3], pole); limb(this, 'upper' + s, vd, vf); set(P[i], vd);
    this.twists(s);
  }
  // forearm and upper arm twist along their length instead of at the joint
  twists(s) { const { Q, P } = this, L = REST.limb['upper' + s], fo = L.b, up = L.a, tw = B['twFore' + s], tu = B['twUp' + s]; qc(qa, Q[fo]); qm(qa, qa, Q[B['hand' + s]]); twist(qa, L.v); qm(Q[tw], Q[fo], qa); set(P[tw], P[fo]); qc(qa, Q[B['clav' + s]]); qm(qa, qa, Q[up]); twist(qa, L.u); qc(qa, qa); qm(Q[tu], Q[up], qa); set(P[tu], P[up]); }
  show(w, x, y, z) {
    const { Q, P, G } = this, R = D.bind, u = this.m.uniforms, A = u.uB.value; for (let i = 0; i < NB; i++) { const [a, b, c, d] = Q[i], r = R[i], p = P[i], o = i * 12; const m0 = 1 - 2 * (b * b + c * c), m1 = 2 * (a * b - c * d), m2 = 2 * (a * c + b * d), m4 = 2 * (a * b + c * d), m5 = 1 - 2 * (a * a + c * c), m6 = 2 * (b * c - a * d), m8 = 2 * (a * c - b * d), m9 = 2 * (b * c + a * d), m10 = 1 - 2 * (a * a + b * b); A[o] = m0; A[o + 1] = m1; A[o + 2] = m2; A[o + 3] = p[0] - m0 * r[0] - m1 * r[1] - m2 * r[2]; A[o + 4] = m4; A[o + 5] = m5; A[o + 6] = m6; A[o + 7] = p[1] - m4 * r[0] - m5 * r[1] - m6 * r[2]; A[o + 8] = m8; A[o + 9] = m9; A[o + 10] = m10; A[o + 11] = p[2] - m8 * r[0] - m9 * r[1] - m10 * r[2]; }
    if (this.w !== w) { this.w = w; this.gun.geometry = GFX.worldGuns()[w]; } this.gun.matrix.compose(new THREE.Vector3(...G.p), new THREE.Quaternion(...G.q), ONE); this.gun.matrixWorldNeedsUpdate = true; u.uHurt.value = this.hurt; u.uFeet.value = y; GFX.probe(x, y + 1, z, u.uA.value);
  }
}
const ONE = new THREE.Vector3(1, 1, 1), l1 = V(), l2 = V(), l3 = V(), l4 = V(), I4 = Q1();
// keeps only the part of a turn that goes about axis a
const twist = (o, a) => { const d = o[0] * a[0] + o[1] * a[1] + o[2] * a[2]; o[0] = a[0] * d; o[1] = a[1] * d; o[2] = a[2] * d; return qn(o); };
// two bones from the joint P[a] to target t, bending towards pole
const limb = (r, name, t, pole) => {
  const L = REST.limb[name], { Q, P } = r, p = P[L.a]; sub(l1, t, p); const d = clamp(len(l1), Math.abs(L.l1 - L.l2) + .02, (L.l1 + L.l2) * .9995); nrm(l1); add(l2, pole, l1, -dot(pole, l1)); if (len(l2) < 1e-4) l2[2] = -1; nrm(l2); const c = (L.l1 * L.l1 + d * d - L.l2 * L.l2) / (2 * L.l1 * d), h = Math.sqrt(Math.max(0, 1 - c * c)); // elbow or knee
  for (let i = 0; i < 3; i++) l3[i] = l1[i] * c + l2[i] * h; add(P[L.b], p, l3, L.l1); add(t, p, l1, d); sub(l4, t, P[L.b]); nrm(l4); cross(l2, l3, l4); if (len(l2) < 1e-5) cross(l2, pole, l1); nrm(l2); qm(Q[L.a], frame(I4, l3, l2), L.q1); qm(Q[L.b], frame(I4, l4, l2), L.q2);
};
// ---------- falling: joints become weights on strings. Muscles give way within a moment, then only gravity and the ground are left
// 0,1 hips 2,3 shoulders 4 neck 5 head 6,7 left elbow, hand 8,9 right 10-12 left knee, ankle, toes 13-15 right 16-18 weapon
const JOINT = [14, 18, 7, 11, 4, 5, 8, 9, 12, 13, 15, 16, 17, 19, 20, 21], FAT = [.115, .115, .10, .10, .10, .115, .05, .035, .05, .035, .065, .075, .03, .065, .075, .03, .04, .04, .03];
// pairs with the range of their distance, as a share of the starting one; the last number is how much they give
const STICKS = [[0, 1], [2, 3], [2, 4], [3, 4], [4, 5], [2, 6], [6, 7], [3, 8], [8, 9], [0, 10], [10, 11], [11, 12], [1, 13], [13, 14], [14, 15], [16, 17], [16, 18], [17, 18], [0, 2, .72, 1.03], [1, 3, .72, 1.03], [0, 3, .74, 1.03], [1, 2, .74, 1.03], [0, 4, .80, 1.02], [1, 4, .80, 1.02], [5, 2, .82, 1.22], [5, 3, .82, 1.22]], APART = [[10, 13, .15], [11, 14, .13], [6, 0, .20], [8, 1, .20], [7, 0, .16], [9, 1, .16], [7, 1, .16], [9, 0, .16], [7, 4, .17], [9, 4, .17], [10, 2, .30], [13, 3, .30], [10, 3, .30], [13, 2, .30]], HOLDS = [[0, 11], [1, 14], [2, 7], [3, 9], [0, 4], [1, 4], [7, 9], [10, 13], [4, 10], [4, 13]];
const pull = (a, b, lo, hi, k) => { const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z) || 1e-6, d = l < lo ? lo : l > hi ? hi : l; if (d === l) return; const f = (l - d) / l * .5 * k; a[0] += x * f; a[1] += y * f; a[2] += z * f; b[0] -= x * f; b[1] -= y * f; b[2] -= z * f; };
const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), half = (o, a, b) => { for (let i = 0; i < 3; i++) o[i] = (a[i] + b[i]) / 2; return o; };
const m1 = V(), m2 = V(), m3 = V(), m4 = V(), m5 = V();
Robot.prototype.frames = function () { // directions of hips, chest, head and feet out of the points
  const X = this.X, F = this.F; half(m1, X[0], X[1]); half(m2, X[2], X[3]); sub(m3, X[1], X[0]); sub(m4, m2, m1); frame(F[0], m3, m4); sub(m3, X[3], X[2]); sub(m4, X[4], m1); frame(F[1], m3, m4); sub(m4, X[5], X[4]); frame(F[2], m3, m4); for (const [i, a] of [[3, 10], [4, 13]]) { sub(m3, X[a + 2], X[a + 1]); sub(m4, X[a], X[a + 1]); frame(F[i], m3, m4); } return F;
};
Robot.prototype.fall = function (dx, dz, blast) {
  const l = Math.hypot(dx, dz) || 1, y = this.g.rotation.y, c = Math.cos(y), s = Math.sin(y), { P, Q, G } = this, x = (c * dx - s * dz) / l, z = (s * dx + c * dz) / l, r = k => (Math.random() * 2 - 1) * k; this.edge(null); this.veil(0); this.thud = 0; this.rest = 0; this.acc = 0; this.m.uniforms.uHurt.value = 0;
  this.X = JOINT.map((j, i) => i === 5 ? add(V(), P[5], qr(V(), Q[5], [0, .12, -.02])) : V(...P[j])); for (const q of [[0, .03, .24], [0, .03, -.44], [0, -.11, 0]]) this.X.push(add(V(), G.p, qr(V(), G.q, q)));
  this.L = STICKS.map(([a, b, lo = 1, hi = 1]) => { const d = gap(this.X[a], this.X[b]); return [a, b, d * lo, d * hi]; }); this.H = HOLDS.map(([a, b]) => [a, b, gap(this.X[a], this.X[b])]); this.F = Array.from({ length: 5 }, Q1); const F = this.frames(); this.O = [0, 3, 5, 16, 20].map((b, i) => qm(Q1(), qc(Q1(), F[i]), Q[b])); this.W = [[8, 9], [12, 13], [3, 6], [3, 10], [16, 17], [20, 21]].map(([a, b]) => qm(Q1(), qc(Q1(), Q[a]), Q[b])); this.bend = [[2, 6, 7], [3, 8, 9], [0, 10, 11], [1, 13, 14]].map(([a, b, d]) => sub(V(), this.X[b], half(V(), this.X[a], this.X[d])));
  // where it was going, plus the push of the shot: strongest at the top
  const k = blast ? 4.2 : 1.9, w = blast ? 2.6 : .25, V0 = this.X.map((p, i) => { const h = clamp(p[1] / 1.6, 0, 1.1), a = i > 15 ? .5 : 1; return [this.os + x * k * h * h * a + r(.25), w * (.6 + h * .5) + r(.2), -this.of + z * k * h * h * a + r(.25)]; }); V0[16][0] += r(1.2); V0[17][1] += r(1); V0[18][2] += r(1.2); this.Y = this.X.map((p, i) => add(V(), p, V0[i], -1 / 120));
};
Robot.prototype.wreck = function (dt, floor, t) {
  const { P, Q, X, Y, G } = this, R = D.bind, h = 1 / 120, u = this.m.uniforms; u.uDead.value = t < .15 ? 0 : t < 1.1 ? Math.random() < t ? 1 : .2 : 1; if (t > 5.8) this.veil(Math.min(1, (t - 5.8) / 1.1)); if (t > 7.1) return false; if (this.rest > .6) return true;
  this.hurt = u.uHurt.value = Math.max(0, this.hurt - dt * 7); this.acc = Math.min(.1, this.acc + dt); let fast = 0;
  while (this.acc >= h) { this.acc -= h; const hold = this.droid ? t < .22 ? .9 : .6 * Math.exp(-(t - .22) / .30) : .55 * Math.exp(-t / .16); // a machine locks up first, then tips over stiffly
    for (let i = 0; i < X.length; i++) { const p = X[i], o = Y[i]; for (let k = 0; k < 3; k++) { const v = (p[k] - o[k]) * .9985; o[k] = p[k]; p[k] += v - (k === 1 ? 9.81 * h * h : 0); fast = Math.max(fast, Math.abs(v)); } }
    for (let n = 0; n < 9; n++) { if (n < 3) for (const [a, b, d] of this.H) pull(X[a], X[b], d, d, hold); for (const [a, b, lo, hi] of this.L) pull(X[a], X[b], lo, hi, 1); for (const [a, b, d] of APART) pull(X[a], X[b], d, 99, .7);
      half(m1, X[0], X[1]); half(m2, X[2], X[3]); sub(m3, X[1], X[0]); sub(m4, m2, m1); cross(m5, m4, m3); nrm(m5); // forward out of the belly: knees only bend that way, elbows only the other
      for (const [a, b, d, e] of [[0, 10, 11, 1], [1, 13, 14, 1], [2, 6, 7, -1], [3, 8, 9, -1]]) { const q = ((X[b][0] - (X[a][0] + X[d][0]) / 2) * m5[0] + (X[b][1] - (X[a][1] + X[d][1]) / 2) * m5[1] + (X[b][2] - (X[a][2] + X[d][2]) / 2) * m5[2]) * e; if (q < .01) { const f = (.01 - q) * e * .5; add(X[b], X[b], m5, f); add(X[a], X[a], m5, -f * .5); add(X[d], X[d], m5, -f * .5); } }
      for (let i = 0; i < X.length; i++) { const p = X[i], o = Y[i], f = floor + FAT[i]; if (p[1] < f) { const v = o[1] - p[1]; if (v > .006 && i < 6 && !this.thud) this.thud = 1; p[1] = f; if (n === 0) { o[1] = f - v * -.12; o[0] += (p[0] - o[0]) * .42; o[2] += (p[2] - o[2]) * .42; } } } } }
  this.rest = fast < .0011 && t > 1 ? this.rest + dt : 0;
  // points back to bones
  const F = this.frames(), O = this.O, W = this.W; qm(Q[0], F[0], O[0]); half(m1, X[0], X[1]); half(m2, R[14], R[18]); sub(va, R[0], m2); add(P[0], m1, qr(vb, Q[0], va)); qm(Q[3], F[1], O[1]); set(P[4], X[4]); sub(va, R[4], R[3]); sub(P[3], P[4], qr(vb, Q[3], va)); ql(Q[1], Q[0], Q[3], .3); ql(Q[2], Q[0], Q[3], .65); for (const i of [1, 2]) { sub(va, R[i], R[i - 1]); add(P[i], P[i - 1], qr(vb, Q[i - 1], va)); }
  qm(Q[5], F[2], O[2]); ql(Q[4], Q[3], Q[5], .5); sub(va, R[5], R[4]); add(P[5], P[4], qr(vb, Q[4], va)); const ease = 1 - Math.exp(-dt * 5); ql(W[0], W[0], [0, 0, 0, 1], ease); ql(W[1], W[1], [0, 0, 0, 1], ease); ql(W[2], W[2], [0, 0, 0, 1], ease); ql(W[3], W[3], [0, 0, 0, 1], ease);
  for (const [i, n, a, b, d] of [[0, 'upperL', 2, 6, 7], [1, 'upperR', 3, 8, 9], [2, 'thighL', 0, 10, 11], [3, 'thighR', 1, 13, 14]]) { const L = REST.limb[n], q = this.bend[i]; if (i < 2) { const c = i ? 10 : 6; qm(Q[c], Q[3], W[2 + i]); sub(va, R[c], R[3]); add(P[c], P[3], qr(vb, Q[3], va)); } half(va, X[a], X[d]); sub(vb, X[b], va); const w = Math.min(1, len(vb) * 9); for (let k = 0; k < 3; k++) q[k] += (vb[k] - q[k]) * w; set(P[L.a], X[a]); set(vd, X[d]); limb(this, n, vd, q); const e = L.b + 1; set(P[e], vd);
    if (i < 2) { qm(Q[e], Q[L.b], W[i]); this.twists(i ? 'R' : 'L'); } else { qm(Q[e], F[i + 1], O[i + 1]); qm(Q[e + 1], Q[e], W[i + 2]); sub(va, R[e + 1], R[e]); add(P[e + 1], P[e], qr(vb, Q[e], va)); } }
  sub(m1, X[16], X[17]); half(m2, X[16], X[17]); sub(m2, m2, X[18]); cross(m3, m2, m1); nrm(m3); frame(G.q, m3, m2); add(G.p, X[18], qr(vb, G.q, [0, .11, 0])); this.show(this.w, this.g.position.x, this.g.position.y + floor, this.g.position.z); u.uFeet.value = -99; return true;
};
// for the arms of the held weapon, js/hands.js
GFX.FIG = { get bind() { return D.bind; }, get B() { return B; }, get REST() { return REST; }, model, wears, uniforms: figU, pictures: FU, VS, FS, GR, GL, GV, HOLD, hq, ql };
GFX.Robot = Robot; GFX.WARM = [0, 2, 4, 1]; GFX.LOOKS = KIT.map(k => k.map(l => l.map(q => q[0])));
// A look is one number: bit 0 human or droid, then three bits each for outfit, head, armour, arms, back
GFX.lookOf = id => (id * 5 % OUTFIT.length) << 1 | (id * 7 % 6) << 4;
}
