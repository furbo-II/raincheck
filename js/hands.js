'use strict';
// Your own arms and everything that moves on the weapon you hold: the bolt, the magazine, the pump, and the hands that work them.
// The arms are cut from the figure you chose (js/figures.js), so they always match it. Everything is in the space of the weapon: barrel to -z, grip at the origin.
{
const V = (x = 0, y = 0, z = 0) => [x, y, z], U = GFX.U, M4 = new THREE.Matrix4(), MI = new THREE.Matrix4(), T3 = new THREE.Vector3(), E3 = new THREE.Euler(), Q3 = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, sm = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// value of a list of keys [time, numbers…] at time s, easing in and out of every key
const track = (K, s) => { if (s <= K[0][0]) return K[0].slice(1); for (let i = 1; i < K.length; i++) if (s < K[i][0]) { const a = K[i - 1], b = K[i], u = sm((s - a[0]) / (b[0] - a[0])); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * u); } return K[K.length - 1].slice(1); };
const fall = (t, d) => [d[0] * t, d[1] * t - 4.2 * t * t, d[2] * t]; // something let go of
let F = null, mats = null, mesh = null, skin = -1, body = null, from = null, made = new Map();
// ---------- how a hand can lie: [direction of the fingers, direction of the palm]
let G = null; const grips = () => G ||= { R: F.GR, L: F.GL, V: F.GV, mag: F.hq([.25, -.05, -1], [1, .10, .15]), pull: F.hq([.70, -.05, -.70], [.35, -.92, .10]), cup: F.hq([.45, .10, -.88], [.12, .98, .10]), top: F.hq([.55, -.25, -.80], [.45, -.88, 0]), thrown: F.hq([.10, -.30, -.95], [.30, -.90, .28]), bolt: F.hq([-.45, -.12, -.88], [-.55, -.82, 0]) };
// ---------- what happens over a reload, in seconds. The sounds in js/audio.js run on the same times
const HOLD = w => { const h = F.HOLD[w]; return [h[0], h[1] - .012, h[2]]; }, OFF = [-.15, -.50, .12];
const RELOAD = [
  { // rifle: magazine drops .06, new one in .62, handle back 1.02, let go 1.24
    L: h => [[0, ...h, 'L'], [.26, ...OFF, 'mag'], [.36, -.12, -.44, .02, 'mag'], [.54, -.008, -.165, -.128, 'mag'], [.62, -.008, -.120, -.130, 'mag'], [.72, -.008, -.122, -.130, 'mag'], [.95, -.052, .078, -.216, 'pull'], [1.02, -.050, .074, -.214, 'pull'], [1.12, -.050, .074, -.158, 'pull'], [1.22, -.054, .080, -.156, 'pull'], [1.42, ...h, 'L']],
    mag: s => s < .06 ? null : s < .34 ? fall(s - .06, [0, -.5, .05]) : s < .62 ? 'L' : null, seat: [-.008, -.120, -.130], slide: [[1.02, 0], [1.12, .055], [1.24, .055], [1.27, 0]], bump: [[.06, -.4], [.62, 1.2], [1.12, -.7], [1.25, 1.0]] },
  { // shells .30 .62 .94, pump back 1.2, forward 1.42
    L: h => [[0, ...h, 'L'], ...[.30, .62, .94].flatMap((t, i) => [[t - (i ? .17 : .14), -.05, -.20, i ? .06 : .02, 'cup'], [t - .03, -.006, -.082, -.085, 'cup'], [t + .02, -.004, -.066, -.105, 'cup']]), [1.14, ...h, 'L'], [1.20, ...h, 'L'], [1.28, h[0], h[1], h[2] + .085, 'L'], [1.42, h[0], h[1], h[2] + .085, 'L'], [1.50, ...h, 'L']],
    shell: s => [.30, .62, .94].some((t, i) => s > t - (i ? .19 : .16) && s < t + .01), slide: [[1.20, 0], [1.28, .085], [1.42, .085], [1.50, 0]], bump: [[.30, .5], [.62, .5], [.94, .5], [1.22, -.8], [1.44, 1.2]] },
  { // bolt up .05 and back .3, magazine in .85, bolt forward 1.4, locked 1.68
    L: h => [[0, ...h, 'L'], [.42, ...h, 'L'], [.58, -.03, -.16, -.10, 'cup'], [.66, ...OFF, 'cup'], [.80, -.004, -.150, -.110, 'cup'], [.85, -.002, -.098, -.110, 'cup'], [1.0, -.002, -.100, -.110, 'cup'], [1.3, ...h, 'L']],
    R: g => [[0, ...g, 'R'], [.24, .090, .050, .066, 'bolt'], [.30, .090, .058, .070, 'bolt'], [.40, .088, .064, .122, 'bolt'], [.62, ...g, 'R'], [1.16, ...g, 'R'], [1.36, .088, .064, .122, 'bolt'], [1.50, .090, .058, .070, 'bolt'], [1.68, .090, .044, .066, 'bolt'], [1.92, ...g, 'R']],
    mag: s => s < .50 ? null : s < .72 ? fall(s - .50, [0, -.4, 0]) : s < .85 ? 'L' : null, seat: [-.002, -.098, -.110], slide: [[.30, 0], [.40, .058], [1.40, .058], [1.50, 0]], turn: [[.20, 0], [.30, .7], [1.56, .7], [1.68, 0]], bump: [[.38, -.8], [.85, 1.0], [1.44, 1.2], [1.66, .4]] },
  { // breech open .05, cell in .7, shut 1.35
    L: h => [[0, ...h, 'V'], [.30, -.24, -.30, .05, 'top'], [.40, -.20, .02, .05, 'top'], [.62, -.030, .200, -.040, 'top'], [.70, -.026, .150, -.040, 'top'], [.95, -.030, .152, -.040, 'top'], [1.20, -.045, .180, -.040, 'top'], [1.35, -.026, .136, -.040, 'top'], [1.46, -.030, .150, -.040, 'top'], [1.80, ...h, 'V']],
    cell: s => s < .05 ? null : s < .36 ? fallUp(s - .05) : s < .70 ? 'L' : s < 1.35 ? [0, .018 * (1 - sm((s - 1.25) / .1)), 0] : null, seat: [-.026, .132, -.040], bump: [[.06, -.6], [.70, .9], [1.35, 1.3]] }
];
const fallUp = t => [-.9 * t, 1.5 * t - 4.6 * t * t, .35 * t]; // the empty cell jumps out to the left
GFX.reloadBumps = RELOAD.map(r => r.bump);
// after a shot: the pump goes back .30 s later and forward .17 s after that, the bolt .42 and .3
const CYCLE = [null, { back: [[.28, 0], [.34, .085], [.45, .085], [.52, 0]] }, { back: [[.44, 0], [.52, .058], [.70, .058], [.79, 0]], turn: [[.36, 0], [.43, .7], [.80, .7], [.88, 0]], R: g => [[.10, ...g, 'R'], [.34, .090, .044, .066, 'bolt'], [.43, .090, .058, .070, 'bolt'], [.52, .088, .064, .122, 'bolt'], [.70, .088, .064, .122, 'bolt'], [.79, .090, .058, .070, 'bolt'], [.88, .090, .044, .066, 'bolt'], [1.12, ...g, 'R']] }, null];
// a grenade leaves the left hand at once, so the arm is already stretched out and swings down at the side.
// Never further than the arm is long, or its cut end at the shoulder comes into the picture
const TOSS = (h, g) => [[0, -.42, .11, .04, 'thrown'], [.07, -.33, .10, -.07, 'thrown'], [.26, -.36, -.14, 0, 'thrown'], [.38, -.38, -.25, .14, 'mag'], [.62, ...h, g]];
// a list of hand poses at time s: place and turn
const reach = (K, s, out) => { let i = 1; while (i < K.length - 1 && s >= K[i][0]) i++; const a = K[i - 1], b = K[i], u = sm((s - a[0]) / (b[0] - a[0])); for (let k = 0; k < 3; k++) out.p[k] = a[k + 1] + (b[k + 1] - a[k + 1]) * u; F.ql(out.q, G[a[4]], G[b[4]], u); return out; };
const HL = { p: V(), q: [0, 0, 0, 1] }, HR = { p: V(), q: [0, 0, 0, 1] };

