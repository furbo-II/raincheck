'use strict';
// How broken things look: models of barrels, crates, panes and ad boards, flying debris, fire, and soft shadows on the ground.
// The state itself comes from the match (shared/breaks.js); WRECK.snap turns changes of state into effects.
const WRECK = {};
{
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const RIM = [.03, .034, .042], ORANGE = [1, .42, .08], FIRE = [1, .36, .07], WARN = [.75, .16, .05];

// ---------- models. aPart is the thing's number plus one, aC its centre so it can shrink away and grow back
const lit = (b, from, x, y, z, k = 1) => { const A = lit.A ??= Array.from({ length: 6 }, () => V3()); GFX.probe(x, y, z, A); for (let i = from; i < b.p.length / 3; i++) if (!(b.g[i] > 0)) { const n = [b.n[i * 3], b.n[i * 3 + 1], b.n[i * 3 + 2]], a = A[n[0] > 0 ? 0 : 1], u = A[n[1] > 0 ? 2 : 3], w = A[n[2] > 0 ? 4 : 5]; ['x', 'y', 'z'].forEach((q, j) => { b.c[i * 3 + j] *= Math.max(.10, a[q] * n[0] * n[0] + u[q] * n[1] * n[1] + w[q] * n[2] * n[2]) * k; }); } };
// barrels and crates are built in scenery.js
const MODEL = {
  board(b, it) { const F = [.05, .054, .066], c = it.col.map(v => v * 1.6 + .02); b.box(0, .09, 0, 2.0, .18, .44, F, 0, .06); b.box(0, 1.25, 0, 1.9, 2.06, .13, F, 0, .03); for (const s of [-1, 1]) { b.box(s * .95, 1.2, 0, .07, 2.2, .20, RIM, 0, .02); b.box(s * .993, 1.2, 0, .012, 2.0, .05, c, 1); } b.box(0, 2.29, 0, 1.96, .07, .22, RIM, 0, .02); b.box(0, 2.33, 0, 1.7, .012, .05, c, 1); },
  wall(b, it) { const C = [.155, .15, .155], D = [.07, .07, .078], P = it.col.map(v => v * .32 + .03); b.box(0, .575, 0, .985, 1.135, .32, C, -1, .035);
    for (const s of [-1, 1]) { b.box(0, it.top ? .5 : .62, s * .163, .80, it.top ? .74 : .84, .02, C.map(v => v * .86), -1, .01); for (const x of [-.44, .44]) for (const y of [.14, 1.0]) b.box(x, y, s * .166, .055, .055, .02, D, 0, .01); if (!it.top) b.box(0, .10, s * .165, .985, .16, .016, P, 0, .005); else if ((it.i + it.id) % 3) b.box(.1, .5, s * .176, .42, .10, .006, P, 0); }
    if (it.top) { b.box(0, 1.135, 0, .99, .07, .40, D, 0, .02); for (const s of [-1, 1]) b.box(0, 1.12, s * .203, .92, .022, .012, it.col.map(v => v * 1.7 + .04), 1); }
    else { const p = b.part; b.part = 0; b.box(0, .02, 0, 1.0, .05, .44, D, 0, .02); for (const x of [-.36, -.12, .13, .37]) { const h = .2 + .22 * Math.abs(Math.sin(it.id * 7 + x * 40)); b.cyl(x, .03, h, 0, .012, .012, 5, [.16, .08, .05]); } b.part = p; } },
  glass(b, it) { const X = it.x1 - it.x0, Z = it.z1 - it.z0, a = X > Z, L = Math.max(X, Z), F = [.07, .075, .09]; if (!it.free) return; b.push(0, 0, 0, 0, a ? 0 : Math.PI / 2, 0); b.box(0, .05, 0, L + .16, .10, .22, F, 0, .03); for (const s of [-1, 1]) b.box(s * (L / 2 + .04), 1.12, 0, .07, 2.24, .12, F, 0, .02); b.pop(); }
};
const PVS = `attribute vec3 aCol,aC; attribute float aGlow,aPart; varying vec3 vW,vN,vC,vO; varying float vG,vK; void main(){ float k=brk(aPart); vK=k; vec3 p=mix(position,aC,k); vec4 w=modelMatrix*vec4(p,1.); vO=position-aC; vW=vec3(w.x,w.y*uFlip,w.z); vN=normalize(mat3(modelMatrix)*normal); vN.y*=uFlip; vC=aCol; vG=aGlow; gl_Position=k>.98?vec4(0.,0.,-9.,1.):projectionMatrix*viewMatrix*w; }`;
const PFS = `varying vec3 vW,vN,vC,vO; varying float vG,vK; uniform samplerCube uEnv; uniform float uEnvOn; void main(){ vec3 n=normalize(vN),v=normalize(uCam-vW); vec3 c; if(vG<.5){ vec3 a=abs(n); vec2 q=a.y>.6?vO.xz:a.x>a.z?vO.zy:vO.xy; float gr=vn(q*9.+vC.r*50.)*.6+vn(q*34.)*.4; float wear=smoothstep(.60,.78,vn(q*vec2(16.,5.)+4.))*smoothstep(.45,.7,gr); vec3 al=vC*(.62+.62*gr); if(vG<-.5){ float st=smoothstep(.45,.9,vn(vec2((q.x+vC.r)*7.,q.y*.7)))*smoothstep(-.2,.6,q.y); al=vC*(.86+.22*gr+.10*vn(q*2.2))*(1.-.38*st); wear=0.; al*=1.-.5*smoothstep(.80,.86,vn(q*21.))*step(.6,gr); } else al=mix(al,vec3(dot(vC,vec3(.45)))*1.5,wear*.65); al*=mix(1.,.55,smoothstep(.35,-.05,vO.y+.55)); if(vK>.01&&vK<.2){ vec2 e=q+vec2(vn(q*5.),vn(q*5.+9.))*.22; float cr=min(abs(vn(e*2.6+vC.r*90.)-.5),abs(vn(e*4.4+31.)-.5)*1.3); al*=mix(.12,1.,smoothstep(.0,.045,cr)); al*=.86+.3*step(.55,vn(floor(e*3.)+.5)); } float fr=pow(1.-max(0.,dot(n,v)),4.); c=al; if(uEnvOn>.5) c+=textureLod(uEnv,reflect(-v,n),mix(2.2,4.4,gr)).rgb*(.035+.4*fr)*(.4+wear); c+=dyn(vW,n)*vC*2.4; } else c=vC*vG; gl_FragColor=vec4(fogIt(c,vW),1.); }`;
GFX.props = W => {
  if (!GFX.mat.wreck) GFX.mk('wreck', PVS, PFS);
  // panes: mostly reflection, bright cut edges, water running down
  if (!GFX.mat.pane) GFX.mk('pane', `attribute vec2 aU,aL; attribute float aPart; varying vec2 vU,vL; varying vec3 vW,vN; void main(){ vec4 w=modelMatrix*vec4(position,1.); vU=aU; vL=aL; vW=vec3(w.x,w.y*uFlip,w.z); vN=normal; gl_Position=brk(aPart)>.5?vec4(0.,0.,-9.,1.):projectionMatrix*viewMatrix*w; }`,
    `varying vec2 vU,vL; varying vec3 vW,vN; uniform samplerCube uEnv; uniform float uEnvOn; void main(){ vec3 v=normalize(uCam-vW),n=normalize(vN); if(dot(n,v)<0.) n=-n; float run=vn(vec2(vU.x*22.,vU.y*2.2+uTime*.35)),dr=smoothstep(.72,.9,run); n=normalize(n+vec3(dr*.12,0.,dr*.12)); float fr=.05+.95*pow(1.-max(0.,dot(n,v)),4.); vec3 c=uEnvOn>.5?textureLod(uEnv,reflect(-v,n),1.2).rgb*(fr*.9+.05+dr*.12):vec3(.02); vec2 e=min(vU,vL-vU); float ed=smoothstep(.035,.0,min(e.x,e.y)); c+=vec3(.18,.42,.48)*ed*.7+vec3(.006,.014,.016); float st=smoothstep(.02,.0,abs(fract((vU.x+vU.y)*.42)-.5)-.10); c+=vec3(.02,.03,.035)*st; float a=.10+fr*.30+ed*.35; gl_FragColor=vec4(fogIt(c,vW),a); }`,
    { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  const add = (g, m, o) => { const q = new THREE.Mesh(g, m); q.frustumCulled = false; q.renderOrder = o; W.add(q); };
  const b = new GFX.Build(), ctr = [], ads = [], pp = [], pu = [], pl = [], pn = [], pi = [];
  for (const it of MAP.brk) { if (!MODEL[it.k]) continue; const s0 = b.p.length / 3; b.part = it.id + 1; b.push(it.x, it.y0, it.z, 0, it.k === 'glass' || it.k === 'barrel' ? 0 : it.r ? Math.PI / 2 : 0, 0, it.s || 1); if (it.k === 'glass') b.part = 0; MODEL[it.k](b, it); b.pop(); lit(b, s0, it.x, it.y0 + 1, it.z, 1.15); for (let i = s0; i < b.p.length / 3; i++) ctr.push(it.x, it.y0 + .02, it.z);
    if (it.k === 'board') for (const s of [1, -1]) ads.push({ x: it.x + (it.r ? s * .07 : 0), y: it.y0 + 1.28, z: it.z + (it.r ? 0 : s * .07), face: it.r ? (s > 0 ? 'e' : 'w') : s > 0 ? 's' : 'n', w: 1.72, h: 1.86, cell: it.cell, col: it.col, brk: it.id });
    if (it.k === 'glass') { const X = it.x1 - it.x0, Z = it.z1 - it.z0, a = X > Z, L = Math.max(X, Z), H = it.y1 - it.y0, lo = it.free ? .1 : 0; for (const [s, h] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { pp.push(a ? it.x0 + s * X : it.x, it.y0 + lo + h * (H - lo), a ? it.z : it.z0 + s * Z); pn.push(a ? 0 : 1, 0, a ? 1 : 0); pu.push(s * L, h * (H - lo)); pl.push(L, H - lo); pi.push(it.id + 1); } } }
  const g = b.geo(); g.setAttribute('aC', new THREE.Float32BufferAttribute(ctr, 3)); add(g, GFX.mat.wreck, 1); if (ads.length) add(GFX.signGeo(ads, -1), GFX.mat.sign, 1);
  const p = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pp, 3], ['normal', pn, 3], ['aU', pu, 2], ['aL', pl, 2], ['aPart', pi, 1]]) p.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); add(p, GFX.mat.pane, 7);
  if (!GFX.debris) { makeDebris(GFX.world); makeShade(GFX.world); }
};

