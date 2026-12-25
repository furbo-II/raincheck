'use strict';
// The spider tank. Once per match it sneaks in under optical camouflage and hunts everybody for about a minute.
// Every attack is announced: a laser before the guns, rings on the ground before rockets, jumps and stomps.
// Armour takes most of the damage. The lenses in front are always weak, and after a volley of rockets the cooling flaps at the back stand open: that is the moment.
// Damage gives points right away, so everybody who helps gets something out of it. The room calls these hooks; js/boss.js draws it.
(root => {
const { MAP, SIM, NAV, BREAKS } = root, { DT } = SIM;
const ID = 99, STAY = 80, WARN = 6, SPEED = 3.6, PER = 75, LAST = 12, MOST = 8; // seconds it fights, seconds it sneaks in, metres a second, damage for one point, points for the last hit and for the most damage
const HP = n => 1500 + 420 * n; // strength for n players
const GUN = { lock: 1.1, len: 1.7, cd: .09, dmg: 8, spread: .024, turn: .92, range: 60 }, ROCKET = { n: 7, up: .75, first: 1.4, gap: .16, r: 3.4, dmg: 60, knock: 8, open: 3.8 };
const LEAP = { wait: .9, r: 5.4, dmg: 64, knock: 9, near: 6, far: 17 }, STOMP = { wait: .65, r: 4.4, dmg: 40, knock: 8 }, END = { r: 8, dmg: 120, direct: 0, knock: 14 };
const A = { WALK: 0, LOCK: 1, GUN: 2, RAISE: 3, OPEN: 4, CROUCH: 5, AIR: 6, REST: 7, STOMP: 8 }, ST = { COME: 1, FIGHT: 2, DOWN: 3, LEAVE: 4 };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; }, damp = (a, b, k) => a + (b - a) * (1 - Math.exp(-k * DT)), rnd = (a, b) => a + Math.random() * (b - a);

// ---------- its body, in metres, facing -z, feet at y 0. The model in js/tank.js is built to these numbers
const HULL = [-1.15, 1.8, -1.6, 1.15, 3, 1.2], POD = [-.8, 2.2, 1.1, .8, 3.5, 2.3], LENS = [0, 2.1, -1.7, .42], LEGS = [];
for (const x of [-1, 1]) for (const z of [-1, 1]) LEGS.push([[x, 2.2, z * .9], [x * 2, 2.75, z * 1.75]], [[x * 2, 2.75, z * 1.75], [x * 2.2, 0, z * 2]]);
const PART = { HULL: 0, LENS: 1, POD: 2, LEG: 3 }, worth = (part, open) => part === 1 ? 1.5 : part === 2 ? open ? 3 : .5 : part === 3 ? .35 : .5;
const slab = (B, ox, oy, oz, dx, dy, dz) => { const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9), a = (B[0] - ox) * ix, b = (B[3] - ox) * ix, c = (B[1] - oy) * iy, d = (B[4] - oy) * iy, e = (B[2] - oz) * iz, f = (B[5] - oz) * iz, lo = Math.max(Math.min(a, b), Math.min(c, d), Math.min(e, f)), hi = Math.min(Math.max(a, b), Math.max(c, d), Math.max(e, f)); return hi >= Math.max(lo, 0) ? Math.max(lo, 0) : -1; };
const rod = (p, q, r, ox, oy, oz, dx, dy, dz) => { const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], wx = ox - p[0], wy = oy - p[1], wz = oz - p[2], B = dx * ux + dy * uy + dz * uz, C = ux * ux + uy * uy + uz * uz, D = dx * wx + dy * wy + dz * wz, E = ux * wx + uy * wy + uz * wz, k = C - B * B, s = clamp(k > 1e-6 ? (E - B * D) / k : 0, 0, 1), t = s * B - D; return t > 0 && Math.hypot(wx + dx * t - ux * s, wy + dy * t - uy * s, wz + dz * t - uz * s) < r ? t - r * .7 : -1; };
// a shot against the tank b = { x, y, z, a }: null, or how far away it hits and which part
const ray = (b, ox, oy, oz, dx, dy, dz, max) => {
  const X = ox - b.x, Z = oz - b.z, c = Math.cos(b.a), s = Math.sin(b.a), x = X * c - Z * s, z = X * s + Z * c, y = oy - b.y, u = dx * c - dz * s, w = dx * s + dz * c;
  { const h = y - 2, t = -(x * u + h * dy + z * w); if (Math.hypot(x + u * Math.max(t, 0), h + dy * Math.max(t, 0), z + w * Math.max(t, 0)) > 3.6) return null; } // nowhere near
  let best = null; const hit = (t, part) => { if (t >= 0 && t < max && (!best || t < best.t)) best = { t, part }; };
  { const a = x - LENS[0], h = y - LENS[1], e = z - LENS[2], B = a * u + h * dy + e * w, q = B * B - (a * a + h * h + e * e - LENS[3] * LENS[3]); if (q > 0) hit(-B - Math.sqrt(q), 1); }
  hit(slab(HULL, x, y, z, u, dy, w), 0); hit(slab(POD, x, y, z, u, dy, w), 2); for (const [p, q] of LEGS) hit(rod(p, q, .22, x, y, z, u, dy, w), 3); return best;
};
const local = (b, x, y, z) => { const c = Math.cos(b.a), s = Math.sin(b.a); return [b.x + x * c + z * s, b.y + y, b.z - x * s + z * c]; };
const gap = (B, x, y, z) => Math.hypot(Math.max(B[0] - x, 0, x - B[3]), Math.max(B[1] - y, 0, y - B[4]), Math.max(B[2] - z, 0, z - B[5]));