// ---------- the arms: every triangle of the figure that hangs on an arm bone
const ARM = 'clavL,upperL,foreL,handL,twForeL,twUpL,clavR,upperR,foreR,handR,twForeR,twUpR'.split(',').slice(0);
const armGeo = look => {
  const src = F.model(look)[0]; let g = made.get(src); if (from) from.held = false; from = src; src.held = true; if (g) return g; const B = F.B, on = new Set(ARM.filter(n => !n.startsWith('clav')).map(n => B[n])), bi = src.getAttribute('aB').array, bw = src.getAttribute('aW').array, ix = src.index.array, keep = [], arm = v => { let s = 0; for (let k = 0; k < 4; k++) if (on.has(bi[v * 4 + k])) s += bw[v * 4 + k]; return s > 150; };
  for (let i = 0; i < ix.length; i += 3) if (arm(ix[i]) && arm(ix[i + 1]) && arm(ix[i + 2])) keep.push(ix[i], ix[i + 1], ix[i + 2]);
  g = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(src.attributes)) g.setAttribute(k, a); g.setIndex(keep); made.set(src, g); const mine = g; src.gone = () => { made.delete(src); mine.dispose(); }; return g;
};
const near = FS => FS.replaceAll('uCam-vW', '-vW').replace('textureLod(uEnv,R,', 'textureLod(uEnv,uRot*R,').replaceAll('dyn(vW,n)', 'vec3(0.)').replace('L*=1.05+.55*smoothstep(6.,20.,dist);', 'L=L*1.8+.04; L/=1.+1.1*max(L.r,max(L.g,L.b)); al=min(al,vec3(.34));').replace('c=mix(c,fogIt(c,vW),.5);', '').replace('uniform vec4 uEdge;', 'uniform vec4 uEdge; uniform mat3 uRot;');
GFX.nearFS = near; GFX.handMat = () => new THREE.ShaderMaterial({ uniforms: {}, vertexShader: GFX.COMMON + GFX.FIG.VS, fragmentShader: GFX.COMMON + near(GFX.FIG.FS) }); // only to have the shader translated early
const setup = (group, vm) => {
  F = GFX.FIG; grips(); const u = Object.assign(F.uniforms(), F.pictures, U); u.uRot = vm.uniforms.uRot; u.uA = vm.uniforms.uA; u.uFeet.value = -99;
  // same surface as the figures, but seen from the eye: no fog, no passing lamps, the reflection turned with the view
  const fsv = near(F.FS);
  const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: GFX.COMMON + F.VS, fragmentShader: GFX.COMMON + fsv }); mesh = new THREE.Mesh(new THREE.BufferGeometry(), m); mesh.frustumCulled = false; group.add(mesh); mats = m;
  body = Object.create(GFX.Robot.prototype); body.Q = Array.from({ length: F.bind.length }, () => [0, 0, 0, 1]); body.P = Array.from({ length: F.bind.length }, () => V()); body.G = { q: [0, 0, 0, 1], p: V() };
};
// puts the shoulders where they are below the eye, no further from the hand than the arm is long, and lets the elbow hang
const shoulder = (s, at) => { const L = F.REST.limb['upper' + s], up = body.P[L.a], a = (L.l1 + L.l2) * .93, c = body.P[F.B['clav' + s]]; T3.set(s === 'R' ? .20 : -.23, -.36, s === 'R' ? .16 : .02).applyMatrix4(MI); const d = [T3.x - at[0], T3.y - at[1], T3.z - at[2]], l = Math.hypot(...d), k = Math.min(1, a / l); for (let i = 0; i < 3; i++) up[i] = c[i] = at[i] + d[i] * k; };
const bones = () => { const A = mats.uniforms.uB.value, { Q, P } = body; for (let i = 0; i < Q.length; i++) { const [a, b, c, d] = Q[i], r = F.bind[i], p = P[i], o = i * 12, m0 = 1 - 2 * (b * b + c * c), m1 = 2 * (a * b - c * d), m2 = 2 * (a * c + b * d), m4 = 2 * (a * b + c * d), m5 = 1 - 2 * (a * a + c * c), m6 = 2 * (b * c - a * d), m8 = 2 * (a * c - b * d), m9 = 2 * (b * c + a * d), m10 = 1 - 2 * (a * a + b * b); A[o] = m0; A[o + 1] = m1; A[o + 2] = m2; A[o + 3] = p[0] - m0 * r[0] - m1 * r[1] - m2 * r[2]; A[o + 4] = m4; A[o + 5] = m5; A[o + 6] = m6; A[o + 7] = p[1] - m4 * r[0] - m5 * r[1] - m6 * r[2]; A[o + 8] = m8; A[o + 9] = m9; A[o + 10] = m10; A[o + 11] = p[2] - m8 * r[0] - m9 * r[1] - m10 * r[2]; } };

