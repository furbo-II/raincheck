require('../public/shared/map.js'); require('../public/shared/breaks.js'); require('../public/shared/sim.js'); const t = Date.now(); require('../public/shared/nav.js');
console.log('nodes', NAV.nodes.length, 'reach', NAV.reach.length, 'ms', Date.now() - t);
for (const s of MAP.spawns) { const b = SIM.hitBox(s.x, s.y + .01, s.z), n = NAV.nearest(s.x, s.y, s.z); if (b || !NAV.reach.includes(n)) console.log('BAD spawn', s, b && [b.x0, b.y0, b.z0, b.x1, b.y1, b.z1]); }
for (const s of MAP.pickups) { const b = SIM.hitBox(s.x, s.y + .01, s.z), n = NAV.nearest(s.x, s.y, s.z); if (b || !NAV.reach.includes(n) || Math.abs(n.y - s.y) > .3) console.log('BAD pickup', s, n && n.y, !!b); }
for (const d of MAP.pads) console.log('pad', d.x, d.z, '->', d.land, !!SIM.hitBox(d.x, .01, d.z));
for (const [a, b] of [[[-33, 0, 0], [33, 0, 0]], [[-22, 0, -11], [-22, 4.4, -11]], [[0, 0, 20], [20, 4.4, 14]], [[12, 0, -24], [12, 4.4, -11]], [[0, 0, 24], [-18, 4.4, 12]], [[-18, 4.4, 12], [20, 4.4, 10]]]) { const p = NAV.path(NAV.nearest(...a), NAV.nearest(...b)); console.log(a, b, p ? p.length + ' steps ' + p.filter(e => e.k === 3).length + ' pads' : 'NO PATH'); }
// top-down view
const at = (y0, y1) => { for (let z = -28; z < 28; z += 1) { let s = ''; for (let x = -36; x < 36; x++) { const n = NAV.reach.find(n => n.x === x + .5 && n.z === z + .5 && n.y >= y0 && n.y < y1); s += n ? (n.y > .1 && n.y < 4 ? '+' : '.') : '#'; } console.log(s); } };
if (process.argv[2]) { at(0, 3); console.log(); at(4, 9); }
