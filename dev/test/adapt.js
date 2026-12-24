// Plays invented devices against the automatic picture quality: which level and how many pictures a second does each end up with?
const ADAPT = require('../../js/adapt.js'), COST = [1, .72, .52, .38, .27, .2]; // share of the work left at each level
let seed = 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const run = (gpu, { lock = 0, min = 0, base = 2, secs = 150, sync = 1000 / 60 } = {}) => {
  const a = ADAPT(6, 1); let t = 0, moves = 0, late = [], ups = 0;
  while (t < secs * 1000) {
    let w = Math.max(min, base + gpu * COST[a.level] * (.92 + rnd() * .16)); if (rnd() < .01) w += 8;
    const ms = lock ? Math.max(lock, Math.ceil(w / sync - .02) * sync) : Math.ceil(w / sync - .02) * sync; t += ms;
    const l = a.feed(ms, true); if (l >= 0) { a.level === l || (() => { throw 'level'; })(); moves++; if (t > secs * 500) ups++; } if (t > secs * 500) late.push(ms);
  }
  return { level: a.level, fps: Math.round(1000 / (late.reduce((x, y) => x + y) / late.length)), moves, late: ups };
};
let bad = 0; const check = (n, r, ok) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', n, JSON.stringify(r)); };
let r;
check('a fast phone goes to the sharpest picture', r = run(9), r.level === 0 && r.fps >= 58);
check('a phone that is a bit too slow reaches 60', r = run(24), r.fps >= 55 && r.level < 4);
check('a phone needing two steps still reaches 60', r = run(30), r.fps >= 55);
check('an old phone reaches 60 with a plain picture', r = run(50), r.fps >= 55);
check('low-power mode keeps the sharp picture', r = run(9, { lock: 1000 / 30 }), r.level <= 1 && r.fps >= 29 && r.late <= 2);
check('a very slow laptop ends at the lightest', r = run(160), r.level === 5);
check('a 144 Hz laptop stays sharp', r = run(5, { sync: 1000 / 144 }), r.level === 0);
check('no endless switching', r = run(22), r.late <= 4);
console.log(bad ? bad + ' wrong' : 'all fine');