// ---------- soft dark patches where things touch the ground
const makeShade = W => {
  const cap = 150, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, -1, 0, 1, 1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0, -1], 3)); const P = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), Q = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); g.setAttribute('iP', P); g.setAttribute('iQ', Q);
  GFX.mk('shade', `attribute vec4 iP; attribute vec3 iQ; varying vec2 vU; varying float vA,vK; void main(){ vU=position.xz; vA=iP.w; vK=iQ.z; vec4 w=modelMatrix*vec4(iP.xyz+vec3(position.x*iQ.x,.012,position.z*iQ.y),1.); gl_Position=projectionMatrix*viewMatrix*w; gl_Position.z-=.0008*gl_Position.w; }`, `varying vec2 vU; varying float vA,vK; void main(){ vec2 q=abs(vU); float r=length(vU),b=max(q.x,q.y); float a=mix(smoothstep(1.,.15,r),smoothstep(1.,.45,b)*smoothstep(1.35,.6,r),vK); gl_FragColor=vec4(0.,0.,0.,a*vA); }`, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(g, GFX.mat.shade); m.frustumCulled = false; m.renderOrder = 5.5; W.add(m); let n = 0; const S = GFX.shade = { begin() { n = 0; }, add(x, y, z, w, d, a, box = 0) { if (n >= cap) return; P.array.set([x, y, z, a], n * 4); Q.array.set([w, d, box], n * 3); n++; }, end() { g.instanceCount = n; P.needsUpdate = Q.needsUpdate = true; } };
  // the ones that stand still
  S.still = () => { for (const b of MAP.brk) { if (!b.box || b.top || b.k === 'glass' && !b.free) continue; const a = (1 - GFX.broken[b.id]) * .8; if (a > .02) S.add(b.x, b.y0, b.z, (b.x1 - b.x0) / 2 + .22, (b.z1 - b.z0) / 2 + .22, a, b.k === 'barrel' ? 0 : 1); } };
};

