'use strict';
// The spider tank: its model and how it moves. The rules are in shared/boss.js, effects and display in js/boss.js.
// Model and pictures come from assets/tank, made by dev/tools/figures/tank.py. They load after the game is ready, so nobody waits for them.
{
const U = GFX.U, F = GFX.FIG, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, wrap = a => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; };
// joints: hull, head, two guns, two flaps, then turret, thigh, shin and foot of each leg
const HULL = 0, HEAD = 1, GUN = 2, FLAP = 4, LEG = 6, NJ = 22, L1 = 1.25, L2 = 2.35, ANKLE = .34, HEADAT = V(0, 2.1, -1.2), GUNAT = V(.98, 1.92, -1.15), FLAPAT = V(.365, 3.27, 2.355), MUZZLE = V(0, 0, -.97);
const VS = `attribute float aJ; attribute vec2 aT; uniform vec4 uB[${NJ * 3}]; varying vec3 vW,vN,vT;
void main(){ float k=mod(aJ,32.); int b=int(k+.5)*3; vec4 p=vec4(position,1.),r0=uB[b],r1=uB[b+1],r2=uB[b+2],w=modelMatrix*vec4(dot(r0,p),dot(r1,p),dot(r2,p),1.); vW=vec3(w.x,w.y*uFlip,w.z); vN=mat3(modelMatrix)*vec3(dot(r0.xyz,normal),dot(r1.xyz,normal),dot(r2.xyz,normal)); vN.y*=uFlip; vT=vec3(aT,aJ>31.5?6.:7.); gl_Position=projectionMatrix*viewMatrix*w; }`;
let D = null, FSX = ''; const PIC = { uFA: { value: null }, uFB: { value: null } };
const swap = (s, a, b) => { if (!s.includes(a)) console.warn('tank shader: missing', a); return s.replaceAll(a, b); };
const load = async () => {
  const big = !matchMedia('(pointer: coarse)').matches, t = big ? 'l' : 's', v = typeof window.V === 'undefined' ? '' : '?v=' + window.V, img = n => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = 'assets/tank/' + n + '.webp' + v; });
  const [buf, a, b] = await Promise.all([fetch('assets/tank/tank.bin' + v).then(r => r.arrayBuffer()), img(t), img(t + '-n')]), n = new Uint32Array(buf, 0, 1)[0], h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), at = (T, i) => new T(buf, 4 + n + h.off[i][0], h.off[i][1]), pos = at(Int16Array, 0), uv = at(Uint16Array, 1), idx = at(Uint16Array, 2), nor = at(Int8Array, 3);
  // colour with the lamps in the fourth channel, and bumps with roughness and metal. A row of the picture at a time, so that no frame has to wait long
  const M = a.width, c = document.createElement('canvas'); c.width = M; c.height = M; const g = c.getContext('2d', { willReadFrequently: true }), X = new Uint8Array(M * M * 4), Y = new Uint8Array(M * M * 4), rest = () => new Promise(q => setTimeout(q, 0)), S = M >> 2;
  const read = async (im, y0, f) => { for (let y = 0; y < M; y += S) { g.drawImage(im, 0, y0 + y, M, S, 0, 0, M, S); const d = g.getImageData(0, 0, M, S).data; f(d, y * M * 4); await rest(); } };
  await read(a, 0, (d, o) => X.set(d, o)); for (const [i, T, ch] of [[0, Y, 0], [1, Y, 1], [2, Y, 2], [3, Y, 3], [4, X, 3]]) await read(b, i * M, (d, o) => { for (let p = 0; p < d.length; p += 4) T[o + p + ch] = d[p]; });
  for (const [k, d] of [['uFA', X], ['uFB', Y]]) { const x = new THREE.DataArrayTexture(d, M, M, 1); x.format = THREE.RGBAFormat; x.type = THREE.UnsignedByteType; x.minFilter = THREE.LinearMipmapLinearFilter; x.magFilter = THREE.LinearFilter; x.generateMipmaps = true; x.anisotropy = big ? 8 : 4; x.needsUpdate = true; PIC[k].value = x; await rest(); }
  // all pieces in one mesh; the left gun and flap are mirrored from the right ones
  const list = [['hull', HULL], ['pod', HULL], ['head', HEAD, HEADAT], ['gun', GUN, GUNAT], ['gun', GUN + 1, GUNAT, 1], ['flap', FLAP, FLAPAT], ['flap', FLAP + 1, FLAPAT, 1]]; for (let i = 0; i < 4; i++) ['coxa', 'thigh', 'shin', 'foot'].forEach((k, j) => list.push([k, LEG + i * 4 + j]));
  const nv = list.reduce((s, [k]) => s + h.parts[k].v[1], 0), P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), T = new Uint16Array(nv * 2), J = new Uint8Array(nv), I = [[], [], []]; let o = 0;
  for (const [k, j, pv, mir] of list) { const { v: [v0, n], i: L } = h.parts[k], s = mir ? -1 : 1; for (let i = 0; i < n; i++) { const q = (v0 + i) * 3, x = pos[q] / 8000, y = pos[q + 1] / 8000, z = pos[q + 2] / 8000, w = o + i; P[w * 3] = (x - (pv ? pv.x : 0)) * s; P[w * 3 + 1] = y - (pv ? pv.y : 0); P[w * 3 + 2] = z - (pv ? pv.z : 0); N[w * 4] = nor[q] * s; N[w * 4 + 1] = nor[q + 1]; N[w * 4 + 2] = nor[q + 2]; T[w * 2] = uv[(v0 + i) * 2]; T[w * 2 + 1] = uv[(v0 + i) * 2 + 1]; J[w] = j + (k === 'pod' ? 32 : 0); }
    L.forEach(([a, m], l) => { for (let i = 0; i < m; i += 3) I[l].push(idx[a + i] + o, idx[a + i + (mir ? 2 : 1)] + o, idx[a + i + (mir ? 1 : 2)] + o); }); o += n; }
  const attr = { position: new THREE.BufferAttribute(P, 3), normal: new THREE.BufferAttribute(N, 4, true), aT: new THREE.BufferAttribute(T, 2, true), aJ: new THREE.BufferAttribute(J, 1) };
  let fs = F.FS; fs = swap(fs, 'vec2 c=vT.xy*k*1.6', 'vec2 c=vT.xy*k*3.2'); fs = swap(fs, 'uniform vec4 uEdge;', 'uniform vec4 uEdge; uniform vec2 uHeat;'); fs = swap(fs, 'neon*(1.5+1.2*far)*(.8+.3*nv)*(1.-.97*uDead)', '(vT.z<6.5?vec3(1.,.33,.07)*(.03+2.4*uHeat.x):neon*(1.5+1.2*far+uHeat.y*2.5)*(.8+.3*nv))*(1.-.97*uDead)'); fs = swap(fs, 'if(uGone>0.', 'al*=1.-.86*uDead; ro=mix(ro,.92,uDead); met*=1.-.7*uDead; if(uGone>0.'); FSX = fs;
  D = I.map(i => { const q = new THREE.BufferGeometry(); for (const k in attr) q.setAttribute(k, attr[k]); q.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(i) : new Uint16Array(i), 1)); return q; }); D.big = big;
};
const mat = () => { const u = Object.assign(F.uniforms(), PIC, U, { uB: { value: new Float32Array(NJ * 12) }, uHeat: { value: new THREE.Vector2() } }); u.uTint.value.set(1, .36, .16); u.uDye.value[2].set(.40, .41, .40); return new THREE.ShaderMaterial({ uniforms: u, vertexShader: GFX.COMMON + VS, fragmentShader: GFX.COMMON + FSX }); };
let ready = null, warm = null; const start = () => ready ||= load().then(() => { // its shader is built ahead too, so that its arrival does not make the picture stall
  warm = new THREE.Mesh(D[2], mat()); warm.frustumCulled = false; warm.visible = false; try { const s = new THREE.Scene(); s.add(warm); warm.visible = true; GFX.r.compile(s, GFX.cam); for (const k in PIC) GFX.r.initTexture(PIC[k].value); } catch { } }).catch(e => { ready = null; console.warn('spider tank', e); });
{ const t = setInterval(() => { if (window.READY) { clearInterval(t); setTimeout(start, 1500); } }, 500); }

