'use strict';
// Core run on screen: the core, the two gates, messages, the status line and the map. The rules are in shared/core.js.
{
const NEU = [1, .82, .42], TEAM = ['Cyan', 'Pink'], K = GAME.kit, tone = i => GFX.COLORS[i ? 1 : 0], css = i => 't' + (i ? 1 : 0); let mesh = null, built = -1, alarm = 0, tail = 0;
const my = () => GAME.s.ps.get(GAME.s.me)?.tm ?? 0;
// energy curtain around a gate, one per team
const gates = () => {
  if (mesh && built === MAP.id) return mesh; if (!mesh) { const p = [], u = [], N = 36; for (let i = 0; i < N; i++) { const q = j => [Math.cos(j / N * 6.283185), Math.sin(j / N * 6.283185)], [a, b] = q(i), [c, d] = q(i + 1); for (const [x, z, h, s] of [[a, b, 0, i], [c, d, 0, i + 1], [c, d, 1, i + 1], [a, b, 0, i], [c, d, 1, i + 1], [a, b, 1, i]]) { p.push(x, h, z); u.push(s / N * 12, h); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(u, 2)); mesh = [0, 1].map(i => { const o = GFX.zone.material, m = new THREE.ShaderMaterial({ ...Object.fromEntries(['vertexShader', 'fragmentShader', 'transparent', 'depthWrite', 'depthTest', 'blending'].map(k => [k, o[k]])), uniforms: { ...o.uniforms, uTime: GFX.U.uTime, uZoneC: { value: new THREE.Vector3() } } }); m.side = THREE.DoubleSide; const q = new THREE.Mesh(g, m); q.renderOrder = GFX.zone.renderOrder; q.frustumCulled = false; GFX.zone.parent.add(q); return q; }); }
  built = MAP.id; mesh.forEach((m, i) => { const G = MAP.gates[i]; m.position.set(G.x, G.y + .02, G.z); }); return mesh;
};
const loop = (sp, x, y, z, r, w, c, k, turn, n = 28, gap = 0) => { for (let i = 0; i < n; i++) { if (gap && i % gap === 0) continue; const a = i / n * 6.283185 + turn, b = (i + 1) / n * 6.283185 + turn; sp.beam(x + Math.cos(a) * r, y, z + Math.sin(a) * r, x + Math.cos(b) * r, y, z + Math.sin(b) * r, w, c, k, 1); } };
const at = () => { const s = GAME.s, c = s.core; if (c.st === 2) { if (c.by === s.me) return [s.P.x, s.P.y, s.P.z]; const p = K.where(c.by); if (p) return [p[0], p[1] - 1, p[2]]; } return [c.x, c.y, c.z]; };
// the core itself: a hot ball in a turning cage
const ball = (sp, x, y, z, r, c, t) => { const q = [], a = t * 1.7, b = t * 1.1; for (const [i, j, k] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = i * Math.cos(a) - k * Math.sin(a), Z = i * Math.sin(a) + k * Math.cos(a), Y = j * Math.cos(b) - Z * Math.sin(b); q.push([x + X * r, y + Y * r, z + (j * Math.sin(b) + Z * Math.cos(b)) * r]); }
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) if (i >> 1 !== j >> 1) sp.beam(...q[i], ...q[j], .022, c, 2.6, 1); sp.add(x, y, z, r * 2.6, c, .5 + .12 * Math.sin(t * 6)); sp.add(x, y, z, r * .62, [1, 1, 1], 2.6, 0, 4); };
const CR = GAME.core = {
  on: () => GAME.on && GAME.s.o.mode === 'core',
  hide: () => { if (mesh) mesh.forEach(m => { m.visible = false; }); },
  welcome: () => { const t = my(); alarm = 0; K.say(`You are on the ${TEAM[t].toLowerCase()} team`, `Carry the core into the ${TEAM[1 - t].toLowerCase()} gate`, tone(t)); },
  msg: m => {
    const s = GAME.s, t = my(), me = m.id === s.me, mate = m.id && s.ps.get(m.id)?.tm === t, p = m.id && K.where(m.id); if (s.core) s.core.g = m.g;
    if (m.e === 'new') { SND.play('cnew'); if (s.alive) K.say('The core is ready', 'It is in the middle of the map'); }
    else if (m.e === 'take') { K.feed(m.id, 'took the core'); SND.play(mate ? 'ctake' : 'calarm'); if (me) K.say('You have the core', s.core && s.core.o > 1 ? `The ${TEAM[1 - t].toLowerCase()} gate opens in ${Math.ceil(s.core.o)} seconds` : `Run to the ${TEAM[1 - t].toLowerCase()} gate. You cannot dash`, NEU); }
    else if (m.e === 'open') { SND.play('zone'); if (s.alive) K.say('The gates are open', me || mate ? 'Bring the core in' : s.core?.st === 2 ? 'Stop the carrier' : 'Get the core'); }
    else if (m.e === 'drop') { K.feed(m.id, 'lost the core'); SND.play('cdrop', p); }
    else if (m.e === 'back') { K.feed(0, 'The core is back in the middle'); SND.play('cnew', null, .5); }
    else if (m.e === 'hot') { if (me) { K.say('The core is burning you', 'Reach the gate, quickly', [1, .3, .1]); SND.play('warn'); } else K.feed(m.id, 'is burning with the core'); }
    else if (m.e === 'extra') { K.say('Extra time', 'The next goal wins'); SND.play('zone'); }
    else if (m.e === 'goal') {
      const G = MAP.gates[1 - m.tm], c = tone(m.tm), won = m.tm === t; K.feed(m.id, 'scored'); K.say(me ? 'You scored' : `${TEAM[m.tm]} scores`, `Cyan ${m.g[0]} : ${m.g[1]} Pink`, c); if (me) K.tag('Goal', 20); SND.play(won ? 'goal' : 'goalx'); SND.heat(1);
      K.burst(G.x, G.y + 1.4, G.z, c, 70, 13, 7, .10, 1.2); K.burst(G.x, G.y + 1.4, G.z, [1, 1, 1], 24, 8, 3, .07, .7); for (let i = 0; i < 3; i++) K.ring(G.x, G.y + .3 + i, G.z, c); K.flash(G.x, G.y + 2, G.z, 22, c, 16, .9); s.beams.push({ a: [G.x, G.y, G.z], b: [G.x, G.y + 40, G.z], w: 1.7, c, l: 1.3, L: 1.3, k: 2 }, { a: [G.x, G.y, G.z], b: [G.x, G.y + 40, G.z], w: .5, c: [1, 1, 1], l: .8, L: .8, k: 3 });
    }
  },
  draw: dt => {
    const s = GAME.s, c = s.core, sp = GFX.sp, t = s.t, R = CORE.REACH; if (!c) return; const has = c.st === 2 ? s.ps.get(c.by)?.tm ?? -1 : -1;
    gates().forEach((m, i) => { const G = MAP.gates[i], shut = c.o > 0, hot = has === 1 - i && !shut, k = shut ? .28 : hot ? 1.5 + .5 * Math.sin(t * 8) : .75, q = tone(i); m.visible = true; m.scale.set(R, hot ? 4.2 : shut ? 1.1 : 2.6, R); m.material.uniforms.uZoneC.value.set(q[0] * k, q[1] * k, q[2] * k); loop(sp, G.x, G.y + .06, G.z, R, .05, q, 1.6 * k, 0); loop(sp, G.x, G.y + .07, G.z, R * .72, .03, q, 1.1 * k, t * (hot ? 2.4 : .6), 24, 4); loop(sp, G.x, G.y + 2.7 + Math.sin(t * 1.3 + i) * .12, G.z, R * .9, .035, q, 1.5 * k, -t * .8, 24, 6); sp.add(G.x, G.y + 1.3, G.z, 2.2, q, .22 * k); GFX.light(G.x, G.y + 1.6, G.z, hot ? 11 : 7, q, hot ? 5 : 2.4); });
    const M = MAP.core; loop(sp, M.x, M.y + .06, M.z, 1.15, .045, NEU, c.st === 0 ? 1.8 : .5, 0, 24); if (c.st === 3) { const f = 1 - Math.max(0, c.t) / 4; loop(sp, M.x, M.y + .06, M.z, .2 + f * .95, .03, NEU, 1.4, t * 3, 20, 5); sp.beam(M.x, M.y, M.z, M.x, M.y + 5 * f, M.z, .05 + f * .1, NEU, 1.2 * f); return; }
    const [x, y, z] = at(), q = has < 0 ? NEU : tone(has), mine = c.by === s.me && c.st === 2;
    if (mine) { GFX.light(x, y + 1.2, z, 6, c.t <= 0 ? [1, .25, .05] : q, 2.2); return; }
    const h = c.st === 2 ? y + 2.35 : y + 1.05 + Math.sin(t * 2.2) * .1; ball(sp, x, h, z, c.st === 2 ? .26 : .36, q, t); GFX.light(x, h, z, 9, q, 4); if (c.st < 2) sp.beam(x, y, z, x, y + 9, z, .10, q, .55);
    if (c.st === 2 && (tail += dt) > .03) { tail = 0; s.parts.push({ x, y: h, z, vx: (Math.random() - .5) * .7, vy: .2, vz: (Math.random() - .5) * .7, l: .7, L: .7, s: .09, c: c.t <= 0 ? [1, .3, .05] : q, g: 0, k: 0, i: 1.6 }); }
  },
  hud: () => {
    const s = GAME.s, c = s.core, P = s.P; if (!c) return; const t = my(), foe = TEAM[1 - t].toLowerCase(), who = c.st === 2 && s.ps.get(c.by), own = who && who.tm === t, me = who && c.by === s.me, left = Math.max(0, c.t - (performance.now() / 1000 - s.zT)); K.score(c.g, t);
    K.set('zstate', s.state === 'end' ? '' : c.st === 3 ? `A new core comes in ${Math.ceil(left)}` : c.st === 0 ? 'Get the core in the middle' : c.st === 1 ? `The core lies free, ${Math.ceil(left)} s left` : me ? (c.t <= 0 ? 'The core is burning you, run!' : c.o > 0 ? `The ${foe} gate opens in ${Math.ceil(c.o)}` : `Run to the ${foe} gate`) : own ? `${who.n} has the core, cover them` : `${who?.n || 'Someone'} has the core, stop them`);
    document.getElementById('zone').className = c.st === 2 ? (c.t <= 0 && me ? 'fight' : own ? 'mine' : 'theirs') : ''; K.bar('zbar', c.st === 2 ? left / CORE.HOT : c.st === 1 ? left / CORE.LOOSE : c.st === 3 ? 1 - left / 4 : 1);
    const far = (x, z) => Math.round(Math.hypot(x - P.x, z - P.z)) + ' m', [x, y, z] = at(), F = MAP.gates[1 - t], O = MAP.gates[t];
    if (c.st < 3 && !me) K.mark('core', [x, y + (c.st === 2 ? 3 : 2.1), z], (c.st === 2 ? (own ? 'Cover ' : 'Stop ') : 'Core ') + far(x, z), 'cmark ' + (c.st === 2 ? css(who?.tm) : ''), null, 1);
    if (me || own) K.mark('gate', [F.x, F.y + 3.3, F.z], (c.o > 0 ? `Opens in ${Math.ceil(c.o)} s · ` : me ? 'Bring it here ' : 'Goal ') + far(F.x, F.z), 'cmark ' + css(1 - t), null, 1); else if (c.st === 2) K.mark('gate', [O.x, O.y + 3.3, O.z], (c.o > 0 ? `Opens in ${Math.ceil(c.o)} s · ` : 'Defend ') + far(O.x, O.z), 'cmark ' + css(t), null, 1);
    if (me && left < 5 && s.alive && Math.ceil(left) !== alarm) { alarm = Math.ceil(left); if (alarm) SND.play('tick'); }
  },
  radar: (g, X, Z) => {
    const s = GAME.s, c = s.core; if (!c) return; g.lineWidth = 3; MAP.gates.forEach((G, i) => { g.strokeStyle = GFX.css(tone(i)); g.beginPath(); g.arc(X(G.x), Z(G.z), 8, 0, 7); g.stroke(); }); if (c.st === 3) return;
    const [x, , z] = at(), r = 6 + Math.sin(s.t * 6) * 1.5; g.fillStyle = GFX.css(c.st === 2 ? tone(s.ps.get(c.by)?.tm) : NEU); g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(X(x), Z(z) - r - 2); g.lineTo(X(x) + r + 2, Z(z)); g.lineTo(X(x), Z(z) + r + 2); g.lineTo(X(x) - r - 2, Z(z)); g.closePath(); g.fill(); g.stroke();
  }
};
}