// ---------- debris: tumbling boxes with a little physics
let bits = []; const M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), Eu = new THREE.Euler();
const makeDebris = W => {
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), cap = GFX.debrisCap = 340; GFX.mk('debris', `varying vec3 vW,vN,vC; void main(){ mat4 I=modelMatrix*instanceMatrix; vec4 w=I*vec4(position,1.); vW=vec3(w.x,w.y*uFlip,w.z); vN=normalize(mat3(I)*(normal/vec3(dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz)+1e-9,dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz)+1e-9,dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)+1e-9))); vN.y*=uFlip; vC=instanceColor; gl_Position=projectionMatrix*viewMatrix*w; }`,
    `varying vec3 vW,vN,vC; uniform samplerCube uEnv; uniform float uEnvOn; void main(){ vec3 n=normalize(vN),v=normalize(uCam-vW); float hot=step(1.,max(vC.r,max(vC.g,vC.b))); vec3 c=vC*mix(.45+.55*max(0.,n.y)+.2*n.x,1.,hot); if(uEnvOn>.5) c+=textureLod(uEnv,reflect(-v,n),2.5).rgb*(.05+.4*pow(1.-max(0.,dot(n,v)),3.)); c+=dyn(vW,n)*vC*2.; gl_FragColor=vec4(fogIt(c,vW),1.); }`);
  { // a broken lump instead of a neat box: move the corners, then flat normals
    const a = g.getAttribute('position'), h = (x, y, z, k) => { const v = Math.sin(x * 12.9 + y * 78.2 + z * 37.7 + k * 19.1) * 43758.5; return v - Math.floor(v); }; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); a.setXYZ(i, x * (.45 + .85 * h(x, y, z, 1)), y * (.6 + .6 * h(x, y, z, 2)), z * (.45 + .85 * h(x, y, z, 3))); } g.computeVertexNormals(); }
  const m = GFX.debris = new THREE.InstancedMesh(g, GFX.mat.debris, cap); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); m.frustumCulled = false; m.renderOrder = 1; m.count = 0; W.add(m);
};
const PA = Array.from({ length: 6 }, () => V3()), LUM = [0, 0, 0];
// n pieces of size s, thrown with speed v from a box around x,y,z
const debris = WRECK.debris = (x, y, z, hx, hy, hz, n, s, v, cols, o = {}) => {
  GFX.probe(x, y + .5, z, PA); for (const k of [0, 1, 2]) LUM[k] = .12 + PA.reduce((a, q) => a + q.getComponent(k), 0) / 4;
  for (let i = 0; i < n; i++) { const px = rnd(-1, 1), py = rnd(-1, 1), pz = rnd(-1, 1), c = cols[Math.random() * cols.length | 0], hot = Math.max(...c) > 1, q = v * rnd(.35, 1), a = o.flat ? [rnd(.5, 1.6), rnd(.5, 1.6), .1] : o.chip ? [rnd(.4, 1.2), rnd(.3, .8), rnd(.4, 1.2)] : [rnd(.3, 1.7), rnd(.15, .5), rnd(.3, 1.2)], l = Math.hypot(px, py, pz) || 1; const k = rnd(.55, 1.3);
    const k2 = Math.pow(Math.random(), 1.7) * 1.25 + .3; bits.push({ x: x + px * hx, y: y + py * hy, z: z + pz * hz, vx: (px / l + (o.nx || 0)) * q + rnd(-.6, .6), vy: Math.abs(py / l) * q * .7 + rnd(.6, 2.6) * (o.up ?? 1) + (o.ny || 0) * q, vz: (pz / l + (o.nz || 0)) * q + rnd(-.6, .6), s: a.map(e => e * s * k2), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd(0, 6), rnd(0, 6), rnd(0, 6))), w: [rnd(-11, 11), rnd(-11, 11), rnd(-11, 11)], c: hot ? c : c.map((e, j) => e * LUM[j] * k), t: (o.life || 3.4) * rnd(.7, 1.3), f: -99, n: i & 7 }); }
  if (bits.length > GFX.debrisCap) bits.splice(0, bits.length - GFX.debrisCap);
};
const floor = (x, y, z) => { const h = SIM.ray(x, y + .05, z, 0, -1, 0, 14, 1); return h ? y + .05 - h.t : 0; };
const fly = dt => {
  const D = GFX.debris; let n = 0; for (const b of bits) { b.t -= dt; if (b.t <= 0) continue; if (!b.rest) { b.vy -= 17 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; if (b.f === -99 || (++b.n & 7) === 0) b.f = floor(b.x, Math.max(b.y, b.f), b.z); const r = Math.min(...b.s) * .5; if (b.y < b.f + r) { b.y = b.f + r; b.vy = Math.abs(b.vy) > 1.2 ? -b.vy * .32 : 0; b.vx *= .55; b.vz *= .55; b.w = b.w.map(v => v * .5); if (!b.vy && Math.hypot(b.vx, b.vz) < .25) { b.rest = 1; } } b.q.multiply(Qt.setFromEuler(Eu.set(b.w[0] * dt, b.w[1] * dt, b.w[2] * dt))); }
    const k = Math.min(1, b.t * 2.5); M.compose(V3(b.x, b.y, b.z), b.q, V3(b.s[0] * k, b.s[1] * k, b.s[2] * k)); M.toArray(D.instanceMatrix.array, n * 16); D.instanceColor.array.set(b.c, n * 3); n++; }
  bits = bits.filter(b => b.t > 0); D.count = n; D.visible = n > 0; D.instanceMatrix.needsUpdate = D.instanceColor.needsUpdate = true;
};
// little pieces of wall where a shot lands
WRECK.chips = (x, y, z, nx, ny, nz, big) => debris(x + nx * .04, y + ny * .04, z + nz * .04, .03, .03, .03, big ? 7 : 2, big ? .06 : .034, big ? 4 : 2.2, [[.20, .19, .21], [.13, .13, .15], [.26, .24, .24]], { nx, ny, nz, chip: 1, life: big ? 2.4 : 1.1, up: ny < -.5 ? 0 : .7 });

