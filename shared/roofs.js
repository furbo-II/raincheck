'use strict';
// The rooftops: islands above the clouds, joined by bridges, a deck under the helipad and gaps to leap.
// Falling off costs the round. Everything is built twice, turned by half a circle, so both sides are equal.
(root => {
const { MAT: M, W, D, UP } = root.MAP, boxes = [], ramps = [], pads = [], pickups = [], spawns = [], signs = [], lamps = [], strips = [], cables = [], vents = [], leaps = [], FLIP = { n: 's', s: 'n', e: 'w', w: 'e' };
const CON = [.44, .44, .48], DK = [.22, .23, .28], PAN = [.38, .40, .46], TAR = [.20, .205, .23], CYAN = [.10, .85, 1], PINK = [1, .12, .55], ORG = [1, .42, .08], VIO = [.55, .20, 1], GRN = [.20, 1, .45], WARM = [1, .72, .42], ICE = [.65, .85, 1], DEEP = -46, LOW = -3.6;
const one = (x0, y0, z0, x1, y1, z1, mat, tint, o = {}) => boxes.push({ x0: Math.min(x0, x1), y0, z0: Math.min(z0, z1), x1: Math.max(x0, x1), y1, z1: Math.max(z0, z1), mat, tint, ...o });
// east: tint for the turned copy
const box = (x0, y0, z0, x1, y1, z1, mat, tint, o = {}, east = tint) => { one(x0, y0, z0, x1, y1, z1, mat, tint, o); one(-x1, y0, -z1, -x0, y1, -z0, mat, east, o); };
const at = (x, y, z, w, h, d, mat, tint, o, east) => box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, mat, tint, o, east);
const ramp = (x0, z0, x1, z1, y0, y1, dir, tint = [.42, .43, .48]) => ramps.push({ x0, z0, x1, z1, y0, y1, dir, tint }, { x0: -x1, z0: -z1, x1: -x0, z1: -z0, y0, y1, dir: dir[0] + (dir[1] === '+' ? '-' : '+'), tint });
const wall = (axis, c, a, b, y0, y1, open, mat, tint, th = .4) => {
  const put = (p, q, r, s) => { if (q - p > .01 && s - r > .01) axis === 'x' ? box(p, r, c - th / 2, q, s, c + th / 2, mat, tint) : box(c - th / 2, r, p, c + th / 2, s, q, mat, tint); };
  let p = a; for (const [o0, o1, b0, b1] of open) { put(p, o0, y0, y1); put(o0, o1, y0, b0); put(o0, o1, b1, y1); p = o1; } put(p, b, y0, y1);
};
const rail = (axis, c, a, b, y = 0, h = .95) => wall(axis, c, a, b, y, y + h, [], M.trim, [.20, .21, .26], .3);
const slab = (x0, z0, x1, z1, y0, y1, mat, tint, h) => { const s = (p, q, r, t) => { if (r - p > .01 && t - q > .01) box(p, y0, q, r, y1, t, mat, tint); }; if (!h) return s(x0, z0, x1, z1); const [a, b, c, d] = h; s(x0, z0, x1, b); s(x0, d, x1, z1); s(x0, b, a, d); s(c, b, x1, d); };
const sign = (x, y, z, face, w, h, cell, col, pow = 6, east = col) => signs.push({ x, y, z, face, w, h, cell, col, pow }, { x: -x, y, z: -z, face: FLIP[face], w, h, cell, col: east, pow });
const lamp = (x, y, z, w, d, col, pow = 9, east = col) => lamps.push({ x, y, z, w, d, col, pow }, { x: -x, y, z: -z, w, d, col: east, pow });
const strip = (x0, y, z0, x1, z1, col, east = col) => strips.push([x0, y, z0, x1, z1, col], [-x1, y, -z1, -x0, -z0, east]);
const pick = (t, x, y, z) => pickups.push({ t, x, y, z }, { t, x: -x, y, z: -z });
const spawn = (x, y, z, a) => spawns.push({ x, y, z, a }, { x: -x, y, z: -z, a: a > 0 ? a - Math.PI : a + Math.PI });
const pad = (x, y, z, vx, vy, vz) => pads.push({ x, y, z, vx, vy, vz }, { x: -x, y, z: -z, vx: -vx, vy, vz: -vz });
// a roof on top of its tower. edge: colour of the light that marks the drop
const roof = (x0, z0, x1, z1, f, tint, edge, east) => { box(x0, -.6, z0, x1, 0, z1, M.asphalt, TAR); box(x0 + .3, DEEP, z0 + .3, x1 - .3, -.6, z1 - .3, f, tint, { den: .8 }); for (const [a, b, c, d] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) strip(a, -.12, b, c, d, edge, east); };

// ---- landings, west and east
roof(-35, -14, -21, 14, M.facadeA, [.28, .30, .38], CYAN, ORG); roof(-35, -24, -26, -14, M.facadeA, [.28, .30, .38], CYAN, ORG);
rail('z', -34.85, -24, 14); rail('x', 13.85, -35, -21); rail('x', -23.85, -35, -26); rail('z', -26.15, -24, -17.6); rail('z', -21.15, -8, -2.4); rail('z', -21.15, 6.8, 9.6);
// control house, roof reached by jump pad
wall('z', -27, 5, 13, 0, UP - .4, [[8, 10.6, 0, 2.8]], M.panel, PAN); wall('x', 5, -34, -27, 0, UP - .4, [[-32.4, -29.6, 0, 2.8]], M.panel, PAN); wall('z', -34, 5, 13, 0, UP - .4, [[7, 11, 1.2, 2.7]], M.panel, PAN); wall('x', 13, -34, -27, 0, UP - .4, [[-32, -29, 1.2, 2.7]], M.panel, PAN);
slab(-34.2, 4.8, -26.8, 13.2, UP - .4, UP, M.concrete, CON); rail('z', -34.05, 4.8, 13.2, UP); rail('x', 13.05, -34.2, -26.8, UP); rail('x', 4.95, -34.2, -30.4, UP);
at(-31, 0, 10.6, 2.6, 1.05, 1.1, M.wood, [.36, .22, .15]); at(-31.6, UP, 8.4, 1.8, 1.3, 1.8, M.panel, [.30, .33, .38]); pad(-24.4, 0, 9.3, -5, 16.7, 0);
// antenna house, ramp to its roof, catwalk to the greenhouse
wall('x', -17, -35, -28, 0, UP - .4, [[-31.6, -29, 0, 2.8]], M.concrete, [.36, .34, .40]); wall('z', -28, -24, -17, 0, UP - .4, [[-22.2, -19.6, 0, 2.8]], M.concrete, [.36, .34, .40]); wall('x', -23.8, -35, -28, 0, UP - .4, [], M.concrete, [.36, .34, .40]); wall('z', -34.8, -24, -17, 0, UP - .4, [[-22, -19, 1.2, 2.6]], M.concrete, [.36, .34, .40]);
slab(-35, -24, -27.8, -16.8, UP - .4, UP, M.concrete, CON); ramp(-34.6, -16.8, -32, -8.8, 0, UP, 'z-'); rail('x', -23.85, -35, -27.8, UP); rail('z', -34.85, -24, -16.8, UP); rail('x', -16.95, -31.8, -27.8, UP); rail('z', -27.95, -20, -16.8, UP);
at(-31, UP, -21, 1.6, 1.4, 1.6, M.trim, DK); at(-31, UP + 1.4, -21, .3, 9, .3, M.trim, DK); at(-33.2, 0, -18.6, 1.4, 1.2, 1.4, M.crate, [.16, .26, .32], {}, [.34, .20, .14]);
slab(-27.8, -22.6, -12, -20.2, UP - .3, UP, M.panel, [.32, .34, .40]); rail('x', -22.45, -27.8, -22, UP); rail('x', -20.35, -20, -14.4, UP); strip(-27.8, UP - .15, -22.62, -12, -22.62, VIO); strip(-27.8, UP - .15, -20.18, -12, -20.18, VIO);
// cover on the landing
at(-24.2, 0, -10, 2.5, 2.6, 5, M.crate, [.10, .30, .42], {}, [.44, .20, .08]); at(-25.6, 0, .2, .9, 1.1, 3.6, M.concrete, CON); at(-30, 0, -5, 2.6, 1.5, 2.6, M.panel, [.32, .35, .40]); at(-29, 0, 1.4, 1.4, 1.2, 1.4, M.crate, [.16, .26, .32], {}, [.34, .20, .14]); at(-29.6, 0, -11.6, 1.6, 2.2, 1.6, M.panel, [.30, .33, .38]);

// ---- greenhouse roof to the north, pump house to the south
roof(-14, -27, 10, -15, M.facadeC, [.26, .30, .36], VIO, VIO);
rail('x', -26.85, -14, 10); rail('z', -13.85, -27, -17.8); rail('z', 9.85, -27, -18.2); rail('x', -15.15, -13.8, -8); rail('x', -15.15, 6.4, 9.8);
wall('x', -18, -12, -3, 0, UP - .4, [[-9.4, -6.6, 0, 2.8]], M.panel, PAN); wall('z', -3, -26, -18, 0, UP - .4, [[-21.8, -19.2, 0, 2.8]], M.panel, PAN); wall('z', -12, -26, -18, 0, UP - .4, [[-21.6, -19, 0, 2.8]], M.panel, PAN); wall('x', -26, -12, -3, 0, UP - .4, [[-10.6, -4.4, 1.1, 2.9]], M.panel, PAN);
slab(-12.2, -26.2, -2.8, -17.8, UP - .4, UP, M.concrete, CON, [-9, -23.2, -6, -20.8]); ramp(-2.8, -26.2, 5, -23.6, 0, UP, 'x-');
rail('x', -26.05, -12.2, -2.8, UP); rail('x', -17.95, -12.2, -8, UP); rail('z', -2.95, -23.4, -20.4, UP); rail('z', -12.05, -26.2, -22.8, UP);
at(-10.4, 0, -24.4, 1.2, .9, 2.4, M.wood, [.15, .115, .085]); at(-4.6, 0, -24.2, 1.2, .9, 2.6, M.wood, [.15, .115, .085]); at(-7.5, 0, -19.6 - 4.8, 1.6, .9, 1.2, M.wood, [.15, .115, .085]);
at(7.4, 0, -20, 2.8, 3.4, 2.8, M.crate, [.30, .32, .36]); at(1.4, 0, -19.4, 3.6, 1.1, 1.2, M.concrete, CON); at(7.8, 0, -25, 2.4, 1.2, 1.4, M.crate, [.19, .23, .22]); at(-11.6, 0, -16.4, 1.4, 1.2, 1.4, M.crate, [.19, .23, .22]);

// ---- stepping towers, only for those who leap
roof(-18.5, 10, -13.5, 18, M.facadeB, [.34, .28, .32], GRN, GRN); at(-16, 0, 15.6, 1.6, 1.2, 1.6, M.panel, [.30, .33, .38]);

// ---- helipad with the engine deck below. These sit in the middle, so they are not doubled
one(-8, -.6, -8, 8, 0, 8, M.asphalt, TAR); one(-13, LOW - .6, -8, 13, LOW, 8, M.panel, [.32, .33, .38]); one(-6.5, DEEP, -5, 6.5, LOW - .6, 5, M.facadeB, [.30, .28, .36], { den: .8 });
for (const x of [-7.2, 7.2]) for (const z of [-7.2, 7.2]) one(x - .45, LOW, z - .45, x + .45, -.6, z + .45, M.hazard, [.42, .38, .24]);
for (const s of [1, -1]) { strips.push([-8, -.3, 8.02 * s, 8, 8.02 * s, ICE], [8.02 * s, -.3, -8, 8.02 * s, 8, ICE], [-13, LOW - .2, 8.02 * s, 13, 8.02 * s, WARM], [13.02 * s, LOW - .2, -8, 13.02 * s, 8, WARM]); }
at(-5, 0, -5.6, 3, 1, .8, M.concrete, [.46, .46, .50]); at(5.8, 0, -4, .8, 1, 2.8, M.concrete, [.46, .46, .50]); at(-3.4, 0, 3.6, 1.7, 1.9, 1.7, M.crate, [.12, .28, .36], {}, [.40, .20, .10]);
at(-4.2, LOW, 0, 1.2, 1.6, 3.4, M.panel, [.30, .33, .38]); at(-1.6, LOW, -4.8, 2.6, 1.1, 1.2, M.panel, [.30, .33, .38]); at(-8.6, LOW, 1.2, 1, 1.1, 2.4, M.concrete, CON); rail('x', -7.85, -13, -4.4, LOW); rail('x', -7.85, 4, 13, LOW); rail('z', -12.85, -8, 3.6, LOW);
pad(-11, LOW, -5.2, 4.6, 15.6, 2.2);

// ---- ways across
const deck = [.36, .38, .44];
box(-21, -.4, -2.2, -8, 0, 2.2, M.panel, deck); rail('x', -2.05, -18.4, -14.6); rail('x', 2.05, -14.4, -10.6); strip(-21, -.2, -2.22, -8, -2.22, CYAN, ORG); strip(-21, -.2, 2.22, -8, 2.22, CYAN, ORG);
box(-26, -.4, -17.6, -14, 0, -15, M.panel, deck); rail('x', -17.45, -22.4, -17.6); strip(-26, -.2, -17.62, -14, -17.62, VIO); strip(-26, -.2, -14.98, -14, -14.98, VIO);
box(3, -.4, -15, 6, 0, -8, M.panel, deck); strip(2.98, -.2, -15, 2.98, -8, VIO); strip(6.02, -.2, -15, 6.02, -8, VIO);
ramp(-4, -15, -1, -8, LOW, 0, 'z-'); ramp(-21, 4, -13, 6.6, LOW, 0, 'x-');
// places where bots jump across, there and back: x, z on one side, x, z on the other
for (const [x, z, X, Z] of [[-21.5, 12.5, -18, 12.5], [-14, 16.5, -9.5, 16.5]]) leaps.push([x, z, X, Z], [-x, -z, -X, -Z]);

// ---- lights and signs
lamp(-30.5, UP - .45, 9, 4, .4, CYAN, 18, ORG); lamp(-31, UP - .45, -20.4, .4, 4, VIO, 26); lamp(-7.5, UP - .45, -24.6, 6, .35, GRN, 8, CYAN); lamp(-4.4, UP - .45, -19.6, .35, 2.4, WARM, 16);
for (const [x, z] of [[-9.8, 0], [-4, -6], [-4, 5]]) lamp(x === -9.8 ? -6.6 : x, -.65, z, x === -9.8 ? .4 : 3, x === -9.8 ? 6 : .4, WARM, 18, ICE);
for (const [x, z, c] of [[-22.2, -13, ICE], [-33.6, 3.4, ICE], [-12.6, -17.2 - 9, WARM], [9, -16.2, WARM]]) { at(x, 0, z, .24, 5, .24, M.trim, [.14, .15, .19]); lamps.push({ x, y: 5, z, w: 1.4, d: 1.4, col: c, pow: 20, post: 1 }, { x: -x, y: 5, z: -z, w: 1.4, d: 1.4, col: c, pow: 20, post: 1 }); }
sign(-26.74, 3.4, 9.3, 'e', 3, .8, 10, CYAN, 9, ORG); sign(-27.74, 3.35, -20.9, 'e', 2.4, .7, 6, VIO, 8); sign(-8, 3.4, -17.74, 's', 3.4, .8, 15, GRN, 9, CYAN); sign(7.4, 1.8, -18.56, 's', 2.4, 2.4, 8, PINK, 7);
sign(-16, 1.9 - 4.6, 18.02, 's', 4, 2.6, 12, GRN, 7);
sign(-20.96, -5.5, -8, 'e', 7, 3, 4, CYAN, 7, ORG); sign(2, -4.6, -14.96, 's', 10, 2.6, 2, PINK, 7, VIO);
pick('health', -29, 0, 11.6); pick('health', -7.5, 0, -19.8); pick('health', -11.4, LOW, 0); pick('health', -29.6, 0, -8.4); pick('shield', -16, 0, 12.4); pick('shield', -30, UP, -18.6); pickups.push({ t: 'over', x: 0, y: LOW, z: 0 });
for (const s of [[-33.4, 0, -4, -1.57], [-33, 0, 2.6, -1.57], [-23, 0, -13, -2.2], [-30.6, 0, -13.6, -2], [-28.6, 0, 7, -1.57], [-30, 0, -21.6, -2.6], [-22.4, 0, 3.2, -1.2], [-12.6, 0, -24.4, -2.6], [-1, 0, -22, 3.1], [9, 0, -22.6, 2.4], [-32.6, UP, 11.6, -1], [2.6, 0, -16.4, 3.1]]) spawn(...s);
vents.push([-31.8, .02, -1.6], [31.8, .02, 1.6], [4.6, .02, -21.6], [-4.6, .02, 21.6], [-16, 1.22, 15.6], [16, 1.22, -15.6]);
cables.push([-30, 14, -16, 18, 6], [30, -14, 16, -18, 6], [-3, -26, -14, -33, 9], [3, 26, 14, 33, 9]);

// ---- things that break
const breakables = [], brk = (k, x, z, y = 0, o = {}) => breakables.push({ k, x, y, z, ...o }, { k, x: -x, y, z: -z, ...o });
for (const [x, z, y] of [[-22.4, -6.6], [-27.6, 2.6], [-33.6, -7.6], [-29, 8.4], [-4.2, -22.2], [3, -18], [6.8, -16.4], [-15, 14.2], [-9.4, 5, LOW], [-5.6, -6.4, LOW], [-6.6, 6.6], [-29, -22, UP]]) brk('barrel', x, z, y);
for (const [x, z, y, s] of [[-26.2, -7], [-26.4, -5.9, 0, .8], [-22.6, 8.2], [-29.6, 12, UP], [-.4, -17.4], [4.8, -22], [-7.2, -.6, 0, .8], [-10.6, 2.8, LOW], [-3.6, 4.8, LOW], [-10.8, -21, UP], [-17.6, 11.2]]) brk('crate', x, z, y, { s: s || 1 });
brk('board', -27.4, -10, 0, { r: 0, cell: 6, col: CYAN }); brk('board', -5.6, -16.4, 0, { r: 0, cell: 7, col: PINK });
for (const [x, z, r, n, col, y] of [[-10.4, -.1, 1, 3, CYAN], [-19.8, -10.6, 0, 3, VIO], [-24.6, 5, 1, 3, ORG], [4.6, -19.4, 1, 3, PINK]]) brk('wall', x, z, y || 0, { r, n, col });
brk('drop', -5.4, -3.7, 0, { r: 0, col: [.36, .24, .04] });
const glass = (x0, x1, z0, z1, y0, y1, free = 0) => breakables.push({ k: 'glass', free, x0, x1, y0, y1, z0, z1 }, { k: 'glass', free, x0: -x1, x1: -x0, y0, y1, z0: -z1, z1: -z0 });
glass(-10.6, -4.4, -26.04, -25.96, 1.1, 2.9); glass(-34.04, -33.96, 7, 11, 1.2, 2.7); glass(-18.4, -14.6, 1.98, 2.02, 0, 1.6, 1); glass(-8.6, -3.2, -20.38, -20.32, UP, UP + 1.6, 1);

// ---- the city around, drawn only: tops near and far, all standing in the clouds
const F = [M.facadeA, M.facadeB, M.facadeC], far = (x, z, w, d, h, i) => { one(x - w / 2, DEEP, z - d / 2, x + w / 2, h, z + d / 2, F[i % 3], [[.24, .24, .32], [.32, .25, .28], [.22, .28, .32]][i % 3], { nocol: 1, far: 1 }); one(x - w / 4, h, z - d / 4, x + w / 4, h + 2.5, z + d / 4, M.trim, DK, { nocol: 1, far: 1 }); };
[[-24, -40, 15, 12, 9], [10, -46, 14, 14, 25], [26, -40, 13, 11, 5], [38, -46, 14, 14, 34], [-46, -42, 14, 14, 30], [52, -22, 14, 16, 12], [54, 2, 14, 14, 28], [50, 26, 13, 16, 7], [-51, -16, 13, 16, 8], [-55, 8, 14, 16, 32], [-51, 32, 14, 14, 14], [24, 41, 15, 12, 11], [-10, 46, 14, 14, 29], [-26, 40, 13, 11, 4], [-38, 48, 14, 14, 24], [44, 48, 14, 14, 38],
  [-80, -60, 18, 18, 46], [-46, -80, 18, 16, 38], [28, -80, 20, 18, 56], [76, -52, 18, 18, 30], [88, 6, 18, 20, 52], [78, 58, 18, 18, 36], [14, 80, 20, 18, 48], [-34, 82, 18, 18, 60], [-82, 48, 18, 18, 34], [-92, -8, 18, 20, 44]].forEach((q, i) => far(...q, i));
const e = .08; sign(-24, 3, -34 + e, 's', 8, 8, 8, PINK, 7, CYAN); sign(10, 13, -39 + e, 's', 4, 18, 5, VIO, 7, ORG); sign(26, 0, -34.5 + e, 's', 10, 3, 11, ORG, 7, PINK); sign(-44.5 + e, 1.5, -16, 'e', 10, 3.2, 12, PINK, 7, GRN); sign(-48 + e, 16, 8, 'e', 4.4, 18, 1, ORG, 7, CYAN);

const zone = (name, x0, z0, x1, z1, by, h, y0 = by - .5) => ({ name, x0, z0, x1, z1, by, y0, y1: by + h });
const paint = ({ g, P, X, Z, S, W, Y }) => { // roof markings
  g.strokeStyle = Y; g.lineWidth = 8; g.beginPath(); g.arc(X(0), Z(0), 6.2 * S, 0, 7); g.stroke(); g.lineWidth = 3; g.beginPath(); g.arc(X(0), Z(0), 6.7 * S, 0, 7); g.stroke(); for (const x of [-1.9, 1.3]) P(W, x, -2.6, .6, 5.2); P(W, -1.9, -.3, 3.8, .6);
  const c = 'rgba(90,215,255,.6)', o = 'rgba(255,150,60,.6)', v = 'rgba(180,120,255,.55)'; for (const [s, k] of [[1, c], [-1, o]]) { for (let i = 0; i < 9; i++) { const z = -12.6 + i * 2.9; P(k, s > 0 ? -22 : 21.7, s > 0 ? z : -z - 1.6, .3, 1.6); } g.fillStyle = k; g.font = `800 ${3 * S}px "Big Shoulders Display",Impact,sans-serif`; g.textAlign = 'center'; g.save(); g.translate(X(-27.8 * s), Z(-2 * s)); g.rotate(s > 0 ? 1.57 : -1.57); g.fillText(s > 0 ? 'WEST' : 'EAST', 0, 0); g.restore(); for (let i = 0; i < 10; i++) P(v, s > 0 ? -13 + i * 2.3 : 13 - i * 2.3 - 1.2, s > 0 ? -15.9 : 15.7, 1.2, .2); }
};
root.addMap({ breakables, key: 'roofs', name: 'High roofs', note: 'Towers above the clouds. Mind the edge', MAT: M, W, D, UP, boxes, ramps, pads, pickups, spawns, signs, lamps, props: [], strips, cables, vents, leaps, paint,
  orbs: pads.map(p => ({ x: p.x, y: p.y + .5, z: p.z, col: [1, .5, .16], pow: .9 })), pit: -15, well: [13, 8] /* half size of the sunken deck around the middle */, core: { x: 0, y: 0, z: 0, tough: .4 }, gates: [{ x: -31.6, y: 0, z: -1.4 }, { x: 31.6, y: 0, z: 1.4 }], home: [0, 0, 0], env: [-2, 3, 7], rain: false, probeY: [-2.4, 1, 5.4, 8],
  ex: 1, vol: [-4.6, 1.1], mist: .0008, sky: [[.030, .066, .076], [.005, .011, .018], [.060, .014, .046], [.004, .052, .060], [.018, .032, .038]], sun: { dir: [-.2, .3, -.933], col: [.20, .40, .50], soft: 1 }, bake: { zenith: [.016, .030, .038], horizon: [.034, .052, .058], sun: [.62, 1.02, 1.20] },
  zones: [zone('Helipad', -8, -8, 8, 8, 0, 3.4), zone('Engine deck', -13, -8, 13, 8, LOW, 2.9), zone('Greenhouse', -12, -26, -3, -18, 0, 3.9), zone('Pump house', 3, 18, 12, 26, 0, 3.9), zone('West landing', -31.5, -10, -21, 4, 0, 3.4), zone('East landing', 21, -4, 31.5, 10, 0, 3.4)],
  light: () => typeof BAKED2 !== 'undefined' ? BAKED2 : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'assets/baked-roofs.js?v=' + (typeof V === 'undefined' ? 0 : V); s.onload = () => ok(BAKED2); s.onerror = () => no(new Error('light')); document.head.append(s); }) });
})(typeof globalThis !== 'undefined' ? globalThis : self);
