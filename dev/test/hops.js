// How often do bots leave the ground, and why? MAP=0|1, minutes as argument.
require('./load.js'); const T = +(process.argv[2] || 6) * 60, { K, EV, DT } = SIM;
const n = { jump: 0, air: 0, djump: 0, dash: 0, pad: 0, climb: 0, fell: 0, 'jump in a fight': 0, 'shot in the air': 0 }; let alive = 0, off = 0, dist = 0;
const mv = SIM.move; SIM.move = (p, c) => { const x = p.x, z = p.z, e = mv(p, c); alive++; if (!p.g) off++; dist += Math.hypot(p.x - x, p.z - z); if (e & EV.JUMP) n.jump++; if (e & EV.DJUMP) n.djump++; if (e & EV.DASH) n.dash++; if (e & EV.PAD) n.pad++; if (e & EV.CLIMB) n.climb++; return e; };
const cmd = Room.prototype.cmd; Room.prototype.cmd = function (p, c) { const j = n.jump; cmd.call(this, p, c); if (n.jump > j && p.bot?.tgt) n['jump in a fight']++; }; const fire = Room.prototype.fire; Room.prototype.fire = function (p, c) { if (!p.s.g) n['shot in the air']++; return fire.call(this, p, c); };
const r = new Room(() => { }, { diff: 1, goal: 1e9, mode: process.env.MODE }); let kills = 0; r.kill = (k => (q, p, w, h) => { kills++; if (w === 6) n.fell++; k.call(r, q, p, w, h); })(r.kill.bind(r));
for (let t = 0; t < T; t += DT) r.step();
const m = alive * DT / 60; console.log(`map ${process.env.MAP || 0}: per bot and minute`, Object.entries(n).map(([k, v]) => k + ' ' + (v / m).toFixed(2)).join(', '), '| in the air', (off / alive * 100).toFixed(1) + '%', '| speed', (dist / (alive * DT)).toFixed(2), 'm/s | kills', kills, '| minutes', m.toFixed(1));
