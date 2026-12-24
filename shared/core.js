'use strict';
// Core run: two teams, one power core in the middle. Carry it into the other team's gate.
// Whoever carries it is slower, cannot dash, is shown to everyone, and burns when holding it for too long, so nobody can sit on it.
// The room calls these hooks; everything else about a match stays in room.js.
(root => {
const { MAP, SIM, NAV } = root, DT = SIM.DT;
const GOALS = 3, HOT = 22, BURN = 7, LOOSE = 10, WAIT = 4, LOCK = 12, EXTRA = 90, REACH = 1.7, TOUGH = .6; // goals to win; seconds until the core burns, damage a second then, seconds until a dropped core returns, seconds until a new core, seconds the gates stay shut after a new core is first taken; extra time; share of the damage that reaches a carrier
// st: 0 in the middle, 1 lying somewhere, 2 carried, 3 a new one is on its way
const reset = r => { r.core = { st: 3, x: MAP.core.x, y: MAP.core.y, z: MAP.core.z, by: 0, t: WAIT, o: LOCK, run: 0, g: [0, 0], last: 0, extra: 0 }; };
const say = (r, e, o = {}) => r.all({ k: 'core', e, g: r.core.g, ...o });
const home = (r, st = 0) => { const c = r.core; Object.assign(c, { st, x: MAP.core.x, y: MAP.core.y, z: MAP.core.z, by: 0, t: st === 3 ? WAIT : 0 }); };
const drop = (r, p) => { // on death, or when the carrier leaves
  const c = r.core; if (c.st !== 2 || c.by !== p.id) return; p.s.load = 0; c.last = p.id; c.by = 0;
  if (MAP.pit && !SIM.floor(p.s.x, p.s.y + .1, p.s.z, 9)) { home(r); say(r, 'back', { id: p.id }); return; }
  const h = SIM.ray(p.s.x, p.s.y + .5, p.s.z, 0, -1, 0, 12); c.st = 1; c.t = LOOSE; c.x = p.s.x; c.y = h ? p.s.y + .5 - h.t : p.s.y; c.z = p.s.z; say(r, 'drop', { id: p.id });
};
const step = r => {
  const c = r.core, P = r.pl.get(c.by); if (c.st === 3 && (c.t -= DT) <= 0) { home(r); c.o = LOCK; c.run = 0; say(r, 'new'); }
  if (c.run && c.o > 0 && (c.o -= DT) <= 0) { c.o = 0; say(r, 'open'); }
  if (c.st === 2) {
    if (!P) { home(r); say(r, 'back', {}); return; } c.x = P.s.x; c.y = P.s.y; c.z = P.s.z; const was = c.t; c.t -= DT; if (was > 0 && c.t <= 0) say(r, 'hot', { id: P.id });
    if (c.t <= 0 && r.tick % 30 === 0) { P.prot = 0; r.hurt(P, null, BURN / 2, 0, P.s.x, P.s.z, 10); if (c.st !== 2) return; }
    const G = MAP.gates[1 - P.team]; if (Math.hypot(G.x - c.x, G.z - c.z) < REACH && !c.o && Math.abs(G.y - c.y) < 1.6) { c.g[P.team]++; P.score += 20; P.cap++; P.s.load = 0; home(r, 3); say(r, 'goal', { id: P.id, tm: P.team }); }
    return;
  }
  if (c.st === 1 && (c.t -= DT) <= 0) { home(r); say(r, 'back', {}); }
  if (c.st < 2) for (const p of r.pl.values()) if (p.hp > 0 && Math.hypot(p.s.x - c.x, p.s.z - c.z) < 1.25 && p.s.y - c.y < 1.7 && c.y - p.s.y < 1.2) { c.st = 2; c.by = p.id; c.t = HOT; c.run = 1; p.s.load = 1; p.prot = 0; if (c.last !== p.id) p.score += 2; c.last = p.id; say(r, 'take', { id: p.id, tm: p.team }); break; }
};
// result: null while the match goes on. A tie gets extra time in which the next goal wins, then it is a draw
const over = r => { const c = r.core, [a, b] = c.g, lead = a === b ? -1 : a > b ? 0 : 1; if (Math.max(a, b) >= GOALS) return { tm: lead }; if (r.left > 0) return null; if (lead < 0 && !c.extra) { c.extra = 1; r.left = EXTRA; say(r, 'extra'); return null; } return { tm: lead }; };
// where a bot wants to be. rank: its place among the living bots of its team by distance to the core
const near = (x, y, z, d) => NAV.nearest(x + (Math.random() - .5) * d, y, z + (Math.random() - .5) * d) || NAV.nearest(x, y, z);
const goal = (r, p) => {
  const c = r.core, own = MAP.gates[p.team], foe = MAP.gates[1 - p.team]; if (c.by === p.id) return c.o > 1.5 ? near(foe.x + (c.x - foe.x) * .3, foe.y, foe.z + (c.z - foe.z) * .3, 5) : NAV.nearest(foe.x, foe.y, foe.z);
  const dist = q => Math.hypot(q.s.x - c.x, q.s.z - c.z) + Math.abs(q.s.y - c.y) * 2; let rank = 0, n = 0; for (const q of r.pl.values()) if (q !== p && q.hp > 0 && q.team === p.team) { n++; if (dist(q) < dist(p)) rank++; }
  if (c.st === 2) { const P = r.pl.get(c.by), mine = P && P.team === p.team;
    if (mine) return rank === n && n > 1 ? near(own.x, own.y, own.z, 9) : rank === 1 ? near((c.x + foe.x) / 2, foe.y, (c.z + foe.z) / 2, 6) : near(c.x, c.y, c.z, 6); // escort, one ahead, one at home
    return rank < 2 ? near(c.x, c.y, c.z, 1.5) : near(own.x + (c.x - own.x) * .3, own.y, own.z + (c.z - own.z) * .3, 5); } // two hunt, the rest cut off the way
  return rank === n && n > 1 ? near(own.x + (c.x - own.x) * .35, own.y, own.z + (c.z - own.z) * .35, 8) : NAV.nearest(c.x, c.y, c.z);
};
// spawn on your own half, neither in front of an enemy nor right next to the core
const spawnAt = (r, p, s, clear) => Math.min(clear, 22) + (Math.sign(s.x) === Math.sign(MAP.gates[p.team].x) ? 30 + Math.min(18, Math.abs(s.x)) * .4 : 0) - Math.max(0, 29 - Math.hypot(s.x - MAP.core.x, s.z - MAP.core.z)) * 2;
root.CORE = { LOCK, TOUGH, GOALS, HOT, LOOSE, REACH, reset, step, drop, over, goal, spawnAt };
})(typeof globalThis !== 'undefined' ? globalThis : self);
