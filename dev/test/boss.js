// Plays matches between bots with the spider tank and prints how the fight goes. MAP=1 MODE=core TEAMS=1. node test/boss.js [matches] [difficulty] [bots 1..8]
require('./load.js');
const BOSS_PER = 75, N = +(process.argv[2] ?? 4), diff = +(process.argv[3] ?? 1), max = +(process.argv[4] ?? 8), S = { down: 0, left: 0, none: 0, end: 0 }, secs = [], dead = {}, gun = { shots: 0, hits: 0 }, attacks = {}, pts = [], parts = [0, 0, 0, 0], slow = [], still = [], share = []; let ticks = 0, spent = 0, off = 0, high = 0;
const A = Object.keys(BOSS.A);
for (let m = 0; m < N; m++) {
  let came = 0, over = 0, why = 'none', prev = 0, px = 0, pz = 0, pt = 0, idle = 0; const cause = {};
  const r = new Room((id, x) => { }, { diff, max, boss: 1, teams: !!process.env.TEAMS, mode: process.env.MODE, bossNow: process.env.NOW ? 1 : 0 }); const all = r.all.bind(r);
  r.all = (x, n) => { if (x.k === 'boss') { if (x.e === 'come') came = r.t; if (x.e === 'down') { why = 'down'; over = r.t; share.push([...r.boss.dmg.values()].sort((a, b) => b - a).map(v => Math.round(v / BOSS_PER))); } if (x.e === 'leave') { why = 'left'; over = r.t; left.push(Math.round(r.boss.hp / r.boss.max * 100)); } if (x.e === 'shot') { gun.shots++; if (x.n === 1) gun.hits++; } } if (x.k === 'die' && x.w > 10) { const k = x.by ? 'end' : ['gun', 'rocket', 'crushed'][x.w - 11]; dead[k] = (dead[k] || 0) + 1; } all(x, n); };
  const left = r.leftHp = []; const hurt = BOSS.hurt;
  while (r.state === 'play') {
    const b = r.boss, t0 = process.hrtime.bigint(); r.step(); const dt = Number(process.hrtime.bigint() - t0) / 1e6; if (r.boss) { ticks++; spent += dt; slow.push(dt); const q = r.boss; if (q.act !== prev) { attacks[A[q.act]] = (attacks[A[q.act]] || 0) + 1; prev = q.act; } if (q.y > high) high = q.y; if (!BOSS.ways().at(q.x, q.gy, q.z) && q.act !== BOSS.A.AIR) off++; if (r.t - pt > 5) { if (pt && Math.hypot(q.x - px, q.z - pz) < 1) idle++; pt = r.t; px = q.x; pz = q.z; } }
  }
  S[why]++; if (came) secs.push(Math.round((over || r.t) - came - BOSS.WARN) + (why === 'left' ? 'L' + left[0] : why === 'down' ? '' : 'E')); still.push(idle); pts.push(`${Math.round(came)}s of ${Math.round(r.t)}s`);
}
slow.sort((a, b) => a - b); console.log(MAP.name, 'fights', S, 'seconds (L: got away with % left, E: match ended)', secs.join(' '), '\narrived', pts.join(', '), '\npoints by share', share.map(s => s.join('/')).join('  '), '\ndied by it', dead, 'gun', gun, 'hit', (gun.hits / gun.shots * 100).toFixed(0) + '%', '\nphases', attacks, 'per fight', '\noff its ways', (off / ticks * 100).toFixed(1) + '%', '5 s without moving', still.join(' '), 'highest', high.toFixed(1), '\nstep ms', (spent / ticks).toFixed(3), '99%', slow[slow.length * .99 | 0]?.toFixed(2), 'max', slow.at(-1)?.toFixed(2));