// group: what the weapon and the arms hang on; vm: the weapon's material; o: { look, rel: seconds into a reload or -1, shot: seconds since the last shot, kick, t }
GFX.gunPose = (group, vm, w, o) => {
  if (!mesh) setup(group, vm); if (skin !== o.look) { skin = o.look; mesh.geometry = armGeo(o.look); F.wears(o.look).o.d.forEach((d, i) => mats.uniforms.uDye.value[i].set(...d)); mats.uniforms.uTint.value.set(...GFX.COLORS[o.col % 8]); }
  const P = vm.uniforms.uP.value; for (let i = 0; i < 8; i++) P[i].identity(); P[6].makeScale(0, 0, 0); const R = RELOAD[w], s = o.rel, on = s >= 0, C = CYCLE[w], k = Math.min(1, o.kick), h = HOLD(w), g = [0, -.070, .024];
  // the hands
  if (on) reach(R.L(h), s, HL); else { HL.p.splice(0, 3, ...h); HL.q.splice(0, 4, ...G[w === 3 ? 'V' : 'L']); }
  if (!on && o.toss < .62) reach(TOSS(h, w === 3 ? 'V' : 'L'), o.toss, HL); HR.p.splice(0, 3, ...g); HR.q.splice(0, 4, ...G.R); if (on && R.R) reach(R.R(g), s, HR); else if (!on && C?.R && o.shot < 1.12) reach(C.R(g), o.shot, HR);
  // bolt, pump and handle
  let z = on ? (R.slide ? track(R.slide, s)[0] : 0) : C ? track(C.back, o.shot)[0] : k * .045; if (w === 1 && !on) HL.p[2] += z; const turn = on && R.turn ? track(R.turn, s)[0] : !on && C?.turn ? track(C.turn, o.shot)[0] : 0;
  P[1].makeTranslation(0, 0, z); if (turn) { P[1].makeTranslation(0, .040, z).multiply(M4.makeRotationZ(turn)).multiply(M4.makeTranslation(0, -.040, 0)); }
  // magazine or cell: in place, falling, or in the hand
  const held = (v, i) => { if (!v) return; const d = v === 'L' ? [HL.p[0] - R.seat[0], HL.p[1] - R.seat[1], HL.p[2] - R.seat[2]] : v; P[i].makeTranslation(...d); if (v !== 'L') { const c = i === 2 ? [0, -.08, -.12] : [0, .10, -.04]; P[i].multiply(M4.makeTranslation(...c)).multiply(M4.makeRotationFromEuler(E3.set(d[1] * (i === 2 ? .8 : 0), 0, i === 2 ? 0 : d[0] * -4))).multiply(M4.makeTranslation(-c[0], -c[1], -c[2])); } };
  if (on && R.mag) held(R.mag(s), 2); if (w === 3) { if (on) held(R.cell(s), 4); P[4].multiply(M4.makeTranslation(0, .1, 0)).multiply(M4.makeRotationZ(o.t * (2 + k * 14))).multiply(M4.makeTranslation(0, -.1, 0)); }
  if (on && R.shell && R.shell(s)) P[6].makeTranslation(HL.p[0] + .004, HL.p[1] + .046, HL.p[2] - .040);
  // the arms
  group.updateMatrix(); MI.copy(group.matrix).invert(); for (const [sd, H, pole] of [['R', HR, [.75, -.66, .10]], ['L', HL, [-.62, -.78, .10]]]) { shoulder(sd, H.p); T3.set(...pole).transformDirection(MI); body.hand(sd, H.q, H.p, [T3.x, T3.y, T3.z]); } bones();
};
}
