'use strict';
// All maps. MAP stays the same object for everyone; useMap swaps its contents and rebuilds what is derived from them:
// the collision grid, bot navigation, zones and light map layout. Those are kept, so going back to a map is quick.
(root => {
const { MAP, SIM } = root, MAPS = root.MAPS = [];
// real lamps are never one pure colour: pull towards white of the same brightness
const real = (c, k) => { const w = c[0] * .35 + c[1] * .5 + c[2] * .15; return [w * 1.05, w, w * .92].map((v, i) => v + (c[i] - v) * k); };
// a map is everything in MAP plus: key, name, note, zones, strips and cables (drawn), vents (steam), env (where reflections are taken)
// Signs: only some have glowing letters, in one of three colours. The others are lit boxes and painted boards, as in any old street.
// look 0 letters, 1 box, 2 board; ink: colour of the letters on it
const NEON = [[.42, .88, 1], [1, .70, .42], [1, .30, .56]], BOX = [[[1, .88, .68], [.50, .04, .03]], [[.78, .94, 1], [.03, .10, .26]], [[1, .80, .48], [.26, .07, .02]]], BOARD = [[[.05, .11, .24], [.60, .11, .06]], [[.46, .31, .07], [.18, .06, .025]], [[.44, .40, .32], [.40, .05, .035]], [[.05, .17, .15], [.56, .50, .38]], [[.32, .055, .045], [.62, .52, .32]]];
const tell = root.signLook = (q, i) => { const icon = q.cell === 7 || q.cell === 8 || q.cell === 10 || q.cell === 13 || q.cell === 31, k = icon ? 0 : [0, 2, 1, 2, 0, 1, 2][i % 7]; q.look = k; if (k) [q.col, q.ink] = k === 1 ? BOX[i % 3] : BOARD[i % 5]; else { const [r, g, b] = q.col, pink = r > g * 1.8 && b > g; q.col = NEON[b > r ? 0 : pink ? (i % 3 ? 0 : 2) : 1]; } if (k === 2) q.pow = .3; return q; };
// light strips: cyan and orange tell the two sides apart, everything else is plain white
const calm = c => c[0] < .2 && c[2] > .9 || c[0] > .9 && c[2] < .2 ? c : [.80, .90, 1];
const addMap = root.addMap = m => { m.id = MAPS.length; m.signs.forEach((q, i) => tell(q, m.pit ? i >> 1 : i)); for (const q of m.lamps) q.col = real(q.col, q.post ? .7 : .22); m.strips = m.strips.map(q => q.map((v, i) => i === 5 ? real(calm(v), .5).map(c => c * .38) : v)); for (const b of m.breakables || []) if (b.k === 'wall') b.col = calm(b.col); m.solid ??= m.boxes.filter(b => !b.nocol); MAPS.push(m); return m; };
root.useMap = i => {
  const m = MAPS[i] || MAPS[0]; if (MAP.id === m.id) return false;
  for (const k of Object.keys(MAP)) delete MAP[k]; Object.assign(MAP, m); root.BREAKS?.build(); SIM.remap();
  if (root.NAV) Object.assign(root.NAV, m.nav ??= root.NAV.make());
  if (root.ZONES) { root.ZONES.splice(0, 99, ...m.zones); root.zoneNodes(); }
  if (root.FACES) Object.assign(root.FACES, m.faces ??= root.FACES.make());
  return true;
};
const CY = [.1, .85, 1], PK = [1, .12, .55], OR = [1, .42, .08], GR = [.2, 1, .45], y = MAP.UP - .2;
const first = addMap({ ...MAP, key: 'block', name: 'Neon block', note: 'Streets, bars and bridges in the rain', zones: root.ZONES ? [...root.ZONES] : [], holo: 1,
  strips: [[-13.8, y, -10.97, 9.6, -10.97, CY], [-13.8, y, -14.23, 9.6, -14.23, CY], [10.57, y, -8, 10.57, 8, OR], [14.03, y, -8, 14.03, 8, OR], [-25.03, y, -7.8, -25.03, 8.8, GR], [-21.77, y, -7.8, -21.77, 8.8, GR], [14, y, 7.97, 29, 7.97, CY], [-27.2, y, 8.77, -25, 8.77, PK], [-21.8, y, 8.77, -11.8, 8.77, PK], [-11.77, y, 8.8, -11.77, 20.2, PK], [-28.2, y, -7.77, -25, -7.77, OR], [-21.8, y, -7.77, -13.8, -7.77, OR], [-13.77, y, -11, -13.77, -7.8, OR]],
  cables: [[-13.8, -9, -9, -28, 9], [10, -27, 14, -13, 10], [-28, 3, -36, 8, 8], [29, 4, 36, -6, 9], [-12, 26, -3, 16, 9]],
  vents: [[-10.6, .02, -5.4], [8.4, .02, 3.2], [-29, .02, -8], [30.4, .02, 6], [-2.6, .02, 21.6], [15.6, .02, -23], [-20, .02, 23.6]], env: [-2, 3.2, 8.4], core: { x: 1.4, y: 0, z: 4.6, wait: [3.5, 4.5] }, gates: [{ x: -33.4, y: 0, z: 8 }, { x: 33.4, y: 0, z: 3 }], light: () => BAKED,
  nav: root.NAV && { ...root.NAV }, faces: root.FACES && { ...root.FACES } });
Object.assign(MAP, first); for (const b of MAP.brk || []) if (b.k === 'wall') b.col = calm(b.col); else if (b.k === 'sign') b.col = MAP.signs[b.sign].col; // these were made before the colours were final
})(typeof globalThis !== 'undefined' ? globalThis : self);
