'use strict';
// A few hints in the first match. Each one goes away once you have done it, and none come back.
{
const e = document.getElementById('tip'), k = (t, p, d) => GAME.touch ? t : GAME.pad ? p : d, near = (l, r) => l.some(q => Math.hypot(q.x - GAME.s.P.x, q.z - GAME.s.P.z) < r);
let from = null, t = -3.2, i = 0, shown = 0; const TIPS = [
  [() => k('Slide your left thumb to move, your right thumb to look', 'Left stick moves, right stick looks', 'Move with W A S D and look with the mouse'), s => Math.hypot(s.P.x - from.x, s.P.z - from.z) > 5],
  [() => GAME.core.on() ? 'Get the core and carry it into the other team\'s gate' : GAME.s.o?.teams ? 'Follow the marker to the zone. Your team scores while no enemy stands in it' : 'Follow the marker to the zone. Points come from standing in it alone', s => GAME.core.on() ? s.P.load > 0 : s.zone?.s === 1 && (s.o?.teams ? inZone(ZONES[s.zone.i], s.P) : s.zone.o === s.me)],
  [() => 'Run forward without shooting and you start to sprint', s => s.P.run >= 1],
  [() => 'Shoot with your feet on the ground. Shots from a jump go wide', s => (s.shots = (s.shots || 0) + (s.P.cd > 0 && s.P.g ? GAME.dt : 0)) > 1.5],
  [() => k('Tap Dash to slip out of a fight', 'Press B to dash out of a fight', 'Press Shift to dash out of a fight'), s => s.P.dashCd > 0],
  [() => k('Tap a weapon to switch. Each has its own best range', 'Press Y to change weapon. Each has its own best range', 'Press 1 to 4 to change weapon. Each has its own best range'), s => s.P.w !== 0],
  [() => k('Tap the grenade button to throw a grenade', 'Press the right bumper to throw a grenade', 'Press G to throw a grenade'), s => s.P.gc > 0],
  [() => 'Shoot a hanging container and it crushes whoever stands below', s => s.brokeOne],
  [() => 'Red barrels and cars explode. Most things here can be shot to pieces', s => !!s.brokeOne],
  [() => 'The blowers in the ground throw you up to the roofs', s => s.P.pad > 0]
];
const done = () => { OPT.tips = i; saveOpt(); };
GAME.tips = dt => { const s = GAME.s; if ((OPT.tips || 0) >= TIPS.length || GAME.paused || s.state !== 'play' || GAME.boss.at) { e.hidden = true; return; } i = OPT.tips || 0; if (!s.alive) { from = null; e.hidden = true; return; } from ??= { x: s.P.x, z: s.P.z }; t += dt; if (t < 0 || performance.now() - (s.sayT || 0) < 2900) { e.hidden = true; return; } const x = TIPS[i]; e.hidden = false; const w = x[0](); if (e.textContent !== w) e.textContent = w; shown += dt; if (shown > .8 && x[1](s) || shown > 22) { i++; shown = 0; t = -3; done(); } };
}
