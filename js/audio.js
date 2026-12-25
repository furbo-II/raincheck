'use strict';
// Sound. Everything you hear is a recording from assets/sounds.js, built by dev/tools/sounds.py. This file places it in the world:
// distance, walls, the echo of the street, how long it takes to arrive, and which sound gives way to which.
const SND = { vol: .8, mus: .5 };
{
let A = null, fx, bus, verb, duck, rain, wind, under, heat = 0, poll = 0, roof = 0, wet = 1; const ear = { x: 0, y: 0, z: 0, yaw: 0 }, B = {}, last = {}, voices = new Set();
const R = (a, b) => a + Math.random() * (b - a);
// loudness of each sound next to you
const L = { fire0: .9, fire1: 1.3, fire2: 1.45, fire3: .8, tail0: .36, tail1: .5, tail2: .7, tailx: .55, blast: 1.5, boom: 1.3, strike: .5, thunder: .5, creak: .8, clang: 1, rubble: .8, crack: .5, glass: .65, crate: .7, zap: .4, burn: .6, toss: .4, clink: .4, ric: .42, whiz: .5, hit: .5, head: .5, kill: .62, hurt: .7, die: .6, step: .5, jump: .3, land: .5, dash: .42, djump: .36, pad: .5, reload0: .5, reload1: .5, reload2: .55, reload3: .5, pump: .5, bolt: .5, dry: .4, sw: .4, health: .45, shield: .45, over: .45, zone: .28, cnew: .3, ctake: .4, calarm: .25, cdrop: .35, goal: .5, goalx: .5, win: .42, lose: .42, warn: .25, tick: .3, ui: .3 };
// how far a sound carries (metres until it has lost half its level), what follows it, and the least gap between two of a kind
const FAR = { fire0: 13, fire1: 15, fire2: 20, fire3: 11, blast: 24, boom: 17, clang: 18, strike: 20, creak: 12, step: 4.5, clink: 5, ric: 6, sw: 4, reload0: 4 }, TAIL = { fire0: 'tail0', fire1: 'tail1', fire2: 'tail2', fire3: 'tail1', boom: 'tail1', blast: 'tailx', clang: 'tailx' }, GAP = { blast: .07, boom: .05, glass: .05, ric: .06, rubble: .06, crate: .05, zap: .06, clink: .05, hit: .03 };
const THEN = { fire1: ['pump', .30], fire2: ['bolt', .42] }, BIG = { fire1: .5, fire2: .6, fire3: .4, blast: .75, boom: .6, clang: .6 };

// ---------- loading. decoded ahead of the first touch, because a phone only lets sound start then
const bytes = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
const decode = (c, s) => new Promise((ok, no) => { const p = c.decodeAudioData(bytes(s), ok, no); p?.catch(() => { }); });
SND.ready = (async () => {
  if (typeof SOUNDS === 'undefined') await new Promise((ok, no) => { const e = document.createElement('script'); e.src = 'assets/sounds.js?v=' + V; e.onload = ok; e.onerror = no; document.head.append(e); });
  const C = window.OfflineAudioContext || window.webkitOfflineAudioContext, c = new C(1, 1, 44100);
  for (const n in SOUNDS) { const l = []; for (const s of SOUNDS[n]) try { const b = await decode(c, s), d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]) < .004) i++; l.push({ b, o: Math.max(0, i / b.sampleRate - .001) }); } catch { } if (l.length) B[n] = l; delete SOUNDS[n]; } // the format adds a little silence in front, which a shot must not wait for
  if (A) places();
})().catch(() => { });