const m4 = () => new THREE.Matrix4(), A = V(), B = V(), C = V(), X = V(), Y = V(), Z = V(), Q = new THREE.Quaternion(), E = new THREE.Euler(), M = m4(), M2 = m4();
const LEGS = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
class Tank {
  constructor(scene) {
    this.g = new THREE.Group(); this.steps = true; this.J = Array.from({ length: NJ }, m4); this.S = m4(); this.t = Math.random() * 9; this.b = null; this.m = null; scene.add(this.g); GFX.tank = this; start();
    Object.assign(this, { sag: 0, sv: 0, pi: 0, pv: 0, ro: 0, rv: 0, hy: 0, hp: 0, gy: 0, gp: 0, vent: 0, dead: 0, cl: 0, hurt: 0, vx: 0, vz: 0, x: null, kick: [0, 0], jerk: 0, jt: 1 });
    this.legs = LEGS.map(([a, b], i) => ({ i, a, b, p: V(), t: 1, u: 0, f: V(), to: V(), yaw: 0, y0: 0, up: 0 }));
  }
  build() { if (!D || this.b) return !!this.b; this.m = mat(); this.b = new THREE.Mesh(D[0], this.m); this.b.frustumCulled = false; this.g.add(this.b); return true; }
  dispose() { if (GFX.tank === this) GFX.tank = null; GFX.hidden.delete(this); this.g.parent?.remove(this.g); this.m?.dispose(); }
  hit(part) { this.hurt = 1; this.pv += (Math.random() - .5) * .05; if (part === 2) this.pv -= .12; }
  fall() { this.rv += (Math.random() < .5 ? -1 : 1) * .7; this.pv += .3; this.side = Math.random() < .5 ? -1 : 1; }
  muzzle(i) { this.kick[i ? 1 : 0] = 1; return MUZZLE.clone().applyMatrix4(this.J[GUN + (i ? 0 : 1)]).applyMatrix4(this.g.matrixWorld); }
  veil(k) { this.cl = k; this.m.uniforms.uGhost.value = k; this.b.layers.set(k > 0 ? 1 : 0); k > 0 ? GFX.hidden.add(this) : GFX.hidden.delete(this); }
  pose(x, y, z, yaw, ay, ap, dt, o) {
    dt = Math.min(dt, .05); this.t += dt; const g = this.g, first = this.x === null || Math.hypot(x - this.x, z - this.z) > 6, c = Math.cos(yaw), s = Math.sin(yaw), k = (v, w, r) => v + (w - v) * (1 - Math.exp(-dt * r)); g.position.set(x, y, z); g.rotation.set(0, yaw, 0); g.updateMatrixWorld();
    if (!first && dt > 0) { const vx = (x - this.x) / dt, vz = (z - this.z) / dt; this.vx = k(this.vx, vx, 7); this.vz = k(this.vz, vz, 7); } else this.vx = this.vz = 0; this.x = x; this.z = z;
    const down = o.down, dead = o.dead || 0; this.dead = k(this.dead, dead, 3); this.vent = k(this.vent, o.vent, 14); this.hurt = Math.max(0, this.hurt - dt * 8); const air = o.air || 0;
    // the hull hangs on springs between the legs: it crouches, dips when a leg lifts, leans into the way it walks, and drops when it breaks down
    let lift = 0, tilt = 0, roll = 0; for (const l of this.legs) if (l.t < 1) { lift++; tilt += l.b * .012; roll += -l.a * .014; } const vf = -s * this.vx - c * this.vz, sway = down ? 0 : 1, sag = down ? dead ? -1.36 : -1.08 - .10 * Math.sin(this.t * 1.3) : -(o.charge || 0) * .16 - lift * .035 + Math.sin(this.t * 1.1) * .012 + air * .12, spring = (p, v, to, K, W) => { this[v] += ((to - this[p]) * K - this[v] * W) * dt; this[p] += this[v] * dt; };
    spring('sag', 'sv', sag, down ? 34 : 70, down ? 7 : 11); if (down && this.sag < -1.62) { this.sag = -1.62; this.sv *= -.2; } spring('pi', 'pv', tilt * sway + clamp(vf * -.012, -.05, .05) * sway + (down ? .10 : 0) + air * .10 + (this.kick[0] + this.kick[1]) * .010, 60, 9); spring('ro', 'rv', roll * sway + (down ? .13 * (this.side || 1) : 0) + (down && !dead ? .03 * Math.sin(this.t * 17) * Math.max(0, Math.sin(this.t * 3.1)) : 0), 60, 8);
    if (first) { this.sag = sag; this.sv = this.pv = this.rv = 0; }
    const J = this.J, S = this.S.makeRotationFromEuler(E.set(this.pi, 0, this.ro, 'YXZ')); S.setPosition(0, this.sag, 0); { const q = A.set(0, 2.2, 0).applyMatrix4(S); S.elements[12] -= q.x; S.elements[14] -= q.z; } J[HULL].copy(S);
    // the lenses turn quickly and stop dead, the guns follow more slowly
    const hy = clamp(wrap(ay - yaw), -1.5, 1.5), jump = (v, to, r) => { const d = to - v, m = r * dt; return Math.abs(d) < m ? to : v + Math.sign(d) * m; }; this.jt -= dt; if (this.jt < 0) { this.jt = .5 + Math.random() * 1.6; this.jerk = (Math.random() - .5) * .22; }
    if (!down) { this.hy = jump(this.hy, hy + this.jerk * (1 - (o.charge || 0)), 4.5); this.hp = jump(this.hp, clamp(ap, -.7, .6), 3); this.gy = jump(this.gy, clamp(hy, -.45, .45), 2.6); this.gp = jump(this.gp, clamp(ap, -.55, .45), 2.6); } else { this.hp = k(this.hp, -.38, 3); this.hy = k(this.hy, .3 * (this.side || 1), 2); this.gp = k(this.gp, -.42, 2.5); }
    const part = (j, at, sx, rx, ry, pz = 0) => { J[j].makeRotationFromEuler(E.set(rx, ry, 0, 'YXZ')); J[j].setPosition(at.x * sx, at.y, at.z); if (pz) J[j].multiply(M.makeTranslation(0, 0, pz)); J[j].premultiply(S); };
    part(HEAD, HEADAT, 1, this.hp * .7, this.hy); for (const i of [0, 1]) { this.kick[i] = Math.max(0, this.kick[i] - dt * 11); } part(GUN, GUNAT, 1, this.gp, this.gy + .02, this.kick[1] * .11); part(GUN + 1, GUNAT, -1, this.gp, this.gy - .02, this.kick[0] * .11); const v = this.vent * 1.75 + (down ? .25 : 0); part(FLAP, FLAPAT, 1, -v, 0); part(FLAP + 1, FLAPAT, -1, -v * (dead ? .5 : 1), 0);
    // the feet stay where they stand until the body has moved on, then step: two that stand diagonally at a time
    const sp = Math.hypot(this.vx, this.vz), T = clamp(.36 - sp * .02, .22, .36);
    for (const l of this.legs) {
      const spread = down ? 1.16 : 1 - air * .22, hx = l.a * 2.2 * spread, hz = l.b * 2 * spread, wx = x + hx * c + hz * s, wz = z - hx * s + hz * c, home = Math.atan2(-(hx * c + hz * s), -(-hx * s + hz * c));
      if (first || air > .08) { const h = air > .08 ? y + .15 : o.floor(wx, wz); if (first) { l.p.set(wx, h, wz); l.yaw = home; } l.p.set(k(l.p.x, wx, 18), air > .08 ? h - .25 * air + (l.i & 1 ? .1 : 0) : h, k(l.p.z, wz, 18)); if (air > .08) { l.p.x = wx; l.p.z = wz; l.yaw = home; } l.t = 1; l.up = air > .08 ? 1 : 0; }
      else { if (l.up) { l.up = 0; l.p.y = o.floor(l.p.x, l.p.z); } const e = Math.hypot(wx - l.p.x, wz - l.p.z); if (l.t >= 1 && !dead && e > (down ? 9 : sp > .3 ? .55 : .28) && !this.legs.some(q => q !== l && q.t < .92 && q.a * q.b !== l.a * l.b)) { l.t = 0; l.f.copy(l.p); l.y0 = l.yaw; }
        if (l.t < 1) { l.t = Math.min(1, l.t + dt / T); const ahead = T * (1 - l.t) + .16; l.to.set(wx + this.vx * ahead, 0, wz + this.vz * ahead); l.to.y = o.floor(l.to.x, l.to.z); if (l.to.y < y - 2.2) l.to.y = y - .5; const u = l.t, h = sm(u < .12 ? 0 : (u - .12) / .76); l.p.lerpVectors(l.f, l.to, h); l.p.y = l.f.y + (l.to.y - l.f.y) * h + Math.sin(Math.PI * clamp(u * 1.02, 0, 1) ** .8) * (.42 + Math.abs(l.to.y - l.f.y) * .3); l.yaw = l.y0 + wrap(home - l.y0) * h; if (l.t >= 1) { l.p.copy(l.to); this.sv -= .10; o.step?.(l.p.x, l.p.y, l.p.z); } } }
      this.reach(l, x, y, z, c, s);
    }
    if (!this.build()) return;
    const u = this.m.uniforms, R = u.uB.value; for (let j = 0; j < NJ; j++) { const e = J[j].elements, q = j * 12; R[q] = e[0]; R[q + 1] = e[4]; R[q + 2] = e[8]; R[q + 3] = e[12]; R[q + 4] = e[1]; R[q + 5] = e[5]; R[q + 6] = e[9]; R[q + 7] = e[13]; R[q + 8] = e[2]; R[q + 9] = e[6]; R[q + 10] = e[10]; R[q + 11] = e[14]; }
    const far = Math.hypot(GFX.cam.position.x - x, GFX.cam.position.z - z); this.b.geometry = D[(far > (D.big ? 26 : 9) ? 1 : 0) + (far > (D.big ? 60 : 30) ? 1 : 0)]; this.veil(o.cloak > .01 ? Math.min(1, o.cloak) : 0); u.uHurt.value = this.hurt; u.uFeet.value = y; const fl = down && !dead ? (Math.sin(this.t * 31) + Math.sin(this.t * 47) > .2 ? 0 : .8) : 0; u.uDead.value = dead ? this.dead : fl; u.uHeat.value.set(dead ? 0 : this.vent + (down ? .5 : 0), (o.charge || 0)); GFX.probe(x, y + 1.6, z, u.uA.value);
  }
  // one leg: the turret on the hull looks to the foot, thigh and shin follow from their lengths
  reach(l, x, y, z, c, s) {
    const J = this.J, n = LEG + l.i * 4, dx = l.p.x - x, dz = l.p.z - z, fx = dx * c - dz * s, fz = dx * s + dz * c, fy = l.p.y - y + ANKLE, hip = A.set(l.a, 2.2, l.b * .9).applyMatrix4(this.S), up = Y.set(this.S.elements[4], this.S.elements[5], this.S.elements[6]);
    const out = Z.set(fx - hip.x, 0, fz - hip.z); if (out.lengthSq() < 1e-4) out.set(l.a, 0, l.b); out.addScaledVector(up, -out.dot(up)).normalize(); const side = X.crossVectors(out, up); J[n].makeBasis(side, out, up); J[n].setPosition(hip);
    const p = B.copy(hip).addScaledVector(out, .38).addScaledVector(up, .10), d = C.set(fx, fy, fz).sub(p); let L = d.length(); d.divideScalar(L || 1); L = clamp(L, L2 - L1 + .05, L1 + L2 - .02); side.addScaledVector(d, -side.dot(d)).normalize(); const w = up.crossVectors(side, d).normalize(), a = (L1 * L1 + L * L - L2 * L2) / (2 * L), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    const t = V().copy(d).multiplyScalar(a / L1).addScaledVector(w, h / L1), q = V().copy(d).multiplyScalar((L - a) / L2).addScaledVector(w, -h / L2), knee = V().copy(p).addScaledVector(t, L1), end = V().copy(knee).addScaledVector(q, L2);
    J[n + 1].makeBasis(side, t, V().crossVectors(side, t)); J[n + 1].setPosition(p); J[n + 2].makeBasis(side, q, V().crossVectors(side, q)); J[n + 2].setPosition(knee);
    const f = J[n + 3], yy = l.yaw - this.g.rotation.y, o2 = V(-Math.sin(yy), 0, -Math.cos(yy)), lift = l.t < 1 ? Math.sin(Math.PI * l.t) * .35 : l.up ? .5 : 0, u2 = V(0, Math.cos(lift), 0).addScaledVector(o2, Math.sin(lift)), o3 = V().copy(o2).multiplyScalar(Math.cos(lift)); o3.y = -Math.sin(lift); f.makeBasis(V().crossVectors(o3, u2), o3, u2); f.setPosition(end);
  }
}
GFX.Tank = Tank; GFX.tankReady = start;
}
