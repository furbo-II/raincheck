'use strict';
// Who has how many points: the ranking that is always on screen, the full table on Tab or a tap, and a word when the lead changes.
{
const $ = id => document.getElementById(id), K = GAME.kit, TEAM = ['Cyan', 'Pink'], rows = new Map(), place = new Map(); let shown = {}, lead = 0, said = -1e9, near = false;
const sorted = () => [...GAME.s.ps.values()].sort((a, b) => b.s - a.s || b.k - a.k || (place.get(a.id) ?? 99) - (place.get(b.id) ?? 99)); // equal points keep their order, so nobody jumps back and forth
const sum = (l, t) => GAME.core.on() ? GAME.s.core?.g[t] ?? 0 : l.reduce((a, p) => a + (p.tm === t ? p.s : 0), 0);
const goal = () => { const o = GAME.s.o; return o.mode === 'core' ? CORE.GOALS : o.teams ? o.goal * 4 : o.goal; }, target = () => GAME.core.on() ? `First to ${goal()} goals` : `First to ${goal()} points`;
// one line of the ranking. It stays in the page and slides to its new place; only what changed is touched
const line = (key, cls) => { let r = rows.get(key); if (!r) { const e = document.createElement('li'), q = ['i', 'span', 'b'].map(t => document.createElement(t)); e.className = cls; e.append(...q); $('ranks').append(e); rows.set(key, r = { e, q, v: [] }); } r.on = 1; return r; };
const put = (r, i, rank, name, pts, share, color) => {
  const v = r.v, [n, s, b] = r.q; if (v[0] !== i) { v[0] = i; r.e.style.setProperty('--i', i); } if (v[1] !== rank) { v[1] = rank; n.textContent = rank; } if (v[2] !== name) { v[2] = name; s.textContent = name; } if (v[4] !== color) { v[4] = color; r.e.style.setProperty('--c', color); }
  if (v[3] !== pts) { if (pts > v[3]) b.animate?.([{ color: '#ffc861' }, { color: '#ffc861', offset: .5 }, {}], 900); v[3] = pts; b.textContent = pts; r.e.style.setProperty('--p', Math.round(Math.min(1, share) * 100) + '%'); }
};
const ranks = l => {
  const s = GAME.s, g = goal(), mine = s.ps.get(s.me)?.tm ?? 0; let i = 0; for (const r of rows.values()) r.on = 0; const who = (p, rank, share) => put(line(p.id, p.id === s.me ? 'me' : ''), i++, rank, p.id === s.me ? 'You' : p.n, p.s, share, GFX.css(K.col(p.id)));
  if (s.o.teams) for (const t of [mine, 1 - mine]) { const v = sum(l, t); put(line('t' + t, 'team'), i++, '', TEAM[t] + (t === mine ? ', your team' : ''), v, v / g, GFX.css(GFX.COLORS[t])); for (const p of l) if (p.tm === t) who(p, '', 0); } else l.forEach((p, n) => { who(p, n + 1, p.s / g); place.set(p.id, n); });
  for (const [k, r] of rows) if (!r.on) { r.e.remove(); rows.delete(k); } const t = target(); if (shown.t !== t) $('bgoal').textContent = shown.t = t; if (shown.n !== i) $('hud').style.setProperty('--n', shown.n = i); if (shown.m !== !!s.o.teams) $('board').className = (shown.m = !!s.o.teams) ? 'teams' : '';
};
// a short word when you gain or lose the lead, and once when somebody is about to win
const news = l => {
  const s = GAME.s, now = performance.now(), g = goal(); if (s.state !== 'play' || GAME.core.on() || !l.length) return;
  if (s.o.teams) { const v = [sum(l, 0), sum(l, 1)], t = v[1] > v[0] ? 1 : 0; if (!near && v[t] >= g * .9) { near = true; K.say(`${TEAM[t]} is close to winning`, `${g - v[t]} points to go`, GFX.COLORS[t]); SND.play('tick'); } return; }
  const top = l[0]; if (!near && top.s >= g * .9 && top.s < g) { near = true; K.say(top.id === s.me ? 'You are close to winning' : top.n + ' is close to winning', `${g - top.s} points to go`); SND.play('tick'); }
  if (top.s < 10 || top.s === l[1]?.s || top.id === lead) return; if ((top.id === s.me || lead === s.me) && now - said > 9000) { said = now; K.tag(top.id === s.me ? 'You take the lead' : top.n + ' takes the lead'); } lead = top.id;
};
const table = l => {
  const s = GAME.s, core = GAME.core.on(), T = $('tab'), h = document.createElement('p'), t = document.createElement('table'), b = document.createElement('tbody'); T.textContent = ''; h.textContent = s.state === 'end' ? s.result + '. Next match in a few seconds' : core ? 'Core run. ' + target() : target(); t.innerHTML = `<thead><tr><th>Player</th><th>Points</th><th>${core ? 'Goals' : 'Zone'}</th><th>Kills</th><th>Deaths</th></tr></thead>`;
  const add = (v, c, cls) => { const r = document.createElement('tr'); r.className = cls; v.forEach((x, i) => { const d = document.createElement('td'); d.textContent = x; if (!i && c) d.style.color = GFX.css(c); r.append(d); }); b.append(r); }, who = (p, n) => add([(n ? n + '  ' : '') + p.n + (p.id === s.me ? ' (you)' : p.b ? ' (bot)' : ''), p.s, p.z, p.k, p.d], K.col(p.id), p.id === s.me ? 'me' : '');
  if (s.o.teams) for (const g of [0, 1]) { const m = l.filter(p => p.tm === g), n = k => m.reduce((a, p) => a + p[k], 0); add([TEAM[g] + ' team', core ? n('s') : sum(l, g), core ? sum(l, g) : n('z'), n('k'), n('d')], GFX.COLORS[g], 'team'); m.forEach(p => who(p)); } else l.forEach((p, i) => who(p, i + 1));
  t.append(b); T.append(h, t); if (s.state === 'end' && s.gain && s.endT > 6) T.append(GAME.earned(s.gain));
};
GAME.scores = {
  clear() { rows.clear(); place.clear(); shown = {}; lead = 0; near = false; $('ranks').textContent = ''; },
  fresh() { lead = 0; near = false; }, // a new match with the same people
  draw() { const l = sorted(); ranks(l); news(l); if (!$('tab').hidden) table(l); },
  show(on = $('tab').hidden) { if (on) table(sorted()); $('tab').hidden = !on; }
};
}