// ---------- the desk
const gain = (v, to) => { const g = A.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }, press = (t, r, a, e, k) => { const c = A.createDynamicsCompressor(); c.threshold.value = t; c.ratio.value = r; c.attack.value = a; c.release.value = e; c.knee.value = k; return c; };
SND.start = ctx => {
  if (A) { A.resume?.(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!ctx && !C) return; A = SND.ctx = ctx || new C({ latencyHint: 'interactive' });
  const end = press(-3, 20, .001, .08, 0); end.connect(A.destination); const all = gain(.8, end); fx = gain(SND.vol, all); const glue = press(-12, 2.5, .006, .18, 10); glue.connect(fx); bus = gain(.8, glue); duck = gain(1, all); SND.out = all;
  verb = gain(1); under = A.createGain(); places();
};
// rain or wind, and the echo of the street
const places = () => {
  if (!A || rain || !B.ir) return; const c = A.createConvolver(), { b, o } = B.ir[0], k = b.sampleRate / A.sampleRate, ir = A.createBuffer(2, (b.length - o * b.sampleRate) / k | 0, A.sampleRate); // an echo has to run at the speed of the device
  for (const i of [0, 1]) { const a = b.getChannelData(Math.min(i, b.numberOfChannels - 1)), d = ir.getChannelData(i); for (let j = 0; j < d.length; j++) { const x = o * b.sampleRate + j * k, n = x | 0; d[j] = a[n] + ((a[n + 1] || 0) - a[n]) * (x - n); } } c.buffer = ir; verb.connect(c).connect(gain(.5, bus));
  const run = n => { const s = A.createBufferSource(), f = A.createBiquadFilter(), g = gain(0, bus), { b, o } = B[n][0], pad = .15; s.buffer = b; s.loop = true; s.loopStart = o + pad; s.loopEnd = o + pad + { rain: 12, wind: 14 }[n]; f.type = 'lowpass'; f.frequency.value = 16000; s.connect(f).connect(g); s.start(0, s.loopStart + R(0, 9)); return { g: g.gain, f: f.frequency }; };
  rain = run('rain'); wind = run('wind'); air();
};
const air = () => { if (!rain) return; const t = A.currentTime; rain.g.setTargetAtTime(wet ? (roof ? .16 : .24) : 0, t, .5); wind.g.setTargetAtTime(wet ? .10 : .34, t, .5); rain.f.setTargetAtTime(roof ? 1500 : 14000, t, .25); };
SND.set = () => { if (A) { fx.gain.value = SND.vol; } };
SND.quiet = dry => { wet = dry ? 0 : 1; air(); };
SND.ear = (x, y, z, yaw) => { ear.x = x; ear.y = y; ear.z = z; ear.yaw = yaw; };
SND.heat = h => { heat = Math.max(heat, h); };
SND.tick = dt => { if (!A) return; heat = Math.max(0, heat - dt * .05); if ((poll -= dt) < 0) { poll = .3; const r = SND.roof?.() ? 1 : 0; if (r !== roof) { roof = r; air(); } } };

// ---------- one sound. no position means it is your own
const voice = (n, v, { rate = 1, cut = 0, pan = 0, send = 0, late = 0, keep = 0 } = {}) => {
  const l = B[n]; if (!l || v < .004) return null; if (voices.size > 40 && !keep) { if (v < .12) return null; const q = voices.values().next().value; q.stop(); }
  let i = Math.random() * l.length | 0; if (l.length > 1 && i === last['#' + n]) i = (i + 1) % l.length; last['#' + n] = i; // never the same recording twice in a row
  const t = A.currentTime + late, s = A.createBufferSource(), g = gain(v); s.buffer = l[i].b; s.playbackRate.value = rate; let o = s; if (cut) { const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = .5; o = o.connect(f); } o = o.connect(g); if (pan && A.createStereoPanner) { const p = A.createStereoPanner(); p.pan.value = pan; o = o.connect(p); } o.connect(bus); if (send) o.connect(gain(send, verb));
  s.start(t, l[i].o); const q = { stop: () => { voices.delete(q); const k = Math.max(t, A.currentTime); g.gain.setTargetAtTime(0, k, .04); s.stop(k + .3); } }; voices.add(q); s.onended = () => { voices.delete(q); o.disconnect(); }; return q;
};
let mine = null; // the echo of your own last shot, which the next one takes over
const dip = k => { const g = duck.gain, t = A.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(1 - k, t, .015); g.setTargetAtTime(1, t + .22, .5); };
SND.play = (n, p, g = 1, late = 0) => {
  if (!A || A.state === 'suspended' && !SND.off || !B[n]) return; const t = A.currentTime + late; if (GAP[n] && t - (last[n] ?? -9) < GAP[n]) return; last[n] = t;
  const v = g * (L[n] ?? .5), rate = R(.97, 1.03), tail = TAIL[n];
  if (!p) {
    voice(n, v, { rate, late, send: tail ? .05 : .03, keep: 1 }); if (BIG[n]) dip(BIG[n]); else if (n === 'fire0') dip(.25);
    if (tail) { mine?.stop(); mine = voice(tail, g * L[tail], { late: late + .012, keep: 1 }); } if (THEN[n]) voice(THEN[n][0], L[THEN[n][0]] * .8, { late: late + THEN[n][1] }); return;
  }
  const dx = p[0] - ear.x, dy = p[1] - ear.y, dz = p[2] - ear.z, d = Math.hypot(dx, dy, dz), h = FAR[n] || 8; if (d > h * 9) return;
  const near = 1 / (1 + (d / h) ** 1.5), wall = d > 1.5 && SND.wall?.(p) ? 1 : 0, pan = Math.max(-.8, Math.min(.8, (Math.cos(ear.yaw) * dx - Math.sin(ear.yaw) * dz) / (d + 2))), slow = late + d / 343; let cut = 17000 / (1 + d * .06); if (wall) cut = Math.min(cut, 1500); if (dy < -2.5) cut *= .7;
  voice(n, v * near * (wall ? .6 : 1), { rate, cut, pan, late: slow, send: Math.min(.55, .06 + d * .012 + wall * .12) }); if (tail && d < h * 6) voice(tail, L[tail] * g * .8 / (1 + (d / h / 2.6) ** 1.5), { rate, cut: Math.min(6000, cut * 1.6), pan: pan * .4, late: slow + .02 });
  if (BIG[n] && near > .3) dip(BIG[n] * near);
};
}
