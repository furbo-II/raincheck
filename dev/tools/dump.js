require('../test/load.js'); const { faces, AW, AH } = FACES, o = []; const L = (...a) => o.push(a.flat(3).join(' '));
L(AW, AH, faces.length); for (const f of faces) L(f.o, f.u, f.v, f.n, f.tint, f.mat, f.far, f.ax, f.ay, f.w, f.h, f.tri ? (f.up ? 1 : 2) : 0);
const cars = []; for (const b of MAP.boxes) if (b.car) { const { x0, y0, z0, x1, y1, z1 } = b, X = x1 - x0, Z = z1 - z0, y = y0 + .25, Y = y1 - y; for (const q of [[[x0, y, z1], [X, 0, 0], [0, Y, 0], [0, 0, 1]], [[x1, y, z0], [-X, 0, 0], [0, Y, 0], [0, 0, -1]], [[x1, y, z1], [0, 0, -Z], [0, Y, 0], [1, 0, 0]], [[x0, y, z0], [0, 0, Z], [0, Y, 0], [-1, 0, 0]], [[x0, y1, z1], [X, 0, 0], [0, 0, -Z], [0, 1, 0]], [[x0, y, z0], [X, 0, 0], [0, 0, Z], [0, -1, 0]]]) cars.push([q, b.tint]); }
L(cars.length); for (const c of cars) L(c[0], c[1]);
const S = MAP.solid.filter(b => !b.dyn); L(S.length); for (const b of S) L(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1);
L(MAP.ramps.length); for (const r of MAP.ramps) L(r.x0, r.y0, r.z0, r.x1, r.y1, r.z1, r.dir[0] === 'x' ? 0 : 1, r.dir[1] === '+' ? 1 : 0);
const N = { n: [0, 0, -1], s: [0, 0, 1], e: [1, 0, 0], w: [-1, 0, 0] }, l = [];
for (const s of MAP.signs) { const n = N[s.face], u = s.face === 'n' || s.face === 's' ? [s.w, 0, 0] : [0, 0, s.w]; l.push([s.x + n[0] * .08, s.y, s.z + n[2] * .08, u, 0, s.h, 0, n, s.col.map(c => c * s.pow * .30)]); }
for (const s of MAP.lamps) l.push([s.x, s.y - .03, s.z, s.w, 0, 0, 0, 0, s.d, 0, -1, 0, s.col.map(c => c * s.pow * (s.post ? .8 : .8))]);
L(l.length); for (const q of l) L(q); L(MAP.orbs.length); for (const b of MAP.orbs) L(b.x, b.y, b.z, b.col.map(c => c * b.pow)); const B = MAP.bake || { zenith: [.010, .013, .030], horizon: [.050, .026, .070], sun: [0, 0, 0] }; L(B.zenith, B.horizon, B.sun, MAP.sun ? MAP.sun.dir : [0, 1, 0]); L(MAP.probeY || [1, 2.9, 5.4, 8]); console.log(o.join('\n'));
