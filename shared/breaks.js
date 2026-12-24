'use strict';
// Everything on the map that can be shot to pieces. Built from MAP.breakables plus the map's signs, lamps and cars.
// Loaded after map.js and before sim.js. The room owns the state, snapshots carry it, clients show it.
// state: 0 whole, 1 about to blow (fuse or fire) or, for walls, cracked, 2 broken
(root => {
const { MAP } = root;
// hp, seconds until it comes back, half sizes, blast
const KIND = {
  barrel: { hp: 22, back: 32, w: .36, d: .36, h: 1.05, solid: 1, fuse: .16, blast: { r: 5.4, dmg: 105, knock: 12 } },
  crate: { hp: 60, back: 45, w: .55, d: .55, h: 1.1, solid: 1 },
  glass: { hp: 14, back: 50, solid: 1, clear: 1 },
  board: { hp: 45, back: 45, w: .95, d: .11, h: 2.3, solid: 1 },
  sign: { hp: 40, back: 55 },
  lamp: { hp: 26, back: 50 },
  wall: { hp: 72, back: 60, w: .5, d: .18, h: 1.15, solid: 1 }, // one slab of a wall; two rows, n slabs long
  drop: { hp: 90, back: 70, w: 1.2, d: 2.9, h: 2.5, hang: 7.4, fall: .85, solid: 1 }, // a container on a cargo rail; shoot it and it comes down, then lies there as cover
  car: { hp: 190, back: 80, fuse: 2.4, blast: { r: 6.6, dmg: 130, knock: 14 } }
};
const build = () => {
  MAP.solid = MAP.solid.filter(b => !b.dyn); const L = MAP.brk = []; for (const b of MAP.solid) delete b.brk;
  const put = (k, x0, y0, z0, x1, y1, z1, o = {}) => { const it = { id: L.length, k, K: KIND[k], x0, y0, z0, x1, y1, z1, x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, st: 0, ...o }; L.push(it); if (it.K.solid) { it.box = { x0, y0, z0, x1, y1, z1, mat: 0, tint: [.4, .4, .4], dyn: 1, off: 0, clear: it.K.clear || 0, brk: it }; MAP.solid.push(it.box); } return it; };
  for (const b of MAP.breakables || []) { const K = KIND[b.k]; if (b.k === 'glass') { put('glass', Math.min(b.x0, b.x1), b.y0, Math.min(b.z0, b.z1), Math.max(b.x0, b.x1), b.y1, Math.max(b.z0, b.z1), { free: b.free || 0 }); continue; }
    if (b.k === 'wall') { const n = b.n || 3, y = b.y || 0; for (let i = 0; i < n; i++) { const o = i - (n - 1) / 2, x = b.x + (b.r ? 0 : o), z = b.z + (b.r ? o : 0), w = b.r ? K.d : K.w, d = b.r ? K.w : K.d, e = { r: b.r || 0, col: b.col, i, n }, lo = put('wall', x - w, y, z - d, x + w, y + K.h, z + d, e), up = put('wall', x - w, y + K.h, z - d, x + w, y + 2 * K.h, z + d, { ...e, top: 1, under: lo }); lo.over = up; } continue; }
    if (b.k === 'drop') { const y = b.y || 0, w = b.r ? K.w : K.d, d = b.r ? K.d : K.w, it = put('drop', b.x - w, y + K.hang, b.z - d, b.x + w, y + K.hang + K.h, b.z + d, { r: b.r || 0, col: b.col, floor: y });
      it.low = { ...it.box, y0: y, y1: y + K.h, off: 0 }; MAP.solid.push(it.low); continue; } // solid until the first match begins, so bots plan their way around the spot
    const s = b.s || 1, w = (b.r ? K.d : K.w) * s, d = (b.r ? K.w : K.d) * s; put(b.k, b.x - w, b.y, b.z - d, b.x + w, b.y + K.h * s, b.z + d, { r: b.r || 0, s, cell: b.cell || 0, col: b.col }); }
  MAP.signs.forEach((q, i) => { const n = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }[q.face], a = n[0] ? .12 : q.w / 2, c = n[0] ? q.w / 2 : .12; const it = put('sign', q.x - a, q.y - q.h / 2, q.z - c, q.x + a, q.y + q.h / 2, q.z + c, { sign: i, n, col: q.col }); q.brk = it.id; });
  MAP.lamps.forEach((l, i) => { l.brk = -1; if (l.post) l.brk = put('lamp', l.x - l.w / 2 - .1, l.y - .2, l.z - l.d / 2 - .1, l.x + l.w / 2 + .1, l.y + .35, l.z + l.d / 2 + .1, { lamp: i, col: l.col }).id; });
  for (const b of MAP.solid) if (b.car) { const it = put('car', b.x0, b.y0, b.z0, b.x1, b.y1, b.z1, { col: b.tint }); b.brk = it; }
  if (L.length > 224) throw new Error('More than 224 breakable things on one map'); MAP.brkBytes = Math.ceil(L.length / 4);
};
const set = (i, st) => { const it = MAP.brk[i]; it.st = st; if (it.box) it.box.off = st === 2 || it.low && st ? 1 : 0; if (it.low) it.low.off = st === 2 ? 0 : 1; };
// things a bullet passes through or that hang on a wall: all of them up to max along the ray
const along = (ox, oy, oz, dx, dy, dz, max) => {
  const out = [], ix = 1 / (dx || 1e-9), iy = 1 / (dy || 1e-9), iz = 1 / (dz || 1e-9);
  for (const b of MAP.brk) { if (b.st === 2 || b.k !== 'sign' && b.k !== 'lamp' && b.k !== 'glass') continue; const a = (b.x0 - ox) * ix, c = (b.x1 - ox) * ix, e = (b.y0 - oy) * iy, f = (b.y1 - oy) * iy, g = (b.z0 - oz) * iz, h = (b.z1 - oz) * iz, lo = Math.max(Math.min(a, c), Math.min(e, f), Math.min(g, h)), hi = Math.min(Math.max(a, c), Math.max(e, f), Math.max(g, h)); if (hi >= Math.max(lo, 0) && lo < max + .3) out.push(b); }
  return out;
};
const dist = (b, x, y, z) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1), Math.max(b.z0 - z, 0, z - b.z1));
const pack = () => { const a = new Uint8Array(MAP.brkBytes); for (const b of MAP.brk) a[b.id >> 2] |= b.st << (b.id & 3) * 2; return a; };
root.BREAKS = { KIND, build, set, along, dist, pack }; build();
})(typeof globalThis !== 'undefined' ? globalThis : self);
