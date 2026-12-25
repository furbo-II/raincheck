'use strict';
// Points from every match add up to a level on this device, and levels unlock paints for your own weapons.
{
const $ = id => document.getElementById(id), OPT = GAME.OPT;
const PAINTS = [['Factory', 1, null], ['Rose', 2, [1, .12, .42]], ['Lime', 3, [.45, 1, .10]], ['Ember', 4, [1, .30, .04]], ['Violet', 5, [.48, .16, 1]], ['Ice', 6, [.62, .92, 1]], ['Blood', 8, [.75, .02, .03]], ['Gold', 10, [1, .62, .12]], ['Midnight', 12, [.03, .05, .22]], ['Prism', 15, 'prism']];
const need = l => 50 + l * 30; // points from level l to the next
const level = xp => { let l = 1; while (xp >= need(l)) { xp -= need(l); l++; } return { l, at: xp, of: need(l) }; };
OPT.xp = Math.max(0, +OPT.xp || 0); if (!PAINTS[OPT.paint] || PAINTS[OPT.paint][1] > level(OPT.xp).l) OPT.paint = 0;
// the colour of the painted parts right now, or null for the weapon's own
const C = [0, 0, 0]; GAME.paint = t => { const p = PAINTS[OPT.paint][2]; if (p !== 'prism') return p; for (let i = 0; i < 3; i++) C[i] = .5 + .5 * Math.sin(t * .8 + i * 2.1); return C; };
const css = p => p[2] === 'prism' ? 'conic-gradient(#ff4f9a,#ffd24a,#6cff8f,#58d5ff,#a06bff,#ff4f9a)' : p[2] ? GFX.css(p[2]) : 'linear-gradient(135deg,#46e0ff 0 50%,#ff8a3a 50%)';
const line = v => `Level ${v.l}, ${v.of - v.at} points to the next`;
const draw = () => {
  const v = level(OPT.xp), e = $('career'); e.textContent = ''; const h = document.createElement('p'), b = document.createElement('i'), u = document.createElement('u'), r = document.createElement('div'); h.textContent = line(v); u.style.width = v.at / v.of * 100 + '%'; b.className = 'xp'; b.append(u); r.setAttribute('role', 'radiogroup'); r.setAttribute('aria-label', 'Weapon paint');
  PAINTS.forEach((p, i) => { const q = document.createElement('button'), s = document.createElement('span'), open = p[1] <= v.l; q.type = 'button'; q.setAttribute('role', 'radio'); q.setAttribute('aria-checked', i === OPT.paint); q.disabled = !open; const c = document.createElement('i'); c.style.background = css(p); s.textContent = open ? p[0] : 'Level ' + p[1]; q.append(c, s); q.onclick = () => { OPT.paint = i; GAME.saveOpt(); SND.play('ui'); draw(); }; r.append(q); }); e.append(h, b, r);
};
// adds what a match brought; returns what to show under the final scores
const earn = GAME.earn = (points, won) => { const n = Math.max(0, Math.floor(points)) + (won ? 40 : 0); const a = level(OPT.xp); OPT.xp += n; const b = level(OPT.xp), fresh = PAINTS.filter(p => p[1] > a.l && p[1] <= b.l); GAME.saveOpt(); draw(); return { n, won, a, b, fresh }; };
GAME.earned = r => { const e = document.createElement('div'); e.id = 'earned'; const p = document.createElement('p'), b = document.createElement('i'), u = document.createElement('u'), up = r.b.l > r.a.l; p.textContent = `${r.n} points${r.won ? ' with the win' : ''}. ${up ? 'You reached level ' + r.b.l : line(r.b)}`; b.className = 'xp'; u.style.width = (up ? 0 : r.a.at / r.a.of * 100) + '%'; b.append(u); e.append(p, b); requestAnimationFrame(() => requestAnimationFrame(() => { u.style.width = r.b.at / r.b.of * 100 + '%'; })); if (r.fresh.length) { const f = document.createElement('p'); f.className = 'new'; const c = document.createElement('i'); c.style.background = css(r.fresh[r.fresh.length - 1]); f.append(c, `New weapon paint: ${r.fresh.map(q => q[0]).join(' and ')}. Choose it ${GAME.looks.can() ? 'under Your figure' : 'in the settings'}`); e.append(f); }
  // alone against bots that are far too strong or too weak: say where to change that
  const S = GAME.s, me = S.ps.get(S.me), d = S.o.diff, tip = !me || [...S.ps.values()].some(p => p !== me && !p.b) ? '' : d > 0 && me.d > 6 && me.k * 3 < me.d ? `Too hard? Choose ${['', 'Relaxed', 'Normal'][d]} bots in the settings` : d < 2 && me.k > 11 && me.k > me.d * 3 ? `Too easy? Choose ${['Normal', 'Ruthless'][d]} bots in the settings` : ''; if (tip) { const q = document.createElement('p'); q.className = 'tip'; q.textContent = tip; e.append(q); } return e; };
draw();
}
