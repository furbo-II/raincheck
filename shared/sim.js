'use strict';
// Movement, collision, weapons and rays. The host and every client run exactly this code.
(root => {
const MAP = root.MAP, DT = 1 / 60;
const K = { F: 1, B: 2, L: 4, R: 8, JUMP: 16, FIRE: 32, DASH: 64, ZOOM: 128, RELOAD: 256, NADE: 512 };
const HW = .36, HT = 1.8, EYE = 1.62, STEP = .5, GRAV = 24;

// ---- weapons. dmg per pellet, cd seconds between shots, kick = view recoil in radians
const WEAPONS = [
  { id: 'pulse', name: 'Pulse rifle', auto: 1, dmg: 13, head: 1.6, pellets: 1, cd: .105, mag: 30, reload: 1.45, spread: .009, bloom: .0032, bloomMax: .034, range: 120, fall: [28, 60, .6], kick: .0075, zoom: 1.45, push: 0 },
  { id: 'scatter', name: 'Scattergun', auto: 0, dmg: 10, head: 1.3, pellets: 10, cd: .78, mag: 6, reload: 1.7, spread: .062, bloom: 0, bloomMax: 0, range: 50, fall: [7, 24, .15], kick: .045, zoom: 1.2, push: 2.2 },
  { id: 'rail', name: 'Railgun', auto: 0, dmg: 80, head: 1.6, pellets: 1, cd: 1.25, mag: 4, reload: 2.0, spread: 0, bloom: 0, bloomMax: 0, range: 200, pierce: 1, kick: .05, zoom: 3, push: 3 },
  { id: 'plasma', name: 'Plasma launcher', auto: 0, dmg: 84, head: 1, pellets: 0, cd: .82, mag: 4, reload: 1.9, spread: 0, bloom: 0, bloomMax: 0, range: 0, proj: { v: 34, g: 7, r: 4.2, life: 3, direct: 12, knock: 13.5 }, kick: .035, zoom: 1.25, push: 1.5 }
];
const SWITCH = .32;
const NADE = { cd: 9, fuse: 1.7, v: 17, up: 3.6, g: 19, r: 5.6, dmg: 105, knock: 12 };

// ---- broad phase
const CELL = 4, GX = 24, GZ = 20, OX = -48, OZ = -40, grid = Array.from({ length: GX * GZ }, () => []);
const remap = () => { for (const c of grid) c.length = 0; MAP.solid.forEach(b => { for (let i = Math.max(0, Math.floor((b.x0 - .5 - OX) / CELL)); i <= Math.min(GX - 1, Math.floor((b.x1 + .5 - OX) / CELL)); i++) for (let k = Math.max(0, Math.floor((b.z0 - .5 - OZ) / CELL)); k <= Math.min(GZ - 1, Math.floor((b.z1 + .5 - OZ) / CELL)); k++) grid[k * GX + i].push(b); }); }; remap(); // again after every change to the map
const EMPTY = [];
const near = (x, z) => { const i = Math.floor((x - OX) / CELL), k = Math.floor((z - OZ) / CELL); return i < 0 || k < 0 || i >= GX || k >= GZ ? EMPTY : grid[k * GX + i]; };
const E = 1e-4;
const hitBox = (x, y, z, hw = HW, ht = HT) => { // box overlapping a standing player at feet y
  for (const b of near(x, z)) if (!b.off && x + hw > b.x0 + E && x - hw < b.x1 - E && z + hw > b.z0 + E && z - hw < b.z1 - E && y + ht > b.y0 + E && y < b.y1 - E) return b;
  return null;
};
const rampH = (r, x, z) => { const u = r.dir[0] === 'x' ? (x - r.x0) / (r.x1 - r.x0) : (z - r.z0) / (r.z1 - r.z0); const t = Math.max(0, Math.min(1, r.dir[1] === '+' ? u : 1 - u)); return r.y0 + (r.y1 - r.y0) * t; };
const onRamp = (x, z, m = 0) => { for (const r of MAP.ramps) if (x > r.x0 - m && x < r.x1 + m && z > r.z0 - m && z < r.z1 + m) return r; return null; };
const rampBlocks = (x, y, z) => { const r = onRamp(x, z, HW * .6); return r && y < rampH(r, x, z) - .6 && y + HT > r.y0; };
const blocked = (x, y, z) => hitBox(x, y, z) || rampBlocks(x, y, z);

// is there anything to land on within d metres below
const floor = (x, y, z, d) => { if (hitBox(x, y - d, z, .12, d + .05)) return true; const r = onRamp(x, z); return !!r && y > rampH(r, x, z) - .7; };

const newPlayer = () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, g: 0, jumps: 0, dashCd: 0, dashT: 0, dx: 0, dz: 0, pad: 0, yaw: 0, pitch: 0, w: 0, want: 0, sw: 0, cd: 0, rel: 0, bloom: 0, ammo: WEAPONS.map(w => w.mag), lb: 0, seq: 0, coy: 0, jb: 0, db: 0, fb: 0, gc: 0, load: 0, rb: 0, run: 0, lag: 0, cl: 0 });
const STATE = ['x', 'y', 'z', 'vx', 'vy', 'vz', 'g', 'jumps', 'dashCd', 'dashT', 'dx', 'dz', 'pad', 'w', 'want', 'sw', 'cd', 'rel', 'bloom', 'lb', 'seq', 'coy', 'jb', 'db', 'fb', 'gc', 'load', 'rb', 'run', 'lag', 'cl'];
const copyState = (a, b) => { for (const k of STATE) a[k] = b[k]; for (let i = 0; i < 4; i++) a.ammo[i] = b.ammo[i]; return a; };

