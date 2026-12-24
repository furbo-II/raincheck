// Core run between bots: goals, length of a match, fairness of the two sides. [MAP=1] node dev/test/core.js [difficulty] [matches]
require('./load.js'); const ev = {}, ends = [], sum = [0, 0]; let T = 0, held = 0, how = [];
for (let m = 0; m < +(process.argv[3] || 6); m++) { const r = new Room(() => { }, { diff: +(process.argv[2] ?? 1), mode: 'core' }), all = r.all.bind(r); let t0 = 0; r.all = (q, n) => { if (q.k === 'core') { ev[q.e] = (ev[q.e] || 0) + 1; if (q.e === 'new') t0 = r.t; if (q.e === 'goal') { how.push(Math.round(r.t - t0)); sum[q.tm]++; } } if (q.k === 'end') ends.push(`${r.core.g.join(':')} ${Math.round(r.t)}s`); all(q, n); };
  while (r.state === 'play') { r.step(); T += 1 / 60; if (r.core.st === 2) held += 1 / 60; } }
console.log(ends.join(' | ')); console.log('goals west', sum[0], 'east', sum[1], '| carried', (held / T * 100).toFixed(0) + '% of the time | seconds per goal', how.sort((a, b) => a - b).join(' ')); console.log(JSON.stringify(ev));
