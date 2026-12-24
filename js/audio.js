'use strict';
// All sound is synthesised: weapons, impacts, rain, and a dark pulse that follows the fight.
const SND = { vol: .8, mus: .5 };
{
let A = null, master, fx, music, verb, noise, amb, ear = { x: 0, y: 0, z: 0, yaw: 0 }, heat = 0, next = 0, step = 0;
const R = (a, b) => a + Math.random() * (b - a);
SND.start = (ctx) => {
  if (A) { A.resume?.(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!ctx && !C) return; A = SND.ctx = ctx || new C();
  master = A.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 5; const out = SND.out = A.createGain(); out.gain.value = SND.vol; master.connect(out).connect(A.destination); fx = A.createGain(); fx.connect(master); music = A.createGain(); music.gain.value = SND.mus * .5; music.connect(master);
  noise = A.createBuffer(1, A.sampleRate * 2, A.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const ir = A.createBuffer(2, A.sampleRate * 1.6, A.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); for (let i = 0; i < q.length; i++) q[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / q.length, 3.2); } verb = A.createConvolver(); verb.buffer = ir; const vg = A.createGain(); vg.gain.value = .5; verb.connect(vg).connect(master);
  amb = A.createGain(); amb.gain.value = .0; for (const [f, q, g] of [[900, .4, .10], [5200, .7, .055], [160, .5, .16]]) { const s = A.createBufferSource(); s.buffer = noise; s.loop = true; s.playbackRate.value = R(.8, 1.1); const b = A.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const v = A.createGain(); v.gain.value = g; s.connect(b).connect(v).connect(amb); s.start(0, R(0, 1)); } amb.connect(master); amb.gain.linearRampToValueAtTime(.8, A.currentTime + 2); next = A.currentTime + .1;
};
SND.set = () => { if (A) { SND.out.gain.value = SND.vol; music.gain.value = SND.mus * .5; } };
SND.quiet = q => { if (A) amb.gain.setTargetAtTime(q ? .25 : .8, A.currentTime, .4); };
SND.ear = (x, y, z, yaw) => { ear.x = x; ear.y = y; ear.z = z; ear.yaw = yaw; };
SND.heat = h => { heat = Math.max(heat, h); };
// output node placed in the world; no position means the player's own sound
const at = (p, gain = 1, wet = .18) => { const g = A.createGain(), pan = A.createStereoPanner(); let v = gain, f = 18000; if (p) { const dx = p[0] - ear.x, dy = p[1] - ear.y, dz = p[2] - ear.z, d = Math.hypot(dx, dy, dz); v *= 1 / (1 + d * d * .012 + d * .05); f = 16000 / (1 + d * .07); const r = Math.cos(ear.yaw) * dx - Math.sin(ear.yaw) * dz; pan.pan.value = Math.max(-.85, Math.min(.85, r / (d + 2))); wet += Math.min(.5, d * .014); if (d > 1.5 && SND.wall?.(p)) { f = Math.min(f, 1100); v *= .62; wet += .12; } if (dy < -2.5) f *= .6; } g.gain.value = v; const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = f; g.connect(lp).connect(pan); pan.connect(fx); const w = A.createGain(); w.gain.value = wet; pan.connect(w).connect(verb); return g; };
const env = (g, t, a, v, d) => { g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
const tone = (o, type, f0, f1, d, v, t = 0, a = .002) => { const T = A.currentTime + t, s = A.createOscillator(), g = A.createGain(); s.type = type; s.frequency.setValueAtTime(f0, T); s.frequency.exponentialRampToValueAtTime(Math.max(10, f1), T + d); env(g, T, a, v, d); s.connect(g).connect(o); s.start(T); s.stop(T + d + .05); };
const hiss = (o, type, f0, f1, d, v, q = .8, t = 0, a = .001) => { const T = A.currentTime + t, s = A.createBufferSource(), b = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f0, T); b.frequency.exponentialRampToValueAtTime(f1, T + d); env(g, T, a, v, d); s.connect(b).connect(g).connect(o); s.start(T, R(0, 1)); s.stop(T + d + .05); };
const K = {
  fire0: o => { const k = R(.94, 1.06); tone(o, 'sawtooth', 1500 * k, 190, .085, .34); tone(o, 'square', 420 * k, 70, .07, .22); hiss(o, 'highpass', 2500, 900, .07, .5); tone(o, 'sine', 170, 50, .09, .6); },
  fire1: o => { hiss(o, 'lowpass', 5200, 240, .34, 1.5, .6); tone(o, 'sine', 190, 34, .28, 1.2); tone(o, 'sawtooth', 700, 60, .13, .4); hiss(o, 'bandpass', 2600, 1400, .1, .4, 2, .28); },
  fire2: o => { tone(o, 'sawtooth', 3400, 90, .42, .42); tone(o, 'square', 95, 38, .4, .5); hiss(o, 'bandpass', 7000, 600, .5, .9, 1.2); tone(o, 'sine', 2300, 2250, .7, .07); tone(o, 'sine', 120, 30, .3, 1.1); },
  fire3: o => { tone(o, 'sine', 330, 60, .3, .9); tone(o, 'triangle', 900, 130, .22, .4); hiss(o, 'lowpass', 1500, 200, .26, .8); },
  blast: o => { hiss(o, 'lowpass', 3400, 45, 1.5, 3, .5); tone(o, 'sine', 95, 18, 1.1, 2.4); tone(o, 'sine', 48, 20, 1.4, 1.4, .04); hiss(o, 'highpass', 2500, 900, .35, .6); for (let i = 0; i < 5; i++) tone(o, 'square', R(500, 1500), R(200, 500), .05, .06, R(.25, 1)); },
  rubble: o => { hiss(o, 'lowpass', 900, 160, .42, .9, .6); tone(o, 'sine', 95, 38, .28, .8); for (let i = 0; i < 6; i++) hiss(o, 'bandpass', R(500, 1900), 400, .05, R(.2, .5), 3, .04 + Math.random() * .45); }, crack: o => { hiss(o, 'bandpass', 2100, 700, .07, .6, 2); hiss(o, 'lowpass', 600, 200, .12, .5, 1, .02); },
  toss: o => { hiss(o, 'bandpass', 700, 2200, .16, .5, 1.5); hiss(o, 'bandpass', 3200, 3600, .03, .4, 6); }, clink: o => { tone(o, 'triangle', R(1900, 2300), 1500, .06, .3); tone(o, 'sine', R(3100, 3600), 3000, .10, .14); hiss(o, 'highpass', 3000, 2500, .02, .3); },
  glass: o => { hiss(o, 'highpass', 6500, 4200, .22, .9); for (let i = 0; i < 12; i++) tone(o, 'sine', R(2400, 7200), R(2000, 6000), R(.05, .18), R(.05, .16), R(0, .38)); },
  crate: o => { hiss(o, 'lowpass', 1800, 140, .28, 1.5, .7); tone(o, 'triangle', 190, 60, .16, .7); for (let i = 0; i < 6; i++) hiss(o, 'bandpass', R(500, 1500), 300, .05, .35, 2); },
  zap: o => { hiss(o, 'bandpass', 5200, 1500, .30, .8, 1.4); for (let i = 0; i < 4; i++) tone(o, 'sawtooth', R(900, 2400), R(90, 300), .06, .16, i * .055); tone(o, 'square', 120, 60, .35, .16); },
  burn: o => { hiss(o, 'lowpass', 900, 2600, 1.9, .9, .6); tone(o, 'square', 620, 610, .10, .12); tone(o, 'square', 620, 610, .10, .12, .5); tone(o, 'square', 720, 710, .10, .14, 1); tone(o, 'square', 820, 810, .10, .16, 1.4); tone(o, 'square', 920, 910, .3, .16, 1.8); },
  boom: o => { hiss(o, 'lowpass', 2600, 60, .85, 2.2, .5); tone(o, 'sine', 120, 24, .7, 1.8); tone(o, 'sawtooth', 900, 50, .3, .35); hiss(o, 'highpass', 3000, 1200, .25, .4); },
  dry: o => { hiss(o, 'bandpass', 2400, 1800, .03, .4, 4); }, sw: o => { hiss(o, 'bandpass', 1700, 2800, .06, .3, 3); hiss(o, 'bandpass', 900, 700, .05, .35, 3, .1); },
  reload: o => { hiss(o, 'bandpass', 1300, 900, .07, .5, 3, .06); tone(o, 'square', 240, 160, .04, .1, .08); hiss(o, 'bandpass', 2200, 3000, .06, .45, 4, .5); tone(o, 'sine', 300, 900, .5, .05, .6); hiss(o, 'bandpass', 1500, 900, .06, .6, 3, 1.1); },
  hit: o => { tone(o, 'triangle', 1750, 1250, .05, .42); }, head: o => { tone(o, 'triangle', 2700, 2100, .09, .5); tone(o, 'sine', 3900, 3600, .12, .18); }, kill: o => { tone(o, 'triangle', 660, 640, .10, .45); tone(o, 'triangle', 990, 960, .22, .45, .07); hiss(o, 'highpass', 4000, 6000, .12, .15, 1, .05); },
  hurt: o => { tone(o, 'sawtooth', 170, 70, .14, .42); hiss(o, 'lowpass', 1100, 300, .12, .8); }, die: o => { tone(o, 'sawtooth', 520, 40, .8, .35); hiss(o, 'lowpass', 2400, 120, .6, 1.0); tone(o, 'square', 90, 30, .5, .35); },
  whiz: o => { hiss(o, 'bandpass', R(3800, 5200), 1300, .11, .55, 3); },
  jump: o => { hiss(o, 'bandpass', 500, 1100, .10, .25, 1); }, djump: o => { hiss(o, 'bandpass', 700, 2600, .2, .5, 1); tone(o, 'sine', 200, 420, .15, .18); }, land: o => { tone(o, 'sine', 120, 45, .10, .55); hiss(o, 'lowpass', 900, 200, .08, .5); }, dash: o => { hiss(o, 'bandpass', 3200, 500, .28, .9, .9); tone(o, 'sawtooth', 340, 90, .2, .12); }, pad: o => { tone(o, 'sine', 160, 900, .45, .5); tone(o, 'triangle', 320, 1800, .4, .16); hiss(o, 'bandpass', 600, 4000, .4, .4, 1); },
  step: o => { hiss(o, 'lowpass', R(700, 1100), 220, .06, .30); tone(o, 'sine', R(90, 120), 50, .05, .22); hiss(o, 'highpass', 3500, 5000, .05, .05); },
  health: o => { [523, 659, 784].forEach((f, i) => tone(o, 'triangle', f, f, .16, .26, i * .06)); }, shield: o => { [392, 587, 880].forEach((f, i) => tone(o, 'sine', f, f * 1.02, .22, .3, i * .06)); }, over: o => { [220, 330, 440, 660, 880].forEach((f, i) => tone(o, 'sawtooth', f, f * 1.01, .25, .14, i * .07)); },
  cnew: o => { [294, 440, 587].forEach((f, i) => tone(o, 'sine', f, f * 1.01, .5, .26, i * .10)); hiss(o, 'bandpass', 500, 3500, .5, .2, 2); }, ctake: o => { tone(o, 'sawtooth', 220, 880, .22, .16); [587, 880].forEach((f, i) => tone(o, 'triangle', f, f, .2, .3, .08 + i * .09)); }, calarm: o => { for (let i = 0; i < 3; i++) tone(o, 'square', 440, 330, .13, .13, i * .17); }, cdrop: o => { tone(o, 'sine', 700, 130, .4, .5); hiss(o, 'bandpass', 2400, 400, .3, .5, 2); },
  goal: o => { tone(o, 'sine', 80, 28, .9, 1.5); hiss(o, 'lowpass', 4000, 200, .9, .9); [392, 494, 587, 784].forEach((f, i) => tone(o, 'sawtooth', f, f, .5, .16, i * .09)); }, goalx: o => { tone(o, 'sine', 80, 28, .9, 1.3); hiss(o, 'lowpass', 2400, 120, .8, .8); [330, 311, 247].forEach((f, i) => tone(o, 'sawtooth', f, f * .98, .4, .16, i * .14)); },
  zone: o => { [392, 392, 587].forEach((f, i) => tone(o, 'triangle', f, f, .20, .34, i * .13)); }, tick: o => tone(o, 'sine', 880, 870, .05, .12), warn: o => { tone(o, 'square', 300, 290, .12, .12); tone(o, 'square', 300, 290, .12, .12, .2); }, win: o => { [392, 494, 587, 784, 988].forEach((f, i) => tone(o, 'triangle', f, f, .5, .3, i * .12)); }, lose: o => { [392, 349, 311, 262].forEach((f, i) => tone(o, 'triangle', f, f, .5, .28, i * .16)); }, ui: o => tone(o, 'triangle', 700, 900, .05, .16), ric: o => { hiss(o, 'bandpass', R(2500, 5000), 1500, .05, .35, 4); }
};
SND.play = (n, p, g = 1) => { if (!A || A.state === 'suspended' && !SND.off || !K[n]) return; if (p && Math.hypot(p[0] - ear.x, p[2] - ear.z) > 75) return; K[n](at(p, g)); };
// ---- music: four-bar loop in D minor, layers open up with the action
const ROOT = [38, 38, 34, 36], SC = [0, 3, 5, 7, 10, 12, 15, 17], hz = n => 440 * Math.pow(2, (n - 69) / 12);
const mt = (type, f, t, d, v, cut, q = 1) => { const s = A.createOscillator(), g = A.createGain(), b = A.createBiquadFilter(); s.type = type; s.frequency.value = f; b.type = 'lowpass'; b.Q.value = q; b.frequency.setValueAtTime(cut, t); b.frequency.exponentialRampToValueAtTime(Math.max(60, cut * .3), t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(music); s.start(t); s.stop(t + d + .03); };
const mn = (t, d, v, f, type = 'highpass') => { const s = A.createBufferSource(), g = A.createGain(), b = A.createBiquadFilter(); s.buffer = noise; b.type = type; b.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + d); s.connect(b).connect(g).connect(music); s.start(t, R(0, 1.5)); s.stop(t + d + .02); };
SND.tick = dt => {
  if (!A) return; heat = Math.max(0, heat - dt * .05); const S = 60 / 112 / 4; if (next < A.currentTime - .5) next = A.currentTime + .05;
  while (next < A.currentTime + .12) {
    const i = step % 16, bar = (step >> 4) % 4, big = step >> 6, r = ROOT[bar], t = next, h = Math.min(1, heat);
    if (![4, 12].includes(i)) mt('sawtooth', hz(r + (i % 8 === 6 ? 12 : 0)), t, S * 1.1, .20 + (i % 4 ? 0 : .06), 260 + h * 900 + (i & 1 ? 0 : 160), 5);
    if (i % 4 === 0 && (h > .12 || big % 4 > 1)) { const o = A.createOscillator(), g = A.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(38, t + .12); g.gain.setValueAtTime(.65, t); g.gain.exponentialRampToValueAtTime(.0001, t + .22); o.connect(g).connect(music); o.start(t); o.stop(t + .25); }
    if (i === 4 || i === 12) if (h > .3) { mn(t, .16, .22, 1500, 'bandpass'); mn(t, .10, .10, 5000); } if (i % 2 === 0 && h > .2) mn(t, .035, .06, 8000); if (h > .5 && i % 2) mn(t, .02, .035, 9500);
    if (i === 0) for (const n of [12, 15, 19, 24]) { const T = S * 16; const s = A.createOscillator(), g = A.createGain(), b = A.createBiquadFilter(); s.type = 'sawtooth'; s.detune.value = R(-9, 9); s.frequency.value = hz(r + n); b.type = 'lowpass'; b.frequency.value = 420 + h * 700; g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.032, t + T * .3); g.gain.linearRampToValueAtTime(.0001, t + T * 1.1); s.connect(b).connect(g); g.connect(music); s.start(t); s.stop(t + T * 1.15); }
    if (big % 2 && (step * 7 + bar * 3) % 5 < 2 || h > .65 && i % 3 === 0) { const n = r + 36 + SC[(step * 5 + big * 3) % 8]; mt('square', hz(n), t, S * 2.4, .045, 2400, 2); mt('square', hz(n), t + S * 3, S * 2, .018, 1500, 2); }
    next += S; step++;
  }
};
}