// an analog stick packed into 10 bits: 4 for how far, 6 for where. x is right, y is forward
const stick = (x, y) => { const m = Math.round(Math.min(1, Math.hypot(x, y)) * 15); return m ? m << 6 | (Math.round(Math.atan2(x, y) / 6.283185 * 64) & 63) : 0; };
// small allowances for human timing: jump just after an edge, or press jump, dash and fire slightly too early
const COYOTE = .1, BUFFER = .13;
// Feet on the ground: a jump is about a metre high and there is only one. Landing costs a moment and some speed, so hopping is slower than running, and shots from the air scatter.
// Running forward without shooting or aiming turns into a sprint by itself.
const WALK = 6.2, SPRINT = 8.4, JUMPV = 7.1, SETTLE = .26, GRAB = 1.75, PULL = 5.2, AIRY = .085, SHAKY = .03;
// already squeezed against the side of a ramp (dropped from it onto a ledge): every step is allowed that does not go deeper in, so also along it
const inRamp = (x, z) => { const m = HW * .6, r = onRamp(x, z, m); return r ? Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z) + m : 0; };
const leaves = (p, ax, o) => inRamp(p.x, p.z) <= (ax === 'x' ? inRamp(o, p.z) : inRamp(p.x, o)) + 1e-9;
// something came to rest where a player stands: move them to the closest free spot
const unstick = p => { for (let d = .1; d <= 1.6; d += .1) { for (let i = 0; i < 8; i++) { const x = p.x + Math.cos(i * Math.PI / 4) * d, z = p.z + Math.sin(i * Math.PI / 4) * d; if (!hitBox(x, p.y, z)) { p.x = x; p.z = z; return; } } if (!hitBox(p.x, p.y + d, p.z)) { p.y += d; return; } } };
// advance one command; returns bit flags for sound and effects
const EV = { JUMP: 1, LAND: 2, DASH: 4, PAD: 8, DJUMP: 16, CLIMB: 32 };
function move(p, c) {
  let ev = 0; const b = c.b, press = b & ~p.lb, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw);
  let f = (b & K.F ? 1 : 0) - (b & K.B ? 1 : 0), s = (b & K.R ? 1 : 0) - (b & K.L ? 1 : 0);
  const l = Math.hypot(f, s) || 1; f /= l; s /= l; let amt = 1; if (c.m) { const a = (c.m & 63) * Math.PI / 32; amt = (c.m >> 6) / 15; f = Math.cos(a); s = Math.sin(a); } const wx = -sy * f + cy * s, wz = -cy * f - sy * s, moving = f || s;
  if (b & (K.FIRE | K.ZOOM)) p.run = -.35; else if (p.run < 0) p.run = Math.min(0, p.run + DT); else if (p.g) p.run = moving && amt > .85 && f > .5 ? Math.min(1, p.run + DT / .45) : Math.max(0, p.run - DT / .15);
  p.lag = Math.max(0, p.lag - DT); const max = (WALK + (SPRINT - WALK) * Math.max(0, p.run)) * (p.lag > 0 ? .7 : 1) * amt * (b & K.ZOOM ? .62 : 1) * (p.w === 2 || p.w === 3 ? .95 : 1) * (p.load ? .88 : 1); // load: carrying the core
  p.dashCd = Math.max(0, p.dashCd - DT); p.pad = Math.max(0, p.pad - DT); p.coy = p.g ? COYOTE : Math.max(0, p.coy - DT); p.jb = press & K.JUMP ? Math.max(BUFFER, p.lag + DT * 2) : Math.max(0, p.jb - DT); p.db = press & K.DASH ? BUFFER : Math.max(0, p.db - DT);
  if (p.g && !(p.dashT > 0)) { const v = Math.hypot(p.vx, p.vz); if (v > 0) { const n = Math.max(0, v - Math.max(v, 3) * 7.5 * DT) / v; p.vx *= n; p.vz *= n; } }
  if (moving) { const add = max - (p.vx * wx + p.vz * wz); if (add > 0) { const a = Math.min(add, (p.g ? 78 : 15) * DT); p.vx += wx * a; p.vz += wz * a; } }
  if (p.db > 0 && p.dashCd <= 0 && !p.load) { p.db = 0; p.dashCd = 2.2; p.dashT = .15; if (moving) { p.dx = wx; p.dz = wz; } else { p.dx = -sy; p.dz = -cy; } p.cl = 0; ev |= EV.DASH; }
  if (p.dashT > 0) { p.dashT -= DT; p.vx = p.dx * 16; p.vz = p.dz * 16; if (p.dashT <= 0) { p.vx = p.dx * 7.5; p.vz = p.dz * 7.5; } }
  if (p.jb > 0 && p.lag <= 0 && (p.g || p.coy > 0)) { p.vy = JUMPV; p.g = p.coy = p.jb = 0; p.jumps = 1; ev |= EV.JUMP; }
  if (hitBox(p.x, p.y, p.z)) unstick(p);
  let climb = 0; const wasG = p.g; p.vy -= GRAV * DT; if (p.cl) { if (!moving) p.cl = 0; else if (p.y >= p.cl) { p.cl = 0; p.vy = 0; p.vx = wx * 3.5; p.vz = wz * 3.5; } else p.vy = PULL; } if (p.vy < -32) p.vy = -32;
  const fall = p.vy, n = Math.max(1, Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy), Math.abs(p.vz)) * DT / .25)), h = DT / n; p.g = 0;
  for (let i = 0; i < n; i++) {
    for (const ax of ['x', 'z']) {
      const v = ax === 'x' ? 'vx' : 'vz', o = p[ax]; if (!p[v]) continue; p[ax] = o + p[v] * h;
      const q = hitBox(p.x, p.y, p.z);
      if (q) { const up = q.y1 - p.y; if ((wasG || p.g) && up <= STEP && !blocked(p.x, q.y1, p.z)) p.y = q.y1; else { if (moving && !p.cl && !wasG && !p.g && up > 0 && up <= GRAB && p.vy < 5 && (ax === 'x' ? wx * p.vx : wz * p.vz) > 0 && !blocked(p.x, q.y1 + .02, p.z)) climb = Math.max(climb, q.y1 + .04); p[ax] = p[v] > 0 ? q[ax + '0'] - HW : q[ax + '1'] + HW; if (Math.abs(p[ax] - o) > Math.abs(p[v] * h) + .02 || hitBox(p.x, p.y, p.z)) p[ax] = o; p[v] = 0; } }
      else if (rampBlocks(p.x, p.y, p.z) && !(rampBlocks(ax === 'x' ? o : p.x, p.y, ax === 'z' ? o : p.z) && leaves(p, ax, o))) { p[ax] = o; p[v] = 0; }
    }
    const y0 = p.y; p.y += p.vy * h; const q = hitBox(p.x, p.y, p.z);
    if (q) { if (p.vy <= 0) { p.y = q.y1; p.g = 1; } else p.y = q.y0 - HT; if (hitBox(p.x, p.y, p.z)) p.y = y0; p.vy = 0; }
    const r = onRamp(p.x, p.z); if (r && p.vy <= 0) { const t = rampH(r, p.x, p.z); if (p.y <= t + (wasG ? .3 : 0) && p.y > t - .7) { p.y = hitBox(p.x, t, p.z) ? Math.max(y0, p.y) : t; p.g = 1; p.vy = 0; } } // no headroom at the edge of a ramp: stay put instead of sinking into it
  }
  if (climb && !p.g) { p.cl = climb; ev |= EV.CLIMB; } // reaching a ledge with your hands: pull yourself up
  if (wasG && !p.g && p.vy <= 0 && p.vy > -2) { for (let d = .1; d <= STEP; d += .1) if (hitBox(p.x, p.y - d, p.z)) { const q = hitBox(p.x, p.y - d, p.z); p.y = q.y1; p.g = 1; p.vy = 0; break; } }
  if (p.g) { p.cl = 0; if (!wasG && fall < -4.5) { ev |= EV.LAND; p.lag = SETTLE; if (p.jb > 0) p.jb = SETTLE + DT * 2; p.vx *= .7; p.vz *= .7; } p.jumps = 0; } else if (wasG && p.jumps === 0) p.jumps = 1;
  if (!p.g && p.jumps || p.lag > 0) p.bloom = Math.max(p.bloom, p.g ? SHAKY : AIRY);
  if (p.pad <= 0 && p.g) for (const d of MAP.pads) if (Math.abs(p.y - (d.y || 0)) < 1 && Math.abs(p.x - d.x) < .95 && Math.abs(p.z - d.z) < .95) { p.vx = d.vx; p.vy = d.vy; p.vz = d.vz; p.g = 0; p.jumps = 1; p.coy = 0; p.pad = .5; p.dashT = 0; ev |= EV.PAD; }
  p.x = Math.max(-MAP.W - 2, Math.min(MAP.W + 2, p.x)); p.z = Math.max(-MAP.D - 2, Math.min(MAP.D + 2, p.z)); if (p.y < -5 && !MAP.pit) p.y = 0;
  p.yaw = c.yaw; p.pitch = c.pitch; return ev;
}
// weapon timing; returns 1 when a shot leaves the barrel, 2 for a dry click, 4 when a reload starts, 8 on switch, 16 when a grenade is thrown
function weapon(p, c) {
  let r = 0; const press = c.b & ~p.lb; p.cd = Math.max(0, p.cd - DT); p.fb = press & K.FIRE ? BUFFER : Math.max(0, p.fb - DT); p.bloom = Math.max(0, p.bloom - .09 * DT * (c.b & K.FIRE ? .6 : 1.6));
  p.gc = Math.max(0, p.gc - DT); if (press & K.NADE && p.gc <= 0) { p.gc = NADE.cd; r |= 16; }
  if (c.w !== p.w && c.w >= 0 && c.w < 4) { p.w = c.w; p.sw = SWITCH; p.rel = p.rb = 0; p.bloom = 0; p.cd = Math.min(p.cd, .4); r |= 8; }
  const w = WEAPONS[p.w];
  if (press & K.RELOAD && p.ammo[p.w] < w.mag && p.rel <= 0) p.rb = 1; // remembered until the last shot is through
  if (p.sw > 0) p.sw -= DT;
  else if (p.rel > 0) { p.rel -= DT; if (p.rel <= 0) { p.rel = 0; p.ammo[p.w] = w.mag; } }
  else if (p.cd <= 0) {
    if (p.rb || p.ammo[p.w] <= 0) { p.rb = 0; p.rel = w.reload; r |= 4; if (press & K.FIRE) r |= 2; }
    else if (c.b & K.FIRE || p.fb > 0) { p.fb = 0; p.ammo[p.w]--; p.cd = w.cd; r |= 1; }
  }
  p.lb = c.b; p.seq = c.seq; return r;
}
// a thrown grenade: where it starts, and one step of bouncing flight (also used to draw it). Returns the speed of a bounce, 0 without one
const throwNade = (x, y, z, yaw, pitch, vx, vz) => { const c = Math.cos(pitch), d = [-Math.sin(yaw) * c, Math.sin(pitch), -Math.cos(yaw) * c], h = ray(x, y, z, ...d, .6, 1), k = h ? Math.max(0, h.t - .2) : .4; return { x: x + d[0] * k, y: y + d[1] * k - .05, z: z + d[2] * k, vx: d[0] * NADE.v + vx * .5, vy: d[1] * NADE.v + NADE.up, vz: d[2] * NADE.v + vz * .5 }; };
const flyNade = (j, dt) => {
  j.vy -= NADE.g * dt; const v = Math.hypot(j.vx, j.vy, j.vz); if (v < .05) return 0; const l = v * dt, h = ray(j.x, j.y, j.z, j.vx / v, j.vy / v, j.vz / v, l + .09, 1); if (!h) { j.x += j.vx * dt; j.y += j.vy * dt; j.z += j.vz * dt; return 0; }
  const k = Math.max(0, h.t - .09), n = j.vx * h.nx + j.vy * h.ny + j.vz * h.nz, b = -n > 1.5 ? 1.42 : 1; j.x += j.vx / v * k; j.y += j.vy / v * k; j.z += j.vz / v * k; j.vx = (j.vx - n * b * h.nx) * .72; j.vy = (j.vy - n * b * h.ny) * (h.ny > .5 ? .9 : .72); j.vz = (j.vz - n * b * h.nz) * .72; return -n;
};
const rand = s => { s = Math.imul(s ^ s >>> 15, 0x2c1b3c6d); s = Math.imul(s ^ s >>> 12, 0x297a2d39); return ((s ^ s >>> 15) >>> 0) / 4294967296; };
// directions of every pellet for a shot; identical on host and client because it is seeded by the command number
function pellets(w, yaw, pitch, bloom, zoom, seed) {
  const out = [], n = w.pellets || 1, cp = Math.cos(pitch), f = [-Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp], r = [Math.cos(yaw), 0, -Math.sin(yaw)], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const sp = (w.spread + bloom) * (zoom ? .55 : 1);
  for (let i = 0; i < n; i++) {
    let a = rand(seed * 31 + i * 7 + 1) * 6.2832, q = Math.sqrt(rand(seed * 17 + i * 13 + 5)) * sp; if (n > 1) { a = i * 2.39996 + rand(seed) * 6; q = Math.sqrt((i + .5) / n) * sp * (.85 + .3 * rand(seed + i)); }
    const x = Math.cos(a) * q, y = Math.sin(a) * q, d = [f[0] + r[0] * x + u[0] * y, f[1] + r[1] * x + u[1] * y, f[2] + r[2] * x + u[2] * y], l = Math.hypot(...d); out.push([d[0] / l, d[1] / l, d[2] / l]);
  }
  return out;
}
const falloff = (w, d) => { if (!w.fall) return 1; const [a, b, m] = w.fall; return d <= a ? 1 : d >= b ? m : 1 + (m - 1) * (d - a) / (b - a); };

