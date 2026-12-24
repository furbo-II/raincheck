'use strict';
// Watches the time per frame and trades sharpness for speed. Level 0 is the sharpest, n - 1 the fastest.
// When the picture runs smoothly for a while it tries one step sharper; if that turns out too slow it goes back and does not try that again for some minutes.
// Screens show 60 pictures a second or 30, little in between, so a device that is only a bit too slow looks just like one in low-power mode, which draws 30 whatever we do.
// To tell them apart it goes down step by step to a much lighter picture. Only if that gains nothing it takes all of it back and settles for 30.
const ADAPT = (n, level) => {
  const LIGHT = Math.min(4, n - 1);
  let ft = [], calm = 0, cap = 0, from = -1, best = 0, tried = 0, age = 0, skip = 0, sum = 0;
  const locked = m => m > 30 && m < 36, to = l => { level = l; skip = 10; return l; };
  return {
    get level() { return level; }, set level(l) { level = l; from = -1; tried = calm = cap = sum = 0; ft = []; }, stats: null,
    // give it every frame's time in ms; it answers with a new level, or -1 to stay
    feed(ms, auto) {
      if (skip) { skip--; return -1; } // the frames right after a change also carry the cost of the change
      ft.push(ms); sum += ms; if (ft.length < 60 && (ft.length < 24 || sum < 1600)) return -1; // a slow device need not wait for 60
      const N = ft.length, l = ft.sort((a, b) => a - b), m = l[N * .6 | 0], slow = l[N * .89 | 0]; this.stats = sum / N; sum = 0; ft = []; if (++age > 90) { age = 0; best = Math.max(0, best - 1); }
      if (!auto) return -1;
      if (cap && m < 24) cap = 0;
      if (from >= 0) {
        if (!locked(m)) from = -1; // it did help, or it is slow for real
        else if (level < LIGHT) return to(level + 1);
        else { const l = from; from = -1; cap = 36; best = 0; return to(l); }
      }
      if (tried) { tried--; if (m > 18.5 || slow > 24) { tried = calm = 0; best = level + 1; return to(level + 1); } }
      if (m > (cap || 21) && level < n - 1) { calm = 0; if (locked(m) && level < LIGHT) from = level; best = Math.min(n - 1, level + (m > 42 ? 2 : 1)); return to(best); }
      if (m < 18 && slow < 21 && level > best) { if (++calm > 4) { calm = 0; tried = 4; return to(level - 1); } } else calm = 0;
      return -1;
    }
  };
};
if (typeof module !== 'undefined') module.exports = ADAPT;
