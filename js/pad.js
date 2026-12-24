'use strict';
// Game controllers. Standard layout: left stick moves, right stick looks, triggers aim and fire.
{
const K = SIM.K, MAPB = { 0: K.JUMP, 1: K.DASH, 4: K.DASH, 10: K.DASH, 2: K.RELOAD, 6: K.ZOOM, 7: K.FIRE, 5: K.NADE }; let bits = 0, move = 0, was = [], turn = 0;
const dead = (x, y, d) => { const l = Math.hypot(x, y); if (l < d) return [0, 0, 0]; const q = Math.min(1, (l - d) / (.96 - d)); return [x / l, y / l, q]; };
const read = () => { let best = null; for (const p of navigator.getGamepads?.() || []) if (p && p.connected && p.mapping === 'standard' && (!best || p.timestamp > best.timestamp)) best = p; return best; };
const focus = d => { const l = [...document.querySelectorAll('#menu section:not([hidden]) :is(button,input,select)')].filter(e => e.offsetParent); if (!l.length) return; const i = l.indexOf(document.activeElement); l[i < 0 ? Math.max(0, l.findIndex(e => e.classList.contains('go'))) : (i + d + l.length) % l.length].focus(); };
const poll = GAME.poll = dt => {
  const p = read(); if (!p) { bits = move = 0; GAME.pad = false; return; } const on = p.buttons.map(b => b.pressed || b.value > .35), hit = i => on[i] && !was[i], play = GAME.on && !GAME.paused;
  const [mx, my, mq] = dead(p.axes[0], p.axes[1], .16), [lx, ly, lq] = dead(p.axes[2], p.axes[3], .12); if (mq || lq || on.some(Boolean)) GAME.pad = true;
  if (play) {
    move = SIM.stick(mx * mq, -my * mq); bits = 0; for (const i in MAPB) if (on[i]) bits |= MAPB[i];
    turn = lq > .97 ? Math.min(1, turn + dt * 2.5) : 0; // holding the stick fully over turns faster after a moment
    if (lq) { const q = Math.pow(lq, 1.9) * dt / .0021; GAME.look(lx * q * (3.3 + turn * 2.2), ly * q * 2.1, .0021); }
    const w = GAME.s.want; if (hit(3)) GAME.pick((w + 1) % 4); [12, 15, 13, 14].forEach((b, i) => { if (hit(b)) GAME.pick(i); }); if (hit(9)) GAME.pause(); const t = document.getElementById('tab'); if (on[8] !== !!was[8]) t.hidden = !on[8];
  } else { bits = move = 0; if (hit(12)) focus(-1); if (hit(13)) focus(1); if (hit(0)) { if (document.activeElement?.closest?.('#menu')) document.activeElement.click(); else focus(0); } if (hit(9) && GAME.on) document.getElementById('resume').click(); }
  was = on;
};
const base = GAME.input; GAME.input = () => base() | bits; GAME.sticks.push(() => move);
GAME.rumble = (a, ms) => { if (GAME.pad) read()?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: a, weakMagnitude: a * .6 }).catch?.(() => { }); };
addEventListener('mousemove', () => { GAME.pad = false; }); addEventListener('touchstart', () => { GAME.pad = false; }, { passive: true }); setInterval(() => { if (!GAME.on || GAME.paused) poll(0); }, 60);
}