// ---------- where it can walk: the spots of the bots' network with room for its body and ground under most of its feet, and the jumps between separate groups of them
const store = new Map();
const ways = () => {
  let W = store.get(MAP.id); if (W) return W; const S = MAP.solid.filter(b => !b.dyn), all = [], of = new Map(), cell = new Map(), key = (x, z) => Math.floor(x) * 1000 + Math.floor(z);
  const near = new Map(); for (const b of S) for (let i = Math.floor((b.x0 - 1.3) / 4); i <= Math.floor((b.x1 + 1.3) / 4); i++) for (let k = Math.floor((b.z0 - 1.3) / 4); k <= Math.floor((b.z1 + 1.3) / 4); k++) { const q = i * 1000 + k; near.has(q) ? near.get(q).push(b) : near.set(q, [b]); }
  const inside = (x, y, z, w, h) => { for (const b of near.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)) || []) if (x + w > b.x0 && x - w < b.x1 && z + w > b.z0 && z - w < b.z1 && y + h > b.y0 && y < b.y1) return true; return false; };
  const under = (x, y, z) => { if (!MAP.pit && y < 1.8) return true; for (const b of near.get(Math.floor(x / 4) * 1000 + Math.floor(z / 4)) || []) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 < y + 1.7 && b.y1 > y - 1.9) return true; return !!SIM.onRamp(x, z); };
  for (const n of NAV.reach) { if (inside(n.x, n.y + 1.85, n.z, 1.2, 1.65)) continue; let f = 0; for (const [a, b] of [[1.6, 1.6], [-1.6, 1.6], [1.6, -1.6], [-1.6, -1.6]]) if (under(n.x + a, n.y, n.z + b)) f++; if (f < 3) continue; const w = { x: n.x, y: n.y, z: n.z, l: [], c: -1, v: 0, p: null }; of.set(n, w); all.push(w); const k = key(n.x, n.z); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(w); }
  for (const [n, w] of of) for (const [m, , k] of n.l) { const q = of.get(m); if (q && k < 3 && Math.abs(m.y - n.y) <= 1.4) { if (!w.l.includes(q)) w.l.push(q); if (!q.l.includes(w)) q.l.push(w); } }
  let groups = []; for (const w of all) if (w.c < 0) { const c = groups.length, g = [w]; w.c = c; for (let i = 0; i < g.length; i++) for (const m of g[i].l) if (m.c < 0) { m.c = c; g.push(m); } groups.push(g); }
  W = { all, cell, key, groups, jumps: groups.map(() => []), stamp: 0 };
  // free arc for the body
  W.arc = (a, b) => { const d = Math.hypot(b.x - a.x, b.z - a.z), dy = b.y - a.y; for (const h of [2 + d * .16, 1 + d * .08, .5]) { let ok = h > Math.abs(dy) * .3; for (let i = 1; i < 10 && ok; i++) { const u = i / 10; if (inside(a.x + (b.x - a.x) * u, a.y + dy * u + 4 * h * u * (1 - u) + 1.5, a.z + (b.z - a.z) * u, 1, 1.5)) ok = false; } if (ok) return h; } return 0; }; // how high to jump, 0 if something is always in the way
  const big = groups.map((g, i) => [g.length < 24 ? [] : g.filter(w => w.l.length < 8), i]).filter(q => q[0].length); // from edge to edge. tiny islands are not worth a visit
  for (const [g, i] of big) for (const [h, j] of big) if (i < j) { const l = []; for (const a of g) for (const b of h) { const d = Math.hypot(a.x - b.x, a.z - b.z); if (d > 4 && d < 13 && Math.abs(a.y - b.y) < 4.6) l.push([d + Math.abs(a.y - b.y), a, b]); } l.sort((a, b) => a[0] - b[0]); let n = 0; for (const [, a, b] of l.slice(0, 160)) { if (n > 3) break; if (W.jumps[i].some(q => q.to.c === j && Math.hypot(q.from.x - a.x, q.from.z - a.z) < 4) || !W.arc(a, b) || !W.arc(b, a)) continue; W.jumps[i].push({ from: a, to: b }); W.jumps[j].push({ from: b, to: a }); n++; } }
  W.near = (x, y, z, c = -1, R = 9) => { let best = null, bd = 1e9; const i = Math.floor(x), k = Math.floor(z); for (let r = 0; r <= R && (!best || r < 2); r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue; for (const w of cell.get((i + a) * 1000 + k + b) || []) { if (c >= 0 ? w.c !== c : groups[w.c].length < 24) continue; const d = Math.hypot(w.x - x, w.z - z) + Math.abs(w.y - y) * 1.5; if (d < bd) { bd = d; best = w; } } } return best; };
  W.at = (x, y, z) => { let best = null, bd = 1.6; for (const w of cell.get(key(x, z)) || []) { const d = Math.abs(w.y - y); if (d < bd) { bd = d; best = w; } } return best; };
  // steps from a to b inside one group
  W.path = (a, b) => { const v = ++W.stamp, q = [b]; b.v = v; b.p = null; for (let i = 0; i < q.length; i++) { const n = q[i]; if (n === a) { const out = []; for (let m = n; m; m = m.p) out.push(m); return out; } for (const m of n.l) if (m.v !== v) { m.v = v; m.p = n; q.push(m); } } return null; };
  // the next jump on the way to another group
  W.hop = (c, to, x, z) => { const from = new Map([[c, -1]]), q = [c]; for (let i = 0; i < q.length && !from.has(to); i++) for (const j of W.jumps[q[i]]) if (!from.has(j.to.c)) { from.set(j.to.c, q[i]); q.push(j.to.c); } if (!from.has(to)) return null; let n = to; while (from.get(n) !== c) n = from.get(n); let best = null, bd = 1e9; for (const j of W.jumps[c]) if (j.to.c === n) { const d = Math.hypot(j.from.x - x, j.from.z - z); if (d < bd) { bd = d; best = j; } } return best; };
  store.set(MAP.id, W); return W;
};
const straight = (W, b, n) => { const d = Math.hypot(n.x - b.x, n.z - b.z), m = Math.ceil(d / .5); let y = b.gy; for (let i = 1; i < m; i++) { const w = W.at(b.x + (n.x - b.x) * i / m, y, b.z + (n.z - b.z) * i / m); if (!w) return false; y = w.y; } return true; };

