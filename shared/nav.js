'use strict';
// Bot navigation: a 1 m grid of standable spots with links for walking, jumping, dropping and jump pads.
(root => {
const { MAP, SIM } = root;
const make = () => {
const TOP = MAP.top || 6, LOW = MAP.pit || 0, W = MAP.W + 1, D = MAP.D + 1, NX = W * 2, NZ = D * 2;
const nodes = [], cols = Array.from({ length: NX * NZ }, () => []);
// a spot this close to a wall would stop a player, who is wider: move it a little to where they fit
const roomy = (x, y, z) => { const w = SIM.HW + .01; if (SIM.hitBox(x, y + .02, z, w)) for (const d of [.08, .14]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) if (!SIM.hitBox(x + a * d, y + .02, z + b * d, w) && (y < .01 && !MAP.pit || SIM.onRamp(x, z) || SIM.hitBox(x + a * d, y - .1, z + b * d, .12, .05))) return [x + a * d, z + b * d]; return [x, z]; };
const px = i => i - W + .5, pz = k => k - D + .5;
for (let k = 0; k < NZ; k++) for (let i = 0; i < NX; i++) {
  const x = px(i), z = pz(k), hs = new Set(MAP.pit ? [] : [0]); for (const b of MAP.solid) if (!b.dyn && x > b.x0 - .3 && x < b.x1 + .3 && z > b.z0 - .3 && z < b.z1 + .3 && b.y1 < TOP && b.y1 > LOW) hs.add(+b.y1.toFixed(3));
  const r = SIM.onRamp(x, z); if (r) hs.add(+SIM.rampH(r, x, z).toFixed(3));
  for (const y of [...hs].sort((a, b) => a - b)) {
    if (SIM.hitBox(x, y + .02, z, .3)) continue; if (r && y < SIM.rampH(r, x, z) - .05) continue;
    const sup = y < .01 && !MAP.pit || (r && Math.abs(SIM.rampH(r, x, z) - y) < .05) || SIM.hitBox(x, y - .1, z, .12, .05); if (!sup) continue;
    const [X, Z] = roomy(x, y, z); if (SIM.rampBlocks(X, y, Z)) continue; const n = { i: nodes.length, x: X, y, z: Z, l: [], g: 0, f: 0, p: null, v: 0, c: 0 }; nodes.push(n); cols[k * NX + i].push(n);
  }
}
const clear = (a, b, y) => { const m = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .25), w = SIM.HW - .01; for (let t = 1; t < m; t++) if (SIM.hitBox(a.x + (b.x - a.x) * t / m, y, a.z + (b.z - a.z) * t / m, w, 1.75) || SIM.rampBlocks(a.x + (b.x - a.x) * t / m, y, a.z + (b.z - a.z) * t / m)) return false; return true; };
for (const a of nodes) {
  const i = Math.floor(a.x + W), k = Math.floor(a.z + D);
  for (let dk = -1; dk <= 1; dk++) for (let di = -1; di <= 1; di++) {
    if (!di && !dk || i + di < 0 || k + dk < 0 || i + di >= NX || k + dk >= NZ) continue; const len = Math.hypot(di, dk);
    for (const b of cols[(k + dk) * NX + i + di]) {
      const dy = b.y - a.y; const top = Math.max(a.y, b.y);
      if (Math.abs(dy) <= .72 && (Math.abs(dy) <= .48 || SIM.onRamp(a.x, a.z, .8) && SIM.onRamp(b.x, b.z, .8)) && clear(a, b, top + .45)) a.l.push([b, len + Math.abs(dy), 0]);
      else if (dy > 0 && dy <= 1.35 && !(di && dk) && clear(a, b, top + .05)) a.l.push([b, len + 5, 1]);
      else if (dy < 0 && dy > -5 && !(di && dk) && clear(a, b, top + .1) && !SIM.hitBox(b.x, b.y + .1, b.z, .3, 1.7 - dy)) a.l.push([b, len + 1 - dy * .2, 2]);
    }
  }
}
const nearest = (x, y, z) => { let best = null, bd = 1e9; const i = Math.floor(x + W), k = Math.floor(z + D); for (let r = 0; r < 4 && !best; r++) for (let dk = -r; dk <= r; dk++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dk)) !== r) continue; const c = cols[(k + dk) * NX + i + di]; if (i + di < 0 || i + di >= NX || !c) continue; for (const n of c) { const d = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 2.5; if (d < bd) { bd = d; best = n; } } } return best; };
// the spot to start walking from: the closest one with nothing in between, so nobody runs against a thin wall
const start = (x, y, z) => { const i = Math.floor(x + W), k = Math.floor(z + D); for (const R of [2, 6]) { let best = null, bd = 1e9; for (let dk = -R; dk <= R; dk++) for (let di = -R; di <= R; di++) { if (i + di < 0 || i + di >= NX) continue; for (const n of cols[(k + dk) * NX + i + di] || []) { const d = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y) * 2.5; if (d < bd && n.ok && n.y < y + 1.2 && clear({ x, z }, n, Math.max(y, n.y) + .45)) { bd = d; best = n; } } } if (best) return best; } return null; };
// the closest reachable spot that is not above, whatever stands in between
const back = (x, y, z) => { const i = Math.floor(x + W), k = Math.floor(z + D); let best = null, bd = 1e9; for (let dk = -5; dk <= 5; dk++) for (let di = -5; di <= 5; di++) { if (i + di < 0 || i + di >= NX) continue; for (const n of cols[(k + dk) * NX + i + di] || []) { const d = Math.hypot(n.x - x, n.z - z) + Math.abs(n.y - y); if (d < bd && n.ok && n.y < y + .6) { bd = d; best = n; } } } return best; };
// where each pad lands, found by flying it
for (const d of MAP.pads) {
  const p = SIM.newPlayer(); p.x = d.x; p.y = d.y || 0; p.z = d.z; let t = 0, fly = 0; for (; t < 240; t++) { SIM.move(p, { b: 0, yaw: 0, pitch: 0, w: 0 }); if (!p.g) fly = 1; else if (fly) break; }
  const a = nearest(d.x, d.y || 0, d.z), b = nearest(p.x, p.y, p.z); d.land = { x: p.x, y: p.y, z: p.z }; if (a && b && a !== b) { a.pad = b; a.l.push([b, 7, 3]); }
}
// gaps to leap across, listed in the map
for (const [x, z, X, Z] of MAP.leaps || []) { const a = nearest(x, 0, z), b = nearest(X, 0, Z); a.l.push([b, 8, 4]); b.l.push([a, 8, 4]); }
for (const n of nodes) for (const d of MAP.pads) if (!n.pad && Math.abs(n.y - (d.y || 0)) < .1 && Math.hypot(n.x - d.x, n.z - d.z) < 1.1) n.c = 6; // walk around pads unless meaning to use them
// keep only what can be reached from the plaza
const seen = new Set(), q = [nearest(...(MAP.home || [4, 0, 0]))]; seen.add(q[0]); while (q.length) for (const [b] of q.pop().l) if (!seen.has(b)) { seen.add(b); q.push(b); }
const reach = [...seen]; for (const n of reach) n.ok = 1;
let stamp = 0;
function path(a, b, max = 6000) {
  if (a && b && !b.ok) b = reach.reduce((m, n) => { const d = Math.hypot(n.x - b.x, n.z - b.z) + Math.abs(n.y - b.y) * 2.5; return d < m[0] ? [d, n] : m; }, [1e9, null])[1]; // nobody can get there: go next to it
  if (!a || !b) return null; stamp++; const heap = [], up = n => { let i = heap.push(n) - 1; while (i) { const p = i - 1 >> 1; if (heap[p].f <= heap[i].f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1].f < heap[c].f) c++; if (heap[i].f <= heap[c].f) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
  const H = n => Math.hypot(n.x - b.x, n.z - b.z) * .9 + Math.abs(n.y - b.y) * .5; a.g = 0; a.f = H(a); a.p = null; a.v = stamp; a.done = 0; up(a);
  while (heap.length && max--) { const n = pop(); if (n === b) { const out = []; for (let m = n; m; m = m.p) out.push({ n: m, k: m.pk }); return out.reverse(); } if (n.done === stamp) continue; n.done = stamp;
    for (const [m, c, k] of n.l) { const g = n.g + c + (k === 3 ? 0 : m.c); if (m.v !== stamp || g < m.g) { m.v = stamp; m.g = g; m.f = g + H(m); m.p = n; m.pk = k; up(m); } } }
  return null;
}
return { nodes, reach, nearest, start, back, path };
};
// NAV stays one object; its contents follow the current map
root.NAV = { make, ...make() };
})(typeof globalThis !== 'undefined' ? globalThis : self);
