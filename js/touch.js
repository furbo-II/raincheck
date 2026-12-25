'use strict';
// Touch controls for phones and tablets: a floating stick on the left, drag to look on the right, and buttons that can also be dragged to aim.
{
const K = SIM.K, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), el = document.createElement('div'); el.id = 'touch'; el.hidden = true;
const P = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const B = [['fire', 'Fire', K.FIRE, 'M12 2v5M12 17v5M2 12h5M17 12h5M12 11.9v.2M19 12a7 7 0 1 1-14 0a7 7 0 0 1 14 0'], ['jump', 'Jump', K.JUMP, 'M5 12l7-7l7 7M5 19l7-7l7 7'], ['dash', 'Dash', K.DASH, 'M4 5l7 7l-7 7M12 5l7 7l-7 7'], ['zoom', 'Zoom', K.ZOOM, 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5M12 9v6M9 12h6'], ['load', 'Reload', K.RELOAD, 'M20 11.5A8 8 0 1 0 17.6 17.700M20.500 5v6.500H14'], ['nade', 'Grenade', K.NADE, 'M9.500 7.500V4.500h5v3M14.500 4.500h3l2 4M12 21a6.700 6.700 0 1 1 0-13.400a6.700 6.700 0 0 1 0 13.400M7 12.300h10M7 16.300h10']];
el.innerHTML = '<i id="stick" hidden><u></u></i><div id="pads">' + B.map(([id, n, , d]) => `<b class="tb" id="t-${id}" data-b="${id}" aria-label="${n}">${P(d)}</b>`).join('') + '</div><b class="tb" id="t-pause" data-b="pause" aria-label="Pause"><i></i><i></i></b><b id="t-score" data-b="score" aria-label="Scores"></b>';
$('hud').append(el); const bits = Object.fromEntries(B.map(([id, , b]) => [id, b])), T = new Map(), stick = $('stick'), knob = stick.firstChild; let zoom = false, move = 0, arm = 0;
const R = 54, clear = () => { T.clear(); move = 0; zoom = false; stick.hidden = true; for (const e of el.querySelectorAll('.on')) e.classList.remove('on'); };
const walks = () => [...T.values()].some(o => o.k === 'move'), walk = (id, x, y) => { T.set(id, { k: 'move', x, y }); stick.hidden = false; stick.style.transform = `translate(${x}px,${y}px)`; knob.style.transform = ''; };
const down = t => {
  const e = t.target.closest?.('[data-b]'), b = e?.dataset.b, w = t.target.closest?.('#arms div');
  if (b === 'pause') return GAME.pause(); if (w) return GAME.pick([...w.parentNode.children].indexOf(w));
  if (b === 'zoom') { zoom = !zoom; e.classList.toggle('on', zoom); T.set(t.identifier, { k: 'look', x: t.clientX, y: t.clientY }); return; }
  if (b === 'score') { T.set(t.identifier, { k: 'tap', x: t.clientX, y: t.clientY }); return; }
  if (b) { e.classList.add('on'); T.set(t.identifier, { k: 'look', b, e, x: t.clientX, y: t.clientY }); arm |= bits[b]; return; }
  if (t.clientX < innerWidth * .45 && !walks()) walk(t.identifier, t.clientX, t.clientY);
  else T.set(t.identifier, { k: 'look', x: t.clientX, y: t.clientY });
};
const drag = t => {
  const o = T.get(t.identifier); if (!o) return; let dx = t.clientX - o.x, dy = t.clientY - o.y;
  if (o.k === 'tap') { if (Math.hypot(dx, dy) > 12 && !walks()) walk(t.identifier, o.x, o.y); return; } // a thumb that slides on the ranking wants to walk
  if (o.k === 'look') { const n = performance.now(), v = Math.hypot(dx, dy) / Math.max(4, n - (o.n || n - 16)); o.n = n; GAME.look(dx, dy, .0046 * (1 + clamp((v - .5) * .6, 0, 1.1))); o.x = t.clientX; o.y = t.clientY; return; }
  const d = Math.hypot(dx, dy); if (d > R) { o.x += dx * (1 - R / d); o.y += dy * (1 - R / d); dx *= R / d; dy *= R / d; stick.style.transform = `translate(${o.x}px,${o.y}px)`; } // the stick follows a thumb that slides away
  knob.style.transform = `translate(${dx}px,${dy}px)`; const q = clamp((d - 7) / (R * .8 - 7), 0, 1) / (d || 1); move = SIM.stick(dx * q, -dy * q);
};
const up = t => { const o = T.get(t.identifier); if (!o) return; T.delete(t.identifier); if (o.k === 'tap') GAME.scores.show(); if (o.k === 'move') { move = 0; stick.hidden = true; } o.e?.classList.remove('on'); };
const on = (n, f) => $('hud').addEventListener(n, e => { if (!GAME.on || GAME.paused) return; e.preventDefault(); for (const t of e.changedTouches) f(t); }, { passive: false }); on('touchstart', down); on('touchmove', drag); on('touchend', up); on('touchcancel', up);
$('tab').addEventListener('touchstart', e => { e.preventDefault(); $('tab').hidden = true; }, { passive: false });
const base = GAME.input; GAME.input = () => { let b = base(); if (!GAME.touch) return b; b |= (zoom ? K.ZOOM : 0); for (const o of T.values()) if (o.b) b |= bits[o.b]; return b | arm; }; GAME.sticks.push(() => move); const tapped = GAME.tapped; GAME.tapped = () => { tapped(); arm = 0; }; // a tap shorter than one frame still counts
const cd = { dash: -1, nade: -1 }, ring = (id, v) => { v = Math.round(Math.max(0, v) * 40) / 40; if (cd[id] !== v) { cd[id] = v; const e = $('t-' + id); e.style.setProperty('--c', v); e.classList.toggle('wait', v > 0); } }; GAME.cool = (d, n) => { if (GAME.touch) { ring('dash', d); ring('nade', n); } };
GAME.pads = () => { $('pads').style.transform = `scale(${OPT.tsize})`; el.style.setProperty('--dim', OPT.tdim); }; GAME.pads();
const enable = () => { if (GAME.touch) return; GAME.touch = true; GAME.untouch = clear; document.documentElement.classList.add('touch'); el.hidden = false; OPT.trackpad ??= true; OPT.auto ??= true; GAME.ontouch?.(); };
if (matchMedia('(hover: none) and (pointer: coarse)').matches) enable(); else addEventListener('touchstart', enable, { once: true, passive: true });
for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
}