// ---------- a match with it
const say = (r, e, o = {}) => r.all({ k: 'boss', e, ...o }), f2 = v => Math.round(v * 100) / 100;
const reset = r => { r.boss = null; r.bossed = r.o.boss ? 0 : 1; if (r.o.boss) ways(); };
const centre = r => { if (r.core) return r.core; const z = root.ZONES[r.zi]; return { x: (z.x0 + z.x1) / 2, y: Math.max(0, z.y0), z: (z.z0 + z.z1) / 2 }; };
const due = r => { if (r.bossed || r.left < 40) return false; if (r.o.bossNow) return r.t > 1; if (r.left < r.o.time * .55) return true; if (r.core) return Math.max(...r.core.g) > 1; const s = [...r.pl.values()]; return r.o.teams ? Math.max(...[0, 1].map(t => s.filter(p => p.team === t).reduce((a, p) => a + p.score, 0))) > r.o.goal * 1.6 : Math.max(0, ...s.map(p => p.score)) > r.o.goal * .4; };
const come = r => {
  const W = ways(), z = centre(r); let best = null, bs = -1e9;
  for (let i = 0; i < 90; i++) { const w = W.all[Math.floor(Math.random() * W.all.length)]; if (W.groups[w.c].length < 24) continue; let d = 40; for (const p of r.pl.values()) if (p.hp > 0) { let e = Math.hypot(p.s.x - w.x, p.s.z - w.z); if (e < 45 && SIM.los(p.s.x, p.s.y + 1.6, p.s.z, w.x, w.y + 2.4, w.z)) e *= .5; d = Math.min(d, e); } const v = Math.min(d, 18) * 1.5 - Math.abs(Math.hypot(w.x - z.x, w.z - z.z) - 22) * .5; if (v > bs) { bs = v; best = w; } }
  if (!best) { r.bossed = 1; return; } r.bossed = 1; const max = HP(r.pl.size), a = Math.atan2(best.x - z.x, best.z - z.z);
  r.boss = { st: ST.COME, t: WARN, x: best.x, y: best.y, gy: best.y, z: best.z, a, ta: a, tp: 0, vx: 0, vz: 0, hp: max, max, act: A.WALK, at: 0, cool: 1.2, vent: 0, charge: 0, air: 0, cloak: .94, tgt: 0, see: 0, think: 0, mad: new Map(), dmg: new Map(), hist: [], shells: [], rings: [], way: null, wi: 0, re: 0, since: {}, n: 0, stuck: 0, body: { id: ID, hp: 1, prot: 0, inz: 0, bot: 1, boss: 1, s: { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, load: 0 } } };
  say(r, 'come', { x: f2(best.x), y: f2(best.y), z: f2(best.z) });
};
const ring = (r, b, x, y, z, R, t) => { b.rings.push({ x, y, z, r: R, t }); say(r, 'ring', { x: f2(x), y: f2(y), z: f2(z), r: R, t: f2(t) }); };
const alive = (r, id) => { const p = r.pl.get(id); return p && p.hp > 0 ? p : null; };
const sees = (b, p) => SIM.los(b.x, b.y + 2.4, b.z, p.s.x, p.s.y + 1.5, p.s.z) || SIM.los(b.x, b.y + 2.4, b.z, p.s.x, p.s.y + .8, p.s.z);

