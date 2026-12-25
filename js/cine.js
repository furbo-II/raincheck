'use strict';
// Camera sequences: a glide over the city before a solo match, and the best three on a podium when a match ends.
// GAME.cine.frame(dt) moves the camera while one runs and returns true; the game then hides weapon and display.
{
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), rnd = (a, b) => a + Math.random() * (b - a), $ = id => document.getElementById(id);
let now = null, root = null;
const el = document.createElement('div'); el.id = 'cine'; el.hidden = true; $('hud').append(el);
const from = V3(), to = V3(), at = V3(), eye = V3(), dir = V3();
const begin = c => { end(); now = c; c.t = 0; el.textContent = ''; el.className = c.kind; el.hidden = false; $('hud').classList.add('film'); };
const end = () => { if (!now) return; if (root) { for (const r of now.robots) r.dispose(); GFX.world.remove(root); root.traverse(o => o.geometry?.dispose()); root = null; } now = null; el.hidden = true; $('hud').classList.remove('film'); };
const line = (tag, text, cls) => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; el.append(e); return e; };

// ---------- before the match. The match itself waits, so this only runs when nobody else is in it
const intro = () => {
  const P = GAME.s.P, core = GAME.core.on(), M = MAP.core, z = core ? { x0: M.x, x1: M.x, z0: M.z, z1: M.z } : ZONES[GAME.s.zone.i ?? GAME.s.zone.n], X = Math.min(24, MAP.W / 2 - 8), Z = Math.min(20, MAP.D / 2 - 8), s = P.x > 0 ? 1 : -1, q = P.z > 0 ? 1 : -1;
  begin({ kind: 'intro', len: 4.3, a: V3(-s * X, 15, -q * Z), b: V3(-s * X * .35 - q * 5, 11.5, -q * Z * .1), c: V3(P.x, P.y + 1.62, P.z), la: V3((z.x0 + z.x1) / 2, 1, (z.z0 + z.z1) / 2), robots: [] });
  line('b', MAP.name); line('span', core ? 'Two teams, one core. Carry it into the other team\'s gate' : GAME.s.o.teams ? 'Two teams. Hold the zone together' : 'Every player for themselves. Hold the zone alone to score');
};

// ---------- after the match
// the most open patch of ground: room for the podium and a clear line to the camera
const stage = () => MAP.stage ??= (() => {
  let best = null, top = -1; for (const n of NAV.reach) { if (n.y > 1 && !MAP.pit || SIM.hitBox(n.x, n.y + .1, n.z, 2.1, 2.6)) continue;
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, x = Math.sin(a), z = Math.cos(a); let free = 9; for (const o of [-.5, -.25, 0, .25, .5]) for (const y of [.45, 1.6]) { const h = SIM.ray(n.x, n.y + y, n.z, Math.sin(a + o), 0, Math.cos(a + o), 9); if (h) free = Math.min(free, h.t); } const sky = SIM.ray(n.x, n.y + 1, n.z, 0, 1, 0, 20) ? 0 : 2.5, q = free + sky - Math.hypot(n.x, n.z) * .05; if (q > top) { top = q; best = { x: n.x, y: n.y, z: n.z, a, free }; } } }
  return best || { ...MAP.spawns[0], a: 0, free: 5 }; })();
const podium = list => {
  const s = stage(), P = [[0, .62], [-1.15, .40], [1.15, .24]], cs = Math.cos(s.a), sn = Math.sin(s.a); begin({ kind: 'podium', len: 11, robots: [], s, own: list.slice(0, 3) }); root = new THREE.Group(); GFX.world.add(root);
  const b = new GFX.Build(); b.part = 0; b.push(s.x, s.y, s.z, 0, s.a, 0); const col = [[1.5, 1.1, .35], [.75, .95, 1.3], [1.25, .6, .3]];
  P.forEach(([x, h], i) => { if (!list[i]) return; b.box(x, h / 2, 0, 1.1, h, 1.0, [.085, .08, .10], -1, .03); b.box(x, h - .02, .505, 1.02, .03, .02, col[i], 1); b.box(x, h - .02, -.505, 1.02, .03, .02, col[i], 1); for (let n = 0; n <= 2 - i; n++) b.box(x + (n - (2 - i) / 2) * .14, h * .45, .505, .06, .14, .012, col[i], 1); }); b.pop();
  const g = b.geo(), n = g.getAttribute('position').count; g.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); const m = new THREE.Mesh(g, GFX.mat.wreck); m.frustumCulled = false; m.renderOrder = 1; root.add(m);
  list.slice(0, 3).forEach((p, i) => { const r = new GFX.Robot(root, GAME.s.o.teams ? p.tm : p.c, GFX.lookOf(p.id)), [x, h] = P[i]; r.at = [s.x + cs * x, s.y + h, s.z - sn * x]; r.edge(null); r.cl = 1; now.robots.push(r); const e = line('div', '', 'who'); const t = document.createElement('b'), u = document.createElement('span'); t.textContent = p.n; t.style.color = GFX.css(GFX.COLORS[(GAME.s.o.teams ? p.tm : p.c) % 8]); u.textContent = `${p.s} points`; e.append(t, u); r.tag = e; });
  line('b', GAME.s.result, 'win');
};
const confetti = (s, dt) => { const S = GAME.s; if (Math.random() > dt * 26) return; const c = [[1, .25, .6], [.2, .85, 1], [1, .75, .2], [.4, 1, .5]][Math.random() * 4 | 0]; S.parts.push({ x: s.x + rnd(-3, 3), y: s.y + rnd(3.2, 4.4), z: s.z + rnd(-3, 3), vx: rnd(-.5, .5), vy: rnd(-.8, 0), vz: rnd(-.5, .5), l: 3, L: .5, s: rnd(.025, .05), c, g: .5, k: 0, i: 1.3 }); };

