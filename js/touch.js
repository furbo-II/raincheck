'use strict';
// Touch controls for phones and tablets: a floating stick on the left, drag to look on the right, and buttons that can also be dragged to aim.
{
const K = SIM.K, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), el = document.createElement('div'); el.id = 'touch'; el.hidden = true;
const B = [['fire', 'Fire', K.FIRE], ['jump', 'Jump', K.JUMP], ['dash', 'Dash', K.DASH], ['zoom', 'Zoom', K.ZOOM], ['load', 'Reload', K.RELOAD]];
el.innerHTML = '<i id="stick" hidden><u></u></i><div id="pads">' + B.map(([id, n]) => `<b class="tb" id="t-${id}" data-b="${id}">${n}</b>`).join('') + '</div><b class="tb" id="t-pause" data-b="pause" aria-label="Pause"><i></i><i></i></b><b id="t-score" data-b="score" aria-label="Scores"></b>';
$('hud').append(el); const bits = Object.fromEntries(B.map(([id, , b]) => [id, b])), T = new Map(), stick = $('stick'), knob = stick.firstChild; let zoom = false, move = 0, arm = 0;
const R = 54, clear = () => { T.clear(); move = 0; zoom = false; stick.hidden = true; for (const e of el.querySelectorAll('.on')) e.classList.remove('on'); };
const down = t => {
  const e = t.target.closest?.('[data-b]'), b = e?.dataset.b, w = t.target.closest?.('#arms div');
  if (b === 'pause') return GAME.pause(); if (b === 'score') { $('tab').hidden = !$('tab').hidden; return; } if (w) return GAME.pick([...w.parentNode.children].indexOf(w));
  if (b === 'zoom') { zoom = !zoom; e.classList.toggle('on', zoom); T.set(t.identifier, { k: 'look', x: t.clientX, y: t.clientY }); return; }
  if (b) { e.classList.add('on'); T.set(t.identifier, { k: 'look', b, e, x: t.clientX, y: t.clientY }); arm |= bits[b]; return; }
  if (t.clientX < innerWidth * .45 && ![...T.values()].some(o => o.k === 'move')) { T.set(t.identifier, { k: 'move', x: t.clientX, y: t.clientY }); stick.hidden = false; stick.style.transform = `translate(${t.clientX}px,${t.clientY}px)`; knob.style.transform = ''; }
  else T.set(t.identifier, { k: 'look', x: t.clientX, y: t.clientY });
};
const drag = t => {
  const o = T.get(t.identifier); if (!o) return; let dx = t.clientX - o.x, dy = t.clientY - o.y;
  if (o.k === 'look') { const n = performance.now(), v = Math.hypot(dx, dy) / Math.max(4, n - (o.n || n - 16)); o.n = n; GAME.look(dx, dy, .0046 * (1 + clamp((v - .5) * .6, 0, 1.1))); o.x = t.clientX; o.y = t.clientY; return; }
  const d = Math.hypot(dx, dy); if (d > R) { o.x += dx * (1 - R / d); o.y += dy * (1 - R / d); dx *= R / d; dy *= R / d; stick.style.transform = `translate(${o.x}px,${o.y}px)`; } // the stick follows a thumb that slides away
  knob.style.transform = `translate(${dx}px,${dy}px)`; const q = clamp((d - 7) / (R * .8 - 7), 0, 1) / (d || 1); move = SIM.stick(dx * q, -dy * q);
};
const up = t => { const o = T.get(t.identifier); if (!o) return; T.delete(t.identifier); if (o.k === 'move') { move = 0; stick.hidden = true; } o.e?.classList.remove('on'); };
const on = (n, f) => $('hud').addEventListener(n, e => { if (!GAME.on || GAME.paused) return; e.preventDefault(); for (const t of e.changedTouches) f(t); }, { passive: false }); on('touchstart', down); on('touchmove', drag); on('touchend', up); on('touchcancel', up);
$('tab').addEventListener('touchstart', e => { e.preventDefault(); $('tab').hidden = true; }, { passive: false });
const base = GAME.input; GAME.input = () => { let b = base(); if (!GAME.touch) return b; b |= (zoom ? K.ZOOM : 0); for (const o of T.values()) if (o.b) b |= bits[o.b]; return b | arm; }; GAME.sticks.push(() => move); GAME.tapped = () => { arm = 0; }; // a tap shorter than one frame still counts
GAME.pads = () => { $('pads').style.transform = `scale(${OPT.tsize})`; el.style.setProperty('--dim', OPT.tdim); }; GAME.pads();
const enable = () => { if (GAME.touch) return; GAME.touch = true; GAME.untouch = clear; document.documentElement.classList.add('touch'); el.hidden = false; OPT.trackpad ??= true; OPT.auto ??= true; GAME.ontouch?.(); };
if (matchMedia('(hover: none) and (pointer: coarse)').matches) enable(); else addEventListener('touchstart', enable, { once: true, passive: true });
for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, e => e.preventDefault(), { passive: false });
}