// ---- rays
const RH = { t: 0, nx: 0, ny: 0, nz: 0, b: null };
function ray(ox, oy, oz, dx, dy, dz, max, thru = 0) { // nearest solid hit, or null. thru: glass does not count
  let T = max, hit = null, nx = 0, ny = 0, nz = 0; const ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
  for (const b of MAP.solid) {
    if (b.off || thru && b.clear) continue; let a = (b.x0 - ox) * ix, c = (b.x1 - ox) * ix, lo = Math.min(a, c), hi = Math.max(a, c), ax = 0;
    a = (b.y0 - oy) * iy; c = (b.y1 - oy) * iy; let m = Math.min(a, c); if (m > lo) { lo = m; ax = 1; } hi = Math.min(hi, Math.max(a, c)); if (hi < lo) continue;
    a = (b.z0 - oz) * iz; c = (b.z1 - oz) * iz; m = Math.min(a, c); if (m > lo) { lo = m; ax = 2; } hi = Math.min(hi, Math.max(a, c));
    if (hi < lo || lo < 0 || lo >= T) continue; T = lo; hit = b; nx = ax === 0 ? -Math.sign(dx) : 0; ny = ax === 1 ? -Math.sign(dy) : 0; nz = ax === 2 ? -Math.sign(dz) : 0;
  }
  for (const r of MAP.ramps) { // box cut by a sloped plane
    let lo = 0, hi = T, n = null; const X = r.dir[0] === 'x', s = (r.y1 - r.y0) / (X ? r.x1 - r.x0 : r.z1 - r.z0) * (r.dir[1] === '+' ? 1 : -1), l = Math.hypot(1, s);
    const pn = [X ? -s / l : 0, 1 / l, X ? 0 : -s / l], px = r.dir === 'x-' ? r.x1 : r.x0, pz = r.dir === 'z-' ? r.z1 : r.z0;
    let ok = true; for (const [a, b, c, d] of [[1, 0, 0, r.x1], [-1, 0, 0, -r.x0], [0, 0, 1, r.z1], [0, 0, -1, -r.z0], [0, -1, 0, -r.y0], [pn[0], pn[1], pn[2], pn[0] * px + pn[1] * r.y0 + pn[2] * pz]]) {
      const den = a * dx + b * dy + c * dz, dist = d - (a * ox + b * oy + c * oz); if (Math.abs(den) < 1e-9) { if (dist < 0) { ok = false; break; } continue; }
      const t = dist / den; if (den < 0) { if (t > lo) { lo = t; n = [a, b, c]; } } else if (t < hi) hi = t; if (lo > hi) { ok = false; break; }
    }
    if (ok && n && lo < T) { T = lo; hit = r; [nx, ny, nz] = n; }
  }
  if (!hit) return null; RH.t = T; RH.nx = nx; RH.ny = ny; RH.nz = nz; RH.b = hit; return RH;
}
const los = (ax, ay, az, bx, by, bz) => { const x = bx - ax, y = by - ay, z = bz - az, l = Math.hypot(x, y, z) || 1; return !ray(ax, ay, az, x / l, y / l, z / l, l - .05, 1); };
// ray against a player standing at x,y,z: returns { t, head } or null
function rayPlayer(ox, oy, oz, dx, dy, dz, max, x, y, z) {
  let best = null; const hx = ox - x, hy = oy - (y + 1.6), hz = oz - z, b = hx * dx + hy * dy + hz * dz, c = hx * hx + hy * hy + hz * hz - .0676, q = b * b - c;
  if (q > 0) { const t = -b - Math.sqrt(q); if (t > 0 && t < max) best = { t, head: 1 }; }
  const a = dx * dx + dz * dz, B = hx * dx + hz * dz, C = hx * hx + hz * hz - .1764, Q = B * B - a * C;
  if (Q > 0 && a > 1e-9) { const t = (-B - Math.sqrt(Q)) / a, yy = oy + dy * t; if (t > 0 && t < max && yy > y && yy < y + 1.42 && (!best || t < best.t)) best = { t, head: 0 }; }
  return best;
}
root.SIM = { NADE, throwNade, flyNade, remap, floor, STATE, stick, DT, K, EV, HW, HT, EYE, GRAV, WEAPONS, SWITCH, newPlayer, copyState, move, weapon, pellets, falloff, ray, los, rayPlayer, hitBox, blocked, onRamp, rampBlocks, rampH, rand };
})(typeof globalThis !== 'undefined' ? globalThis : self);