GAME.cine = {
  intro, podium, end, get on() { return !!now; }, get holds() { return now?.kind === 'intro'; }, skip() { if (now?.kind === 'intro' && now.t > .5 && now.t < now.len - .75) now.t = now.len - .75; },
  frame(dt) {
    if (!now) return false; const c = now, C = GFX.cam; c.t += dt; if (c.t >= c.len) { end(); return false; }
    if (c.kind === 'intro') {
      const dive = .75, k = Math.min(1, c.t / (c.len - dive)), d = Math.max(0, (c.t - c.len + dive) / dive), e = d * d * d; eye.lerpVectors(c.a, c.b, ease(k) * .85 + k * .15); at.copy(c.la);
      if (d > 0) { eye.lerp(from.set(mix(c.b.x, c.c.x, .85), c.b.y, mix(c.b.z, c.c.z, .85)), Math.min(1, d * 1.6) * .9).lerp(c.c, e); const { yaw, pitch } = GAME.s, q = Math.cos(pitch); dir.set(-Math.sin(yaw) * q, Math.sin(pitch), -Math.cos(yaw) * q); to.copy(c.c).addScaledVector(dir, 12); at.lerp(to, ease(Math.min(1, d * 1.05))); if (!c.whoosh) { c.whoosh = 1; SND.play('dash'); el.classList.add('out'); } }
      C.position.copy(eye); C.up.set(0, 1, 0); C.lookAt(at); C.fov = 58 + 34 * e;
    } else {
      const s = c.s, k = ease(Math.min(1, c.t / 3.2)), r = Math.min(s.free - .4, mix(6.4, 4.7, k)), a = s.a + mix(-.42, .10, k) + Math.sin(c.t * .35) * .07; C.position.set(s.x + Math.sin(a) * r, s.y + mix(2.7, 1.55, k), s.z + Math.cos(a) * r); C.up.set(0, 1, 0); C.lookAt(s.x, s.y + 1.28, s.z); C.fov = C.aspect < 1 ? 78 : 50; confetti(s, dt);
    }
    C.updateProjectionMatrix(); C.updateMatrixWorld(); return true;
  },
  // after the world has been placed: robots on the podium instead of the ones on the map
  world(dt) {
    if (!now || now.kind !== 'podium') return; for (const r of GAME.s.bots.values()) r.g.visible = false; const c = now, s = c.s;
    c.robots.forEach((r, i) => { r.pose(...r.at, s.a + Math.PI, i ? .02 : .10 + .05 * Math.sin(c.t * 1.7), 0, 0, 1, i === 0 ? 0 : i === 1 ? 1 : 2, dt, 0); r.cloak(c.t < 1.7 - i * .5 || c.t < .7, dt); from.set(r.at[0], r.at[1] - .04, r.at[2]).project(GFX.cam); r.tag.style.transform = `translate(${((from.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - from.y) / 2 * innerHeight + 34).toFixed(1)}px) translateX(-50%)`; });
  },
  lights() {
    if (now?.kind !== 'podium') return; const s = now.s; GFX.light(s.x + Math.sin(s.a) * 2.4, s.y + 3, s.z + Math.cos(s.a) * 2.4, 9, [1, .92, .82], 5); GFX.light(s.x - Math.sin(s.a) * 1.6, s.y + 2.4, s.z - Math.cos(s.a) * 1.6, 6, [1, .25, .6], 6);
  }
};
for (const n of ['pointerdown', 'keydown']) addEventListener(n, () => GAME.cine.skip(), { passive: true });
}