// whom it is after: whoever is close, in sight and hurting it
const look = (r, b) => {
  if ((b.think -= DT) > 0) return; b.think = .3; for (const [id, v] of b.mad) b.mad.set(id, v * .93); let best = null, bv = 1e9;
  for (const p of r.pl.values()) if (p.hp > 0 && p.prot <= 0) { const d = Math.hypot(p.s.x - b.x, p.s.z - b.z) + Math.abs(p.s.y - b.y); if (d > 60) continue; const s = sees(b, p), v = d - Math.min(22, (b.mad.get(p.id) || 0) * .05) + (s ? 0 : 22) - (b.tgt === p.id ? 7 : 0); if (v < bv) { bv = v; best = p; b.see = s ? 1 : 0; } }
  b.tgt = best ? best.id : 0; if (best && b.see) b.last = { x: best.s.x, y: best.s.y, z: best.s.z };
};
// a new place to go: within reach of the target and in sight of it, otherwise towards the place everybody fights over
const plan = (r, b, W) => {
  const p = alive(r, b.tgt), here = W.at(b.x, b.gy, b.z) || W.near(b.x, b.gy, b.z); if (!here) return; b.re = r.t + rnd(1.1, 1.8); let goal = null;
  if (p) { let bs = 1e9; for (let i = 0; i < 14; i++) { const a = rnd(0, 6.283), d = rnd(7, 15), w = W.near(p.s.x + Math.cos(a) * d, p.s.y, p.s.z + Math.sin(a) * d, -1, 2); if (!w) continue; const v = Math.abs(Math.hypot(w.x - b.x, w.z - b.z) - 6) + (w.c === here.c ? 0 : 14) + (SIM.los(w.x, w.y + 2.4, w.z, p.s.x, p.s.y + 1.4, p.s.z) ? 0 : 25); if (v < bs) { bs = v; goal = w; } } }
  if (!goal) { const z = centre(r); goal = W.near(z.x + rnd(-4, 4), z.y, z.z + rnd(-4, 4), -1, 12); } if (!goal) return; b.jump = null;
  if (goal.c !== here.c) { const j = W.hop(here.c, goal.c, b.x, b.z); if (!j) return; b.jump = j; goal = j.from; } b.way = W.path(here, goal); b.wi = 1;
};
const walk = (r, b, W, speed) => {
  if (r.t > b.re || !b.way) plan(r, b, W); let dx = 0, dz = 0, w = b.way;
  if (w) { while (b.wi < w.length - 1 && b.wi < w.length && (Math.hypot(w[b.wi].x - b.x, w[b.wi].z - b.z) < 1 || straight(W, b, w[Math.min(b.wi + 1, w.length - 1)]))) b.wi++; const n = w[Math.min(b.wi, w.length - 1)], d = Math.hypot(n.x - b.x, n.z - b.z); if (d > .35) { dx = (n.x - b.x) / d; dz = (n.z - b.z) / d; speed *= Math.min(1, d); } else if (b.wi >= w.length - 1 && b.jump && b.st !== ST.LEAVE) { crouch(r, b, b.jump.to); return; } }
  b.vx = damp(b.vx, dx * speed, 3.2); b.vz = damp(b.vz, dz * speed, 3.2); const x = b.x + b.vx * DT, z = b.z + b.vz * DT, at = W.at(x, b.gy, z);
  if (at) { b.x = x; b.z = z; b.gy = at.y; b.stuck = 0; } else { const n = W.near(b.x, b.gy, b.z, -1, 3); b.vx *= .8; b.vz *= .8; if (n) { const d = Math.hypot(n.x - b.x, n.z - b.z) || 1; b.x += (n.x - b.x) / d * DT * 1.6; b.z += (n.z - b.z) / d * DT * 1.6; b.gy = n.y; } if ((b.stuck += DT) > .8) { b.stuck = 0; b.way = null; } }
};
// everything small and breakable in its way goes to pieces, cars it climbs over burn
const crush = (r, b) => { if (r.tick % 9) return; for (const o of MAP.brk) if (!o.st && o.k !== 'sign' && o.k !== 'lamp' && o.k !== 'drop' && Math.abs(o.x - b.x) < 5 && Math.abs(o.z - b.z) < 5 && BREAKS.dist(o, b.x, b.y + .7, b.z) < (o.k === 'car' ? .1 : 1.5)) r.crack(o, 999, 0); };
const choose = (r, b, W, p) => {
  const d = Math.hypot(p.s.x - b.x, p.s.z - b.z), dy = p.s.y - b.y, ago = k => r.t - (b.since[k] ?? -99);
  for (const q of r.pl.values()) if (q.hp > 0 && Math.hypot(q.s.x - b.x, q.s.z - b.z) < 3.3 && Math.abs(q.s.y - b.y) < 2.4 && ago('stomp') > 4) { b.act = A.STOMP; b.at = STOMP.wait; b.since.stomp = r.t; ring(r, b, b.x, b.gy, b.z, STOMP.r, STOMP.wait); return; }
  const open = !SIM.ray(p.s.x, p.s.y + 1.9, p.s.z, 0, 1, 0, 24);
  if (d > 6 && d < 42 && open && ago('rocket') > (b.n ? 11 : 0) && (b.n >= 1 || Math.random() < .4)) { b.act = A.RAISE; b.at = ROCKET.up; b.since.rocket = r.t; b.n++; return; }
  if (d > LEAP.near && d < LEAP.far && ago('leap') > 10 && b.n && Math.random() < .6) { const w = W.near(p.s.x + p.s.vx * .4, p.s.y, p.s.z + p.s.vz * .4, -1, 4); if (w && Math.hypot(w.x - b.x, w.z - b.z) > 5 && W.arc({ x: b.x, y: b.gy, z: b.z }, w)) { crouch(r, b, w); return; } }
  if (b.see && d < 48 && Math.abs(Math.atan2(dy - 1, d)) < .7) { b.act = A.LOCK; b.at = GUN.lock; b.n++; b.since.gun = r.t; if (!p.bot) r.send(p.id, { k: 'boss', e: 'lock' }); return; }
  b.cool = .35;
};
const crouch = (r, b, w) => { b.high = ways().arc({ x: b.x, y: b.gy, z: b.z }, w) || 2; b.act = A.CROUCH; b.at = LEAP.wait; b.to = w; b.since.leap = r.t; b.vx = b.vz = 0; const d = Math.hypot(w.x - b.x, w.z - b.z); b.fly = .72 + d * .036; ring(r, b, w.x, w.y, w.z, LEAP.r, LEAP.wait + b.fly); };
const launch = (r, b, p) => {
  const aims = [p, ...[...r.pl.values()].filter(q => q !== p && q.hp > 0 && Math.hypot(q.s.x - b.x, q.s.z - b.z) < 34).sort(() => Math.random() - .5).slice(0, 2)].map(q => q ? [q.s.x + q.s.vx * .7, q.s.z + q.s.vz * .7] : [b.last ? b.last.x : b.x + 8, b.last ? b.last.z : b.z]), list = [];
  for (let i = 0; i < ROCKET.n; i++) { const [X, Z] = aims[i < 3 || !aims[1] ? 0 : 1 + i % (aims.length - 1)], a = i * 2.4 + rnd(0, 1), d = i === 0 || i === 3 ? 0 : rnd(2, 4.6), x = X + Math.cos(a) * d, z = Z + Math.sin(a) * d, h = SIM.ray(x, 30, z, 0, -1, 0, 50); if (!h) continue; const t = ROCKET.first + i * ROCKET.gap, y = 30 - h.t; b.shells.push({ x, y, z, t }); b.rings.push({ x, y, z, r: ROCKET.r, t }); list.push([f2(x), f2(y), f2(z), f2(t)]); }
  say(r, 'volley', { l: list, r: ROCKET.r });
};
const shoot = (r, b) => {
  const i = b.shots = (b.shots || 0) + 1, [ox, oy, oz] = local(b, (i % 2 ? 1 : -1) * .3, 2.05, -1.9), ya = b.ta + rnd(-1, 1) * GUN.spread, pi = b.tp + rnd(-1, 1) * GUN.spread, d = [-Math.sin(ya) * Math.cos(pi), Math.sin(pi), -Math.cos(ya) * Math.cos(pi)], h = SIM.ray(ox, oy, oz, ...d, GUN.range, 1); let t = h ? h.t : GUN.range, who = null;
  for (const q of r.pl.values()) if (q.hp > 0) { const k = SIM.rayPlayer(ox, oy, oz, ...d, t, q.s.x, q.s.y, q.s.z); if (k) { t = k.t; who = q; } } for (const g of BREAKS.along(ox, oy, oz, ...d, t)) r.crack(g, 20, 0); if (!who && h && h.b.brk) r.crack(h.b.brk, 20, 0);
  say(r, 'shot', { i: i % 2, x: f2(ox + d[0] * t), y: f2(oy + d[1] * t), z: f2(oz + d[2] * t), n: who ? 1 : h ? 0 : 2 }); if (who) harm(r, who, GUN.dmg, b.x, b.z, 0, 11);
};
const harm = (r, q, d, x, z, push, w) => { if (!q.bot) d *= [.55, .8, 1][r.o.diff] || .8; r.hurt(q, null, d, 0, x, z, w, push); };
const shock = (r, b, R, dmg, knock) => {
  for (const q of r.pl.values()) if (q.hp > 0) { const d = Math.hypot(q.s.x - b.x, q.s.z - b.z); if (d > R || Math.abs(q.s.y - b.gy) > 1.9) continue; if (!q.prot) { q.s.vy += 3.4; q.s.g = 0; } harm(r, q, dmg * (1 - .65 * d / R), b.x, b.z, knock * (1 - .5 * d / R), 13); }
  for (const o of MAP.brk) if (!o.st && BREAKS.dist(o, b.x, b.gy + .5, b.z) < R * .6) r.crack(o, 130, 0, 1);
};
// what it is doing. at counts the current phase down
const act = (r, b, W) => {
  const p = alive(r, b.tgt); b.at -= DT; const open = b.act === A.OPEN || b.st === ST.DOWN; b.vent = clamp(b.vent + (open ? 3.5 : -2.5) * DT, 0, 1); let aim = 2.4, face = null; const up = b.act === A.RAISE || b.act === A.CROUCH || b.act === A.STOMP || b.act === A.LOCK; b.charge = clamp(b.charge + (up ? 1.5 : -3) * DT, 0, 1);
  if (b.act === A.WALK) { if (b.st === ST.FIGHT && (b.cool -= DT) <= 0 && p) choose(r, b, W, p); if (b.act === A.WALK) walk(r, b, W, b.st === ST.COME ? SPEED * 1.25 : SPEED); }
  else if (b.act === A.LOCK) { walk(r, b, W, 1.3); if (b.act === A.LOCK && b.at <= 0) { b.act = A.GUN; b.at = GUN.len; b.next = 0; } }
  else if (b.act === A.GUN) { aim = GUN.turn; walk(r, b, W, 1); if (b.act === A.GUN) { if (b.at <= 0) { b.act = A.WALK; b.cool = rnd(1.1, 1.9); } else if ((b.next -= DT) <= 0) { b.next += GUN.cd; shoot(r, b); } } }
  else if (b.act === A.AIR) { const u = clamp(1 - b.at / b.fly, 0, 1), h = b.high; b.x = b.from.x + (b.to.x - b.from.x) * u; b.z = b.from.z + (b.to.z - b.from.z) * u; b.y = b.from.y + (b.to.y - b.from.y) * u + 4 * h * u * (1 - u); b.air = Math.sin(u * Math.PI); if (b.at <= 0) { b.x = b.to.x; b.z = b.to.z; b.y = b.gy = b.to.y; b.air = 0; b.act = A.REST; b.at = .9; b.way = b.jump = null; say(r, 'land', { x: f2(b.x), y: f2(b.y), z: f2(b.z), r: LEAP.r }); shock(r, b, LEAP.r, LEAP.dmg, LEAP.knock); } return; }
  else { b.vx = damp(b.vx, 0, 6); b.vz = damp(b.vz, 0, 6);
    if (b.at <= 0) { if (b.act === A.RAISE) { launch(r, b, p); b.act = A.OPEN; b.at = ROCKET.open; } else if (b.act === A.OPEN) { b.act = A.WALK; b.cool = .8; }
      else if (b.act === A.CROUCH) { b.act = A.AIR; b.at = b.fly; b.from = { x: b.x, y: b.gy, z: b.z }; say(r, 'leap'); } else if (b.act === A.STOMP) { say(r, 'land', { x: f2(b.x), y: f2(b.gy), z: f2(b.z), r: STOMP.r }); shock(r, b, STOMP.r, STOMP.dmg, STOMP.knock); b.act = A.REST; b.at = .6; } else { b.act = A.WALK; b.cool = rnd(.8, 1.4); } }
    if (b.act === A.OPEN) aim = 1.1; }
  // the body follows the ground, the head follows the target, the hull slowly turns after it
  b.y = damp(b.y, b.gy, 7); const T = p && (b.see || b.act === A.GUN) ? p.s : b.last && b.st === ST.FIGHT ? b.last : null, m = aim * DT;
  if (T) { const dx = T.x - b.x, dz = T.z - b.z, d = Math.hypot(dx, dz); face = Math.atan2(-dx, -dz); b.ta = wrap(b.ta + clamp(wrap(face - b.ta), -m, m)); b.tp += clamp(clamp(Math.atan2(T.y + 1 - b.y - 2.05, Math.max(d - 1.8, 1)), -.9, .7) - b.tp, -m, m); } else if (Math.hypot(b.vx, b.vz) > .4) { face = Math.atan2(-b.vx, -b.vz); b.ta = wrap(b.ta + clamp(wrap(face - b.ta), -m, m)); b.tp = damp(b.tp, 0, 2); }
  if (face !== null) { const k = (b.act === A.OPEN ? .5 : 1.5) * DT; b.a = wrap(b.a + clamp(wrap(face - b.a), -k, k)); }
  { const o = wrap(b.ta - b.a); if (Math.abs(o) > 1.1) b.ta = wrap(b.a + clamp(o, -1.1, 1.1)); }
};
const bang = (r, s) => { say(r, 'bang', { x: f2(s.x), y: f2(s.y), z: f2(s.z) }); r.blast(s.x, s.y + .3, s.z, { r: ROCKET.r, dmg: ROCKET.dmg, direct: 0, knock: ROCKET.knock }, 0, null, 0, 12, 0); };
const step = r => {
  const b = r.boss; if (!b) { if (due(r)) come(r); return; } const W = ways(); b.t -= DT;
  for (let i = b.shells.length - 1; i >= 0; i--) if ((b.shells[i].t -= DT) <= 0) bang(r, b.shells.splice(i, 1)[0]); for (let i = b.rings.length - 1; i >= 0; i--) if ((b.rings[i].t -= DT) <= 0) b.rings.splice(i, 1); if (!r.boss) return;
  if (b.st === ST.DOWN) { b.vent = Math.min(1, b.vent + DT * 3); b.y = damp(b.y, b.gy, 7); if (b.t <= 0) { r.boss = null; say(r, 'gone', { x: f2(b.x), y: f2(b.gy), z: f2(b.z) }); r.blast(b.x, b.gy + 1.4, b.z, END, b.by, null, 0, 11, .5); } return; }
  if (b.st === ST.COME) { b.cloak = clamp(b.t / 1.3, 0, 1) * .94; if (b.t <= 0) { b.st = ST.FIGHT; b.t = STAY; say(r, 'here'); } }
  else if (b.st === ST.FIGHT && b.t <= 0 && b.act === A.WALK) { b.st = ST.LEAVE; b.t = 4; say(r, 'leave'); }
  else if (b.st === ST.LEAVE) { b.cloak = clamp((4 - b.t) / 1.5, 0, 1) * .94; if (b.t <= 0) { r.boss = null; return; } }
  look(r, b); act(r, b, W); crush(r, b); const s = b.body.s; s.x = b.x; s.y = b.y; s.z = b.z; s.vx = b.vx; s.vz = b.vz; b.hist.push({ t: r.t, x: b.x, y: b.y, z: b.z, a: b.a }); if (b.hist.length > 40) b.hist.shift();
};
// where it stood at host time t
const past = (b, t) => { const h = b.hist, n = h.length; if (!n || t >= h[n - 1].t) return b; for (let i = n - 1; i > 0; i--) if (h[i - 1].t <= t) { const u = h[i - 1], v = h[i], k = (t - u.t) / (v.t - u.t || 1); return { x: u.x + (v.x - u.x) * k, y: u.y + (v.y - u.y) * k, z: u.z + (v.z - u.z) * k, a: u.a + wrap(v.a - u.a) * k }; } return h[0]; };
// damage already weighed by part. weak: the shooter hears and sees that it was a good hit
const hurt = (r, p, d, weak, x, z) => {
  const b = r.boss; if (!b || b.st === ST.DOWN || !p || d <= 0) return; d = Math.min(d, b.hp); b.hp -= d; b.dmg.set(p.id, (b.dmg.get(p.id) || 0) + d); b.mad.set(p.id, (b.mad.get(p.id) || 0) + d); p.score += d / PER; if (b.st === ST.COME && b.t > 1.3) b.t = 1.3; // found out: it shows itself
  if (!p.bot) r.send(p.id, { k: 'hurt', id: ID, by: p.id, d: Math.round(d), head: weak ? 1 : 0, hp: Math.ceil(b.hp), sh: 0, x: f2(x), z: f2(z) }); if (b.hp > .5) return;
  if (b.act === A.AIR) b.gy = b.to.y; b.st = ST.DOWN; b.t = 2.4; b.act = A.WALK; b.air = 0; b.by = p.id; b.shells.length = b.rings.length = 0; b.vx = b.vz = 0; const top = [...b.dmg].sort((a, c) => c[1] - a[1])[0][0], T = r.pl.get(top); p.score += LAST; if (T) T.score += MOST; say(r, 'down', { by: p.id, top, l: LAST, m: MOST });
};
// an explosion next to it. part of the open flaps if it is close to them
const blast = (r, own, x, y, z, P, over) => { const b = r.boss; if (!b || !own || b.st === ST.DOWN) return; const X = x - b.x, Z = z - b.z, c = Math.cos(b.a), s = Math.sin(b.a), u = X * c - Z * s, w = X * s + Z * c, h = y - b.y, a = gap(HULL, u, h, w), e = gap(POD, u, h, w), d = Math.min(a, e); if (d > P.r) return; const pod = b.vent > .5 && e < P.r * .55; hurt(r, own, P.dmg * (1 - Math.max(0, d - .6) / P.r * .8) * (over ? 2 : 1) * (pod ? 1.8 : .6), pod, x, z); };
// what a bot should aim at from where it stands
const aim = (b, s) => { const X = s.x - b.x, Z = s.z - b.z, front = (-Math.sin(b.a) * X - Math.cos(b.a) * Z) / (Math.hypot(X, Z) || 1), [x, y, z] = b.vent > .5 && front < .5 ? local(b, 0, 2.9, 1.9) : front > .35 ? local(b, 0, 2.1, -1.7) : local(b, 0, 2.4, 0); return { x, y, z }; };
const pack = b => ({ st: b.st, act: b.act, x: b.x, y: b.y, z: b.z, a: b.a, ta: b.ta, tp: b.tp, hp: Math.max(0, b.hp / b.max), vent: b.vent, charge: b.charge, air: b.air, cloak: b.cloak, tgt: b.tgt });
root.BOSS = { ID, A, ST, PART, HULL, POD, LENS, LEGS, WARN, STAY, worth, ray, local, ways, reset, step, come, past, hurt, blast, aim, pack };
})(typeof globalThis !== 'undefined' ? globalThis : self);
