'use strict';
// The district: one source of truth for collision, bot navigation, light baking and drawing.
// Runs in the browser and in Node. x east, y up, z south. Metres.
(root => {
const MAT = { concrete: 0, panel: 1, facadeA: 2, facadeB: 3, asphalt: 4, crate: 5, trim: 6, tile: 7, hazard: 8, wood: 9, facadeC: 10 };
const boxes = [], ramps = [], pads = [], pickups = [], spawns = [], signs = [], lamps = [], props = [];
const W = 36, D = 28, UP = 4.4;
// tint is linear rgb; o: { nocol: drawn only, nodraw: collision only }
const box = (x0, y0, z0, x1, y1, z1, mat, tint = [.5, .5, .55], o = {}) => { boxes.push({ x0: Math.min(x0, x1), y0, z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1, z1: Math.max(z0, z1), mat, tint, ...o }); };
const at = (x, y, z, w, h, d, mat, tint, o) => box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, mat, tint, o);
// ramp rising toward dir ('x+','x-','z+','z-')
const ramp = (x0, z0, x1, z1, y0, y1, dir, tint = [.42, .43, .48]) => ramps.push({ x0, z0, x1, z1, y0, y1, dir, tint });
// wall with openings: axis 'x' runs along x at z = c; openings [from, to, bottom, top]
const wall = (axis, c, a, b, y0, y1, open, mat, tint, th = .4) => {
  const put = (p, q, r, s) => { if (q - p > .01 && s - r > .01) axis === 'x' ? box(p, r, c - th / 2, q, s, c + th / 2, mat, tint) : box(c - th / 2, r, p, c + th / 2, s, q, mat, tint); };
  let p = a; for (const [o0, o1, b0, b1] of [...open].sort((m, n) => m[0] - n[0])) { put(p, o0, y0, y1); put(o0, o1, y0, b0); put(o0, o1, b1, y1); p = o1; } put(p, b, y0, y1);
};
// flat slab with one rectangular hole
const slab = (x0, z0, x1, z1, y0, y1, mat, tint, h) => {
  if (!h) return box(x0, y0, z0, x1, y1, z1, mat, tint); const [a, b, c, d] = h; const s = (p, q, r, t) => { if (r - p > .01 && t - q > .01) box(p, y0, q, r, y1, t, mat, tint); };
  s(x0, z0, x1, b); s(x0, d, x1, z1); s(x0, b, a, d); s(c, b, x1, d);
};
const parapet = (axis, c, a, b, open = []) => wall(axis, c, a, b, UP, UP + .95, open.map(([p, q]) => [p, q, UP, UP + .95]), MAT.trim, [.20, .21, .26], .3);
const rail = parapet;
// neon sign: centre, facing normal, size, atlas cell, colour, brightness
const sign = (x, y, z, face, w, h, cell, col, pow = 6) => signs.push({ x, y, z, face, w, h, cell, col, pow });
const lamp = (x, y, z, w, d, col, pow = 9) => lamps.push({ x, y, z, w, d, col, pow }); // downward facing light panel
const M = MAT, CON = [.40, .41, .46], DK = [.24, .25, .30], PAN = [.34, .37, .44], TILE = [.42, .40, .38];
const CYAN = [.10, .85, 1], PINK = [1, .12, .55], ORG = [1, .42, .08], VIO = [.55, .20, 1], GRN = [.20, 1, .45], WARM = [1, .72, .42], RED = [1, .10, .10], ICE = [.65, .85, 1];

// ---- ground and the ring of buildings around the district
box(-W - 10, -1, -D - 10, W + 10, 0, D + 10, M.asphalt, [.16, .165, .19]);
const F = [M.facadeA, M.facadeB, M.facadeC], FT = [[.26, .28, .36], [.33, .27, .30], [.22, .30, .34], [.30, .30, .33]];
const ring = (axis, side, segs) => { let p = axis === 'x' ? -W - 9 : -D; segs.forEach(([len, h, set], i) => {
  const f = F[(i + (axis === 'x' ? 0 : 1) + (side > 0 ? 1 : 0)) % 3], t = FT[(i * 3 + (side > 0 ? 1 : 0)) % 4];
  if (axis === 'x') { const e = side * (D + set); box(p, 0, e, p + len, h, side * (D + 9), f, t); box(p, 3.6, e - side * .35, p + len, 4.1, e, M.trim, DK); }
  else { const e = side * (W + set); box(e, 0, p, side * (W + 9), h, p + len, f, t); box(e - side * .35, 3.6, p, e, 4.1, p + len, M.trim, DK); }
  p += len; }); };
ring('x', -1, [[21, 17, 0], [14, 26, 1.5], [16, 14, 0], [12, 30, 1], [27, 20, 0]]);
ring('x', 1, [[18, 24, 0], [16, 13, 1.2], [20, 19, 0], [14, 28, 1.5], [22, 16, 0]]);
ring('z', -1, [[16, 21, 0], [14, 15, 1.2], [26, 25, 0]]);
ring('z', 1, [[20, 28, 0], [14, 16, 1.4], [22, 22, 0]]);
// distant skyline, drawn only
for (const [x, z, w, d, h] of [[-60, -50, 16, 14, 52], [-34, -58, 12, 12, 70], [-6, -60, 18, 12, 46], [22, -56, 13, 13, 84], [52, -48, 16, 16, 58], [66, -14, 14, 18, 74], [64, 20, 16, 14, 48], [50, 50, 14, 14, 66], [18, 58, 18, 12, 54], [-14, 56, 12, 12, 78], [-46, 52, 16, 14, 50], [-64, 22, 14, 16, 64], [-66, -12, 14, 16, 44]])
  at(x, 0, z, w, h, d, F[(x + z & 3) % 3], [.20, .22, .30], { nocol: 1, far: 1 });

// ---- A: noodle bar, north-west. Inside stairs to the roof ring
wall('x', -20, -28, -14, 0, UP - .4, [[-18.4, -16.2, 0, 2.7]], M.panel, PAN);
wall('x', -8, -28, -14, 0, UP - .4, [[-24, -21, 0, 2.9], [-19.5, -15.5, 1.1, 2.7]], M.panel, PAN);
wall('z', -28, -20, -8, 0, UP - .4, [[-12.6, -10, 0, 2.7]], M.panel, PAN);
wall('z', -14, -20, -8, 0, UP - .4, [[-16.5, -13.5, 0, 2.9]], M.panel, PAN);
box(-27.8, 0, -19.8, -14.2, .06, -8.2, M.tile, TILE);
slab(-28.2, -20.2, -13.8, -7.8, UP - .4, UP, M.concrete, CON, [-27.8, -19.6, -20.4, -17.4]);
ramp(-27.8, -19.6, -20.0, -17.4, 0, UP, 'x-');
box(-20, 0, -14.6, -16.4, 1.1, -13.8, M.wood, [.40, .22, .14]); box(-20, 0, -13.8, -19.2, 1.1, -10.6, M.wood, [.40, .22, .14]);
box(-16.2, 0, -19.4, -14.6, 2.2, -18.6, M.crate, [.30, .10, .10]);
parapet('x', -20.05, -28, -14); parapet('z', -28.05, -20, -8); parapet('z', -13.95, -20, -8, [[-14.2, -11]]); parapet('x', -7.95, -28, -14, [[-25, -21.8]]);
at(-17.2, UP, -17.6, 3, 1.5, 2, M.panel, [.30, .33, .38]); at(-24.6, UP, -11.4, 1.6, 1.2, 2.4, M.crate, [.16, .24, .32]);
box(-19.6, UP, -20.2, -13.8, UP + .02, -19.9, M.trim, DK);

// ---- C: hotel tower, north-east, with an arcade cut through it
box(14, 0, -20, 17.4, 24, -11, M.facadeB, [.34, .26, .34]); box(20.6, 0, -20, 25, 24, -11, M.facadeB, [.34, .26, .34]);
box(17.4, 3.4, -20, 20.6, 24, -11, M.facadeB, [.34, .26, .34]);
// balcony and stairs beside the tower
slab(9.6, -14.2, 14, -8, UP - .4, UP, M.concrete, CON);
box(9.6, 0, -14.2, 10.2, UP - .4, -13.6, M.trim, DK); box(13.4, 0, -8.6, 14, UP - .4, -8, M.trim, DK);
ramp(10.6, -22.4, 14, -14.2, 0, UP, 'z+'); rail('x', -14.05, 9.6, 14, [[10.6, 14]]); 

// ---- bridges, one level up
slab(-14, -14.2, 9.6, -11, UP - .4, UP, M.panel, [.30, .32, .38]);
rail('x', -14.05, -14, 9.6, [[-3, 0]]); rail('x', -11.15, -14, 9.6, [[-2, 2.4]]);
for (const x of [-7.4, 5]) { box(x - .4, 0, -13, x + .4, UP - .4, -12.2, M.trim, DK); }
slab(10.6, -8, 14, 8, UP - .4, UP, M.panel, [.30, .32, .38]);
rail('z', 10.75, -8, 8, [[-1.5, 1.5]]); rail('z', 13.85, -8, 8, [[4, 6.4]]); rail('z', 9.75, -14.2, -8, [[-14.2, -11]]); rail('x', -8.1, 9.6, 10.6);
box(11.9, 0, -.4, 12.7, UP - .4, .4, M.trim, DK);
slab(-25, -8, -21.8, 9, UP - .4, UP, M.panel, [.30, .32, .38]);
rail('z', -24.85, -8, 9, [[-1, 1.6]]); rail('z', -21.95, -8, 9, [[2.6, 5]]);
box(-23.8, 0, .2, -23, UP - .4, 1, M.trim, DK);

// ---- D: arcade hall, south-west
wall('x', 9, -27, -12, 0, UP - .4, [[-18.8, -15.8, 0, 2.9]], M.concrete, [.36, .32, .42]);
wall('x', 20, -27, -12, 0, UP - .4, [[-25.4, -22.8, 0, 2.7], [-20, -15, 1.2, 2.6]], M.concrete, [.36, .32, .42]);
wall('z', -27, 9, 20, 0, UP - .4, [[12, 14.4, 0, 2.7]], M.concrete, [.36, .32, .42]);
wall('z', -12, 9, 20, 0, UP - .4, [[13, 16, 0, 2.9]], M.concrete, [.36, .32, .42]);
box(-26.8, 0, 9.2, -12.2, .06, 19.8, M.tile, [.22, .20, .30]);
slab(-27.2, 8.8, -11.8, 20.2, UP - .4, UP, M.concrete, CON);
for (const [x, z] of [[-24.4, 16.4], [-21.4, 16.4], [-18.4, 16.4], [-22.9, 11.6], [-20.2, 11.6]]) at(x, 0, z, 1.1, 2, 1.3, M.crate, [.14, .10, .24]);
at(-14.4, 0, 11, 2.4, 1.1, 1.2, M.panel, PAN);
parapet('x', 20.05, -27, -12, [[-14.4, -12]]); parapet('z', -27.05, 9, 20); parapet('x', 8.95, -27, -12, [[-25, -21.8]]); parapet('z', -11.95, 9, 20, [[12.8, 16]]);
at(-19, UP, 14.6, 2.6, 1.3, 2.6, M.panel, [.28, .31, .36]); at(-24.8, UP, 17.8, 1.4, 2.2, 1.4, M.crate, [.16, .24, .32]);
ramp(-12, 20.2, -4, 22.8, 0, UP, 'x-'); slab(-14.4, 20.2, -12, 22.8, UP - .4, UP, M.concrete, CON); box(-14.4, 0, 22.2, -13.8, UP - .4, 22.8, M.trim, DK);

// ---- B: parking deck, south-east
slab(12, 8, 29, 21, UP - .4, UP, M.concrete, [.36, .37, .41]);
for (const x of [12.5, 20.5, 28.5]) for (const z of [8.5, 14.5, 20.5]) box(x - .5, 0, z - .5, x + .5, UP - .4, z + .5, M.hazard, [.40, .36, .22]);
box(16, 0, 20.6, 25, 1.1, 21, M.concrete, CON); box(28.6, 0, 9.4, 29, 1.1, 13.6, M.concrete, CON);
ramp(29, 14.5, 32.6, 23, 0, UP, 'z-'); slab(29, 11, 32.6, 14.5, UP - .4, UP, M.concrete, [.36, .37, .41]); box(32, 0, 11, 32.6, UP - .4, 11.6, M.trim, DK);
rail('x', 8.05, 14, 29, [[18, 21]]); rail('x', 20.95, 12, 29); rail('z', 12.05, 8, 21, [[13, 16]]); rail('z', 28.95, 8, 21, [[11, 14.5]]); rail('x', 11.05, 29, 32.6); rail('z', 32.45, 11, 14.5);
at(17, UP, 13, 2.2, 1.4, 4.4, M.crate, [.10, .26, .36], { car: 1 }); at(24.4, UP, 17.6, 4.4, 1.4, 2.2, M.crate, [.36, .12, .10], { car: 1 }); at(22.4, UP, 10.4, 1.8, 1.1, 1.8, M.crate, [.30, .26, .12]);
at(24.4, 0, 12.4, 2.2, 1.4, 4.4, M.crate, [.30, .30, .34], { car: 1 }); at(16.6, 0, 17.4, 2.2, 1.4, 4.4, M.crate, [.12, .30, .22], { car: 1 });

// ---- central plaza with the holo monument
at(0, 0, 0, 5.2, .5, 5.2, M.concrete, CON); at(0, .5, 0, 3, .7, 3, M.trim, [.18, .19, .24]); at(0, 1.2, 0, 1, 1.4, 1, M.panel, DK);
for (const [x, z, w, d] of [[-7, -5, 4, 1], [7, 5, 4, 1], [-7.6, 4.6, 1, 3.6], [7, -5.4, 1, 3]]) { at(x, 0, z, w, .95, d, M.concrete, [.44, .44, .48]); at(x, .95, z, w - .3, .12, d - .3, M.trim, [.060, .046, .034]); }

// ---- container yard, south
at(-1, 0, 13.4, 6.2, 2.6, 2.5, M.crate, [.10, .30, .42]); at(1.4, 0, 17.2, 6.2, 2.6, 2.5, M.crate, [.42, .16, .08]); at(.4, 2.6, 15, 2.5, 2.6, 6.2, M.crate, [.36, .30, .10]);
at(6.4, 0, 14.6, 1.4, 1.3, 1.4, M.crate, [.19, .23, .22]); at(6.6, 0, 20, 2.5, 2.6, 6.2, M.crate, [.14, .32, .24]); at(-6.4, 0, 16.6, 1.6, 1.3, 1.6, M.crate, [.19, .23, .22]); at(4.4, 0, 12.4, 1.2, 1.1, 1.2, M.crate, [.19, .23, .22]);

// ---- streets: cars, kiosks, machines
at(-3.2, 0, -19.5, 4.4, 1.4, 2.2, M.crate, [.40, .30, .08], { car: 1 }); at(3.6, 0, -23.6, 4.4, 1.4, 2.2, M.crate, [.14, .16, .22], { car: 1 });
at(-32, 0, -2, 2.2, 1.4, 4.4, M.crate, [.30, .08, .14], { car: 1 }); at(31.6, 0, -4, 2.2, 1.4, 4.4, M.crate, [.10, .20, .38], { car: 1 });
at(22, 0, -2, 3.6, 2.9, 2.6, M.panel, [.34, .20, .26]); at(22, 2.9, -2, 4.6, .2, 3.6, M.trim, DK);
at(27, 0, 3, 1.4, 1.2, 2.4, M.crate, [.16, .26, .20]); at(17.8, 0, 3.6, 2.6, 1.1, 1, M.concrete, CON);
at(-16, 0, -1.6, 1, 2.1, 2.6, M.crate, [.40, .10, .18]); at(-13.4, 0, 3.6, 2.8, 1.1, 1, M.concrete, CON); at(-29.4, 0, 6.2, 1.4, 1.2, 2.4, M.crate, [.16, .26, .20]);
at(-31.6, 0, -23.4, 2.6, 2.6, 2.6, M.panel, [.20, .26, .30]); at(30.4, 0, -14.4, 1.6, 1.3, 3.2, M.crate, [.24, .24, .28]); at(-10, 0, -24.4, 1.6, 1.3, 1.6, M.crate, [.19, .23, .22]);
at(20.4, 0, -25.4, 5, 1.1, 1, M.concrete, CON); at(33, 0, 25, 2.4, 2.4, 2.4, M.panel, [.20, .26, .30]); at(-31.8, 0, 23.4, 2.4, 1.2, 1.4, M.crate, [.16, .26, .20]); at(20, 0, 24.8, 2.4, 1.2, 1.4, M.crate, [.30, .12, .12]);
for (const [x, z] of [[-10.4, -8.6], [9.4, 9.2], [-10, 8.4], [17.4, -7.4], [-29.6, -14], [30, 8], [-9.6, 24.6], [9, -18.2], [28.6, -21.4], [-30, 16.6]]) {
  at(x, 0, z, .24, 5, .24, M.trim, [.14, .15, .19]); lamps.push({ x, y: 5, z, w: 1.4, d: 1.4, col: [ICE, WARM][(x + z & 2) >> 1], pow: 26, post: 1 });
}

// ---- lights
lamp(-18, UP - .45, -16.6, 3, .4, WARM, 20); lamp(-22, UP - .45, -11, 4, .4, WARM, 20); lamp(-26, UP - .45, -14, .4, 3, ORG, 14);
lamp(-19.5, UP - .45, 14, 8, .3, VIO, 30); lamp(-24.5, UP - .45, 13, .3, 5, PINK, 22); lamp(-14.2, UP - .45, 17, .3, 4, CYAN, 22);
for (const [x, z] of [[16.5, 11.5], [24.5, 11.5], [16.5, 17.5], [24.5, 17.5]]) lamp(x, UP - .45, z, 3, .35, ICE, 16);
lamp(19, 3.35, -15.5, .5, 7, WARM, 12); lamp(-4, UP - .45, -12.6, 6, .3, CYAN, 16); lamp(12.3, UP - .45, 0, .3, 9, ORG, 16); lamp(-23.4, UP - .45, -3, .3, 6, GRN, 14);
// atlas cells: 0 NOODLES 1 ORBIT(v) 2 ARCADE 3 PARK 4 KRONOS 5 SYNTH(v) 6 24H 7 bowl 8 eye 9 ZERO(v) 10 arrow 11 VOID 12 PIXEL 13 stripes 14 MOTEL(v) 15 DRINK
sign(-20.4, 3.45, -7.72, 's', 5.6, .9, 0, ORG, 9); sign(-16, 7.6, -19.8, 's', 3, 3, 7, PINK, 7); sign(-13.72, 3.4, -18, 'e', 2.2, .7, 6, CYAN, 8);
sign(13.94, 13, -12.4, 'w', 2.6, 10, 1, PINK, 8); sign(19, 4.6, -10.92, 's', 5, 1, 4, CYAN, 8); sign(22.6, 9, -10.92, 's', 2.6, 2.6, 8, VIO, 7); sign(25.06, 12, -15.5, 'e', 2.4, 9, 14, ORG, 7);
sign(-17.4, 3.45, 8.74, 'n', 5.4, .9, 2, PINK, 10); sign(-11.72, 3.45, 14.5, 'e', 3.4, .8, 12, CYAN, 9); sign(-26, 3.4, 20.26, 's', 2, .7, 6, GRN, 7);
sign(20.5, 3.9, 7.8, 'n', 4, .8, 3, CYAN, 9); sign(11.8, 3.9, 18.6, 'w', 3, .7, 10, ORG, 8);
sign(22, 3.6, -.72, 's', 3.4, .8, 15, GRN, 9); sign(-15.46, 1.2, -1.6, 'e', 2.2, 1.6, 13, CYAN, 6);
const e = .06;
sign(-28, 10, -D + e, 's', 6, 6, 8, CYAN, 6); sign(-17, 9, -D - 1.5 + e, 's', 3, 11, 5, VIO, 7); sign(-2, 7.5, -D + e, 's', 11, 3, 11, RED, 7); sign(9, 11, -D - 1 + e, 's', 2.8, 10, 9, CYAN, 7); sign(26, 9, -D + e, 's', 9, 2.6, 4, ORG, 7);
sign(-33, 9, D - e, 'n', 2.8, 10, 14, PINK, 7); sign(-20, 6.6, D + 1.2 - e, 'n', 8, 2.4, 11, CYAN, 7); sign(-1, 8, D - e, 'n', 5, 5, 7, ORG, 7); sign(3.4, 9, D - e, 'n', 2.4, 8, 1, GRN, 6); sign(16, 10, D + 1.5 - e, 'n', 3, 11, 5, PINK, 7); sign(28, 7, D - e, 'n', 8, 2.4, 2, VIO, 8);
sign(-W + e, 9, -21, 'e', 3, 11, 9, ORG, 7); sign(-W - 1.2 + e, 7, -5, 'e', 9, 2.8, 12, PINK, 7); sign(-W + e, 9, 12, 'e', 5.4, 5.4, 8, GRN, 6); sign(-W + e, 6, 22, 'e', 6, 1.8, 4, CYAN, 7);
sign(W - e, 8, -18, 'w', 9, 2.8, 11, VIO, 8); sign(W + 1.4 - e, 10, -1, 'w', 3, 11, 1, CYAN, 7); sign(W - e, 8, 15, 'w', 5, 5, 7, PINK, 7); sign(W - e, 6, 24, 'w', 4, 1.4, 6, ORG, 7);

// ---- jump pads: launch velocity
pads.push({ x: .2, z: -8, vx: 0, vy: 16.7, vz: -5 }, { x: 17.2, z: 5.4, vx: -5.2, vy: 16.7, vz: 0 }, { x: -18.6, z: 3.8, vx: -5, vy: 16.7, vz: 0 }, { x: 8.6, z: 14.8, vx: 5.6, vy: 16.7, vz: 0 });
// ---- pickups
pickups.push({ t: 'over', x: 0, y: UP, z: -12.6 }, { t: 'shield', x: -20.4, y: UP, z: -14.4 }, { t: 'shield', x: 20.6, y: UP, z: 14.6 }, { t: 'shield', x: 19, y: 0, z: -15.5 },
  { t: 'health', x: -17, y: .06, z: -11 }, { t: 'health', x: -14.6, y: .06, z: 14.4 }, { t: 'health', x: 20.4, y: 0, z: 17.6 }, { t: 'health', x: 28, y: 0, z: -9 }, { t: 'health', x: 3.4, y: 0, z: 23.4 }, { t: 'health', x: -4.6, y: 0, z: -22.6 }, { t: 'health', x: -32, y: 0, z: 10 }, { t: 'health', x: 12.2, y: UP, z: -11 });
// ---- spawns: x, y, z, yaw (0 looks north, positive turns left)
for (const [x, y, z, a] of [[-33, 0, -26, -2.4], [33, 0, -25, 2.4], [33.4, 0, 20, .8], [-33, 0, 26, -.8], [0, 0, 25.6, 0], [0, 0, -26, 3.14], [-33, 0, 1.6, -1.57], [33.4, 0, 1, 1.57], [-25.4, .06, -10.4, -2.4], [-22, .06, 18.4, -.8], [26, 0, 9.8, .8], [-16.4, UP, -10, -2.6], [27.8, UP, 19.9, .8], [-15, UP, 18.6, -.6], [-8, 0, 9.6, -.6], [9, 0, -9.6, 2.4], [22, 0, 23.4, .5], [-22, 0, -24.6, 3.14]]) spawns.push({ x, y, z, a });

// ---- things that break (shared/breaks.js). glass: free 1 is a pane standing in its own frame
const breakables = [], brl = (x, z, y = 0) => breakables.push({ k: 'barrel', x, y, z }), crt = (x, z, y = 0, s = 1) => breakables.push({ k: 'crate', x, y, z, s }), ad = (x, z, r, cell, col, y = 0) => breakables.push({ k: 'board', x, y, z, r, cell, col });
for (const [x, z, y] of [[-3.7, -4.6], [4.2, 3.6], [-26.9, -9, .06], [-12.9, -18.2], [13.1, 19.8, UP], [27.7, 16.4, UP], [20, 9.2, UP], [22.7, 16.2], [-26, 10.1, .06], [-13, 18.9, .06], [-10.8, 11.8], [4, 20.6], [-4.7, 11.4], [16.2, -9.8], [25.9, -4], [28.4, -.6], [-10, -11.9, UP], [6, -13.4, UP], [-33.6, -12], [33.6, 10.6], [-20.6, 24.4], [14.6, -25.6]]) brl(x, z, y);
for (const [x, z, y, s] of [[-5.4, 1.4], [5.2, -2.6], [4.1, -3.2, 0, .8], [-23, -9.2, .06], [-11.4, -9.6], [21, -8.8], [22.2, -8.4, 0, .8], [18.4, -1.4], [-2, 21.2], [-8, 13.4], [14.3, 10, UP], [26, 13, UP], [-16.4, 11.6, UP], [-26.4, -9.6, UP], [-32.6, 12.6], [32.6, -9.4], [-6.4, -16.8], [8.2, -20.6], [-26.6, 23.4], [25, 24.4], [33.4, 5.6]]) crt(x, z, y, s);
ad(-9.8, -1.6, 1, 8, CYAN); ad(2.2, 8, 0, 7, PINK); ad(24.8, -9.4, 0, 12, GRN); ad(-6.6, -21.6, 0, 2, VIO); ad(30.8, 4.6, 1, 15, ORG); ad(-30.4, 2.2, 1, 6, PINK);
breakables.push({ k: 'glass', x0: -19.5, x1: -15.5, y0: 1.1, y1: 2.7, z0: -8.04, z1: -7.96 }, { k: 'glass', x0: -20, x1: -15, y0: 1.2, y1: 2.6, z0: 19.96, z1: 20.04 });
for (const [x, z, r] of [[9.2, -5.4, 1], [-19.6, 6.4, 0], [24.4, 5.6, 0], [10.4, 18, 1], [-31, -17, 0], [31, -18.6, 0]]) breakables.push({ k: 'glass', free: 1, x0: x - (r ? .05 : 1.2), x1: x + (r ? .05 : 1.2), y0: 0, y1: 2.2, z0: z - (r ? 1.2 : .05), z1: z + (r ? 1.2 : .05) });
// walls of concrete slabs across long lines of sight; they crumble slab by slab
for (const [x, z, r, n, col] of [[3, -7, 1, 3, CYAN], [11, 4.5, 1, 4, ORG], [-12.5, -26.5, 1, 3, PINK], [10, 25, 1, 3, GRN], [-16.5, 25, 1, 3, PINK], [8, -26, 1, 3, CYAN], [-22.5, 5, 1, 3, GRN], [27.5, -6.5, 0, 3, ORG], [-10, -15, 0, 3, VIO], [6.5, -16, 0, 4, CYAN], [-10, 5, 1, 3, PINK]]) breakables.push({ k: 'wall', x, z, r, n, col });

// containers hanging over the streets
for (const [x, z, r, col] of [[-1, 8, 1, [.42, .10, .05]], [15.5, -3, 1, [.05, .22, .34]], [-20.5, -1, 1, [.36, .24, .04]]]) breakables.push({ k: 'drop', x, z, r, col });

// small round lights: monument hologram, jump pads
const orbs = [{ x: 0, y: 4.2, z: 0, col: CYAN, pow: 26 }, ...pads.map(p => ({ x: p.x, y: .5, z: p.z, col: [1, .5, .16], pow: .9 }))];
root.MAP = { breakables, orbs, W, D, UP, MAT, boxes, ramps, pads, pickups, spawns, signs, lamps, props, solid: boxes.filter(b => !b.nocol) };
})(typeof globalThis !== 'undefined' ? globalThis : self);
