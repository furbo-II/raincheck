// Plays whole matches between bots and prints balance figures.
for (const f of ['map', 'breaks', 'sim', 'nav', 'room']) require('../public/shared/' + f + '.js');
const diff = +(process.argv[2] ?? 1), only = process.argv[3]; const wk = [0, 0, 0, 0], caps = {}; let ms = Date.now(), T = 0, cnt = 0, ends = [], stuckT = 0, zst = [0, 0, 0];
for (let m = 0; m < 4; m++) {
  const r = new Room(() => { }, { diff, ...(only !== undefined ? { only: +only } : {}) }); const k0 = r.kill.bind(r); r.kill = (q, p, w, h) => { if (p && p !== q) wk[w]++; k0(q, p, w, h); };
  const last = new Map(); while (r.state === 'play') { r.step(); T += 1 / 60; zst[r.zs]++; if (r.tick % 180 === 0) for (const p of r.pl.values()) if (p.hp > 0) { const l = last.get(p.id); if (l && l.life === p.life && Math.hypot(l.x - p.s.x, l.z - p.s.z) < .6) stuckT++; last.set(p.id, { x: p.s.x, z: p.s.z, life: p.life }); cnt++; } }
  const ps = r.roster().sort((a, b) => b.s - a.s); ends.push([Math.round(r.t) + 's', ps.map(p => p.s + '/' + p.k + 'k/' + p.z + 'z').join(' ')]);
}
console.log(ends); console.log('kills by weapon', wk, 'still for 3 s', (stuckT / cnt * 100).toFixed(1) + '%', 'zone empty/held/contested', zst.map(v => (v / zst.reduce((a, b) => a + b) * 100).toFixed(0) + '%').join(' '), 'speed x' + (T / ((Date.now() - ms) / 1000)).toFixed(0));