// ---------- fire
const fireball = WRECK.fireball = (x, y, z, big) => {
  const F = GAME.fx, S = GAME.s, k = big ? 1.45 : 1; SND.play('blast', [x, y, z], big ? 1.7 : 1.3); F.flash(x, y + 1, z, 17 * k, ORANGE, 13 * k, .6);
  S.parts.push({ x, y: y + .5, z, vx: 0, vy: 0, vz: 0, l: .15, L: .15, s: 3.6 * k, c: [1, .8, .5], g: 0, k: 0, i: 3 }); const h = SIM.ray(x, y + .4, z, 0, -1, 0, 3); if (h) GFX.decal(x, y + .4 - h.t, z, h.nx, h.ny, h.nz, 2.3 * k, [1.4, .45, .06]);
  for (let i = 0; i < 14 * k; i++) { const a = rnd(0, 6.283), q = rnd(.2, 1.3) * k; F.smoke(x + Math.cos(a) * q, y + rnd(.2, 1.8) * k, z + Math.sin(a) * q, rnd(.6, 1.15) * k, [.022, .018, .021], rnd(1.1, 2.2)); }
  for (let i = 0; i < 15 * k; i++) { const a = i * 2.4 + rnd(-.4, .4), q = rnd(.6, 3.2) * k, L = rnd(.4, .85); S.parts.push({ x: x + Math.cos(a) * .35 * k, y: y + rnd(.1, .9) * k, z: z + Math.sin(a) * .35 * k, vx: Math.cos(a) * q, vy: rnd(.5, 3.2) * k, vz: Math.sin(a) * q, l: L, L, s: rnd(.55, 1) * k, gr: 1.1 * k, c: i % 3 ? FIRE : [1, .55, .16], g: -1, k: 5, i: 1.7, r: rnd(0, 6) }); }
  S.parts.push({ x, y: y + .4, z, vx: 0, vy: 0, vz: 0, l: .2, L: .2, s: .5, gr: 20 * k, c: [1, .6, .3], g: 0, k: 6, i: .5 }); F.sparks(x, y + .5, z, 0, .7, 0, [1, .6, .2], big ? 60 : 36, 12); F.burst(x, y + .5, z, [1, .5, .12], 24, 10, 11, .06, 1);
  const c = GFX.cam.position, d = Math.hypot(x - c.x, y - c.y, z - c.z); S.shake = Math.max(S.shake, clamp(1 - d / (22 * k), 0, 1) * 1.5); GAME.rumble?.(clamp(1 - d / 20, 0, 1), 260); SND.heat(1 / (1 + d * .08));
};
const CHUNK = {
  barrel: it => { fireball(it.x, it.y0 + .3, it.z, 0); debris(it.x, it.y0 + .5, it.z, .3, .4, .3, 22, .19, 9, [[.6, .1, .04], [.08, .08, .09], [2.2, .8, .15]], { up: 1.8 }); },
  crate: it => { const c = GFX.CRATES[it.id % 4], s = it.s || 1; SND.play('crate', [it.x, it.y, it.z], 1.1); debris(it.x, it.y, it.z, .45 * s, .45 * s, .45 * s, 26, .27 * s, 4.6, [c.map(v => v * 2), c.map(v => v * 1.4), [.05, .05, .06], it.id % 2 ? [.2, 1.3, 1.7] : [1.7, .8, .2]]); for (let i = 0; i < 6; i++) GAME.fx.smoke(it.x + rnd(-.5, .5), it.y + rnd(-.4, .5), it.z + rnd(-.5, .5), rnd(.4, .8), [.07, .065, .07], .9); },
  glass: it => { const X = (it.x1 - it.x0) / 2, Y = (it.y1 - it.y0) / 2, Z = (it.z1 - it.z0) / 2; SND.play('glass', [it.x, it.y, it.z], 1.3); debris(it.x, it.y, it.z, X, Y, Z, 52, .13, 2.4, [[.35, .55, .62], [.5, .72, .8], [.7, 1.3, 1.5]], { flat: 1, up: .35, life: 4 }); GAME.fx.sparks(it.x, it.y, it.z, 0, .3, 0, [.7, .9, 1], 12, 4); },
  board: it => { SND.play('glass', [it.x, it.y, it.z]); SND.play('zap', [it.x, it.y, it.z], 1.1); GAME.fx.flash(it.x, it.y, it.z, 8, it.col, 8, .25); debris(it.x, it.y, it.z, .8, 1, .15, 30, .22, 3.8, [it.col.map(v => v * 1.7 + .1), [.07, .075, .09], [.16, .17, .2]], { flat: 1 }); GAME.fx.sparks(it.x, it.y, it.z, 0, .5, 0, it.col, 30, 7); },
  wall: it => { const p = [it.x, it.y, it.z], X = (it.x1 - it.x0) / 2, Z = (it.z1 - it.z0) / 2, g = [[.24, .23, .24], [.16, .155, .16], [.30, .29, .29], [.09, .09, .095]]; SND.play('rubble', p, 1.3); debris(...p, X * .9, .5, Z * .9, 22, .30, 3.4, g, { up: .5, life: 6 }); debris(...p, X, .55, Z, 12, .10, 5, [...g, it.col.map(v => v * .5 + .05)], { chip: 1, life: 3 }); for (let i = 0; i < 9; i++) GAME.fx.smoke(it.x + rnd(-X, X), it.y + rnd(-.5, .5), it.z + rnd(-Z, Z), rnd(.5, 1.1), [.10, .095, .095], rnd(.9, 1.7)); const c = GFX.cam.position, d = Math.hypot(it.x - c.x, it.z - c.z); if (d < 9) GAME.s.shake = Math.max(GAME.s.shake, .35 * (1 - d / 9)); },
  sign: it => { const n = it.n, w = Math.max(it.x1 - it.x0, it.z1 - it.z0) / 2, h = (it.y1 - it.y0) / 2; SND.play('zap', [it.x, it.y, it.z], 1.5); SND.play('glass', [it.x, it.y, it.z], .8); GAME.fx.flash(it.x + n[0], it.y, it.z + n[1], 11, it.col, 11, .3); debris(it.x + n[0] * .2, it.y, it.z + n[1] * .2, n[0] ? .05 : w * .9, h * .9, n[0] ? w * .9 : .05, 26, .17, 2.6, [it.col.map(v => v * 1.8 + .1), [.12, .12, .14], [.3, .32, .36]], { flat: 1, nx: n[0] * .8, nz: n[1] * .8, up: .3 }); for (let i = 0; i < 4; i++) GAME.fx.sparks(it.x + n[0] * .2 + (n[0] ? 0 : rnd(-w, w)), it.y + rnd(-h, h), it.z + n[1] * .2 + (n[0] ? rnd(-w, w) : 0), n[0], .2, n[1], [1, .8, .45], 12, 6); },
  lamp: it => { SND.play('glass', [it.x, it.y, it.z], 1.1); SND.play('zap', [it.x, it.y, it.z], .8); GAME.fx.flash(it.x, it.y - .3, it.z, 12, it.col, 12, .22); debris(it.x, it.y - .1, it.z, .6, .05, .6, 18, .13, 2.2, [[1.5, 1.4, 1.2], [.3, .32, .36], [.05, .05, .06]], { flat: 1, up: .2 }); GAME.fx.sparks(it.x, it.y - .1, it.z, 0, -.4, 0, [1, .8, .5], 30, 6); },
  car: it => { fireball(it.x, it.y0 + .5, it.z, 1); debris(it.x, it.y0 + .7, it.z, (it.x1 - it.x0) / 2, .4, (it.z1 - it.z0) / 2, 64, .27, 10, [it.col.map(v => v * 1.8), [.04, .04, .05], [.12, .12, .13], [2.4, .9, .15]], { up: 2, life: 5 }); }
};
// ---------- state from the match
let st = null, seenAt = [], first = true;
WRECK.reset = () => { st = null; first = true; bits = []; seenAt = []; for (const b of MAP.brk) { BREAKS.set(b.id, 0); GFX.setBroken(b.id, 0); } GFX.U.uOffN.value = 0; if (GFX.debris) GFX.debris.count = 0; };
WRECK.snap = (a, local) => {
  if (!a || a.length !== MAP.brkBytes) return; st ??= new Uint8Array(MAP.brk.length); const t = GAME.s.t;
  for (const b of MAP.brk) { const s = a[b.id >> 2] >> (b.id & 3) * 2 & 3; if (s === st[b.id]) continue; st[b.id] = s; if (!local) BREAKS.set(b.id, s); if (first) { GFX.setBroken(b.id, s === 2 ? 1 : s === 1 && b.k === 'wall' ? .03 : 0); seenAt[b.id] = -99; continue; }
    seenAt[b.id] = t; if (s === 2) { GFX.setBroken(b.id, 1); CHUNK[b.k](b); if (t > 2 && Math.hypot(b.x - GAME.s.P.x, b.z - GAME.s.P.z) < 25) GAME.s.brokeOne = 1; } else if (s === 1) { if (b.k === 'wall') { GFX.setBroken(b.id, .03); SND.play('crack', [b.x, b.y, b.z]); debris(b.x, b.y, b.z, .4, .4, .4, 8, .09, 2.4, [[.26, .25, .26], [.16, .155, .16]], { chip: 1, life: 2 }); GAME.fx.smoke(b.x, b.y, b.z, .5, [.10, .095, .095], .8); } else if (b.k === 'car') SND.play('burn', [b.x, b.y, b.z], 1.5); } else { if (b.box) { GAME.fx.ring(b.x, b.y0 + .2, b.z, [.3, .8, 1]); } } }
  first = false;
};
const burn = (x, y, z, w, d, k, smoky) => { const S = GAME.s; if (Math.random() < k) S.parts.push({ x: x + rnd(-w, w), y: y + rnd(0, .3), z: z + rnd(-d, d), vx: rnd(-.3, .3), vy: rnd(1.4, 3), vz: rnd(-.3, .3), l: rnd(.35, .7), L: .65, s: rnd(.25, .5), gr: -.35, c: Math.random() < .3 ? [1, .7, .25] : FIRE, g: -1, k: 4, i: 2.4, solid: .1, r: rnd(0, 6) }); if (Math.random() < k * smoky) S.parts.push({ x: x + rnd(-w, w), y: y + .8, z: z + rnd(-d, d), vx: rnd(.1, .5), vy: rnd(1.2, 2.2), vz: rnd(-.2, .2), l: rnd(1.2, 2.2), L: 2, s: .4, gr: .7, c: [.03, .028, .03], g: 0, k: 1, i: 1, solid: .55, r: rnd(0, 6) }); };
WRECK.frame = dt => {
  const t = GAME.s.t, U = GFX.U, k60 = dt * 60; let off = 0;
  for (const b of MAP.brk) { const s = st ? st[b.id] : 0, v = GFX.broken[b.id], age = t - (seenAt[b.id] ?? -99);
    if (s === 0 && v > 0) GFX.setBroken(b.id, b.k === 'sign' || b.k === 'lamp' ? (age > 1.1 ? 0 : Math.sin(age * 47) * Math.sin(age * 31 + b.id) > .25 - age * .6 ? 0.04 : 1) : Math.max(0, v - dt * 2.4));
    if (b.k === 'lamp' && v > .5 && off < 10) U.uOff.value[off++].set(b.x, b.y, b.z, 1);
    if (b.k === 'car') { const w = (b.x1 - b.x0) * .32, d = (b.z1 - b.z0) * .32; if (s === 1) { burn(b.x, b.y0 + 1, b.z, w, d, .9 * k60, .5); if (Math.random() < .5) GFX.light(b.x, b.y0 + 2, b.z, 8, FIRE, rnd(2, 5)); } else if (s === 2 && age < 26) { const f = 1 - age / 26; burn(b.x, b.y0 + .8, b.z, w, d, .55 * f * k60, .55); GFX.light(b.x, b.y0 + 1.8, b.z, 9 * f + 2, FIRE, (2.6 + Math.sin(t * 17 + b.id) * .7 + Math.sin(t * 29) * .5) * f); } }
    else if (b.k === 'sign' && v > .5 && Math.random() < .004 * k60) { GAME.fx.sparks(b.x + b.n[0] * .2, b.y0 + .2, b.z + b.n[1] * .2, b.n[0], -.2, b.n[1], [1, .8, .5], 7, 3); }
    else if (b.k === 'barrel' && s === 1) GAME.fx.sparks(b.x, b.y1, b.z, 0, 1, 0, ORANGE, 3, 5); }
  U.uOffN.value = off; fly(dt);
};
WRECK.count = () => bits.length;
}
