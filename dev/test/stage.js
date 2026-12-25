// Directed scenes for trailer.js: a few of the bots become actors that follow a script, through the same movement, weapons and hits as in a match. The rest wait backstage.
// A scene is code that calls cast(), me() and camera(). Its time T() is 0 when the camera starts and negative in the seconds before.
{
const K = SIM.K, r = NET.room, S = GAME.s, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => v < a ? a : v > b ? b : v, t0 = r.t + window.LEAD, acts = new Map(); let mine = null, shot = null;
window.ROOM = r; window.T = () => r.t - t0;
for (const p of r.pl.values()) if (p.bot) { p.hp = 0; p.dead = 1; p.resp = 1e9; }
const spawn = r.spawn.bind(r); r.spawn = p => { if (!p.bot) spawn(p); }; for (const q of r.picks) q.at = 1e9; r.zt = 1e9; r.zn = -1; // no pickups, nobody comes back
window.LOOKS = (droid, a = 0, head = 0, armour = 0, arms = 0, back = 0) => droid | a << 1 | head << 4 | armour << 7 | arms << 10 | back << 13;
const backstage = [...r.pl.values()].filter(p => p.bot);
class Actor {
  constructor(p, o) { this.p = p; Object.assign(this, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, w: 0, hp: 100, turn: 7, keys: 0, act: null, to: null, at: null, fire: false, zoom: false }, o); p.w = this.w; p.hp = this.hp; p.dead = 0; p.prot = 0; Object.assign(p.s, { x: this.x, y: this.y, z: this.z, yaw: this.yaw, pitch: this.pitch, vx: 0, vy: 0, vz: 0, w: this.w, g: 1 }); p.hist.length = 0; if (o.look !== undefined) p.look = o.look; if (p.bot) { p.bot.yaw = this.yaw; p.bot.pitch = this.pitch; } acts.set(p, this); }
  get s() { return this.p.bot ? this.p.s : S.P; }
  get alive() { return this.p.hp > 0; }
  // turns to a point, an actor or the way it walks, never faster than a person would
  drive(dt) {
    const s = this.s; this.act?.(T(), this); let b = this.keys, want = this.face ?? this.yaw, tilt = this.tilt ?? 0; const go = typeof this.to === 'function' ? this.to(T()) : this.to, dx = go ? go[0] - s.x : 0, dz = go ? go[1] - s.z : 0, far = Math.hypot(dx, dz) > .35;
    if (this.at) { const q = this.at instanceof Actor ? [this.at.s.x, this.at.s.y + (this.high ?? 1.15), this.at.s.z] : this.at, X = q[0] - s.x, Y = q[1] - s.y - 1.62, Z = q[2] - s.z; want = Math.atan2(-X, -Z); tilt = Math.atan2(Y, Math.hypot(X, Z)); } else if (far) want = Math.atan2(-dx, -dz);
    const e = wrap(want - this.yaw), k = 1 - Math.exp(-dt * this.turn * 1.4), lim = this.turn * dt; this.yaw = wrap(this.yaw + clamp(e * k, -lim, lim)); this.pitch += clamp((tilt - this.pitch) * k, -lim, lim);
    if (far) { const f = -Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz, q = Math.cos(this.yaw) * dx - Math.sin(this.yaw) * dz, l = Math.hypot(dx, dz); b |= (f / l > .38 ? K.F : f / l < -.38 ? K.B : 0) | (q / l > .38 ? K.R : q / l < -.38 ? K.L : 0); }
    if (this.fire) b |= WEAPONS[this.w].auto || r.tick % 4 < 2 ? K.FIRE : 0; if (this.zoom) b |= K.ZOOM; return b;
  }
}
const WEAPONS = SIM.WEAPONS;
window.cast = o => new Actor(backstage.shift(), o);
r.think = p => { const a = acts.get(p); if (!a) return { seq: ++p.bot.seq, b: 0, m: 0, yaw: 0, pitch: 0, w: 0, t: 0 }; const b = a.drive(SIM.DT); return { seq: ++p.bot.seq, b, m: a.slow || 0, yaw: a.yaw, pitch: a.pitch, w: a.w, t: 0 }; };
// you: seen through your eyes, or out of the picture when there is a camera
window.me = o => { mine = new Actor(r.pl.get(S.me), o); for (const s of [S.P, S.prev]) Object.assign(s, { x: mine.x, y: mine.y, z: mine.z }); Object.assign(S.P, { vx: 0, vy: 0, vz: 0, w: mine.w }); S.want = mine.w; window.FORCE = mine.w; S.yaw = mine.yaw; return mine; };
window.AUTO = () => { const p = r.pl.get(S.me); if (!p) return; p.hp = 100; if (shot) p.prot = 9; if (!mine) { GAME.input = () => 0; return; } const b = mine.drive(1 / 30 * (window.SLOW || 1)); S.yaw = mine.yaw; S.pitch = mine.pitch; S.want = mine.w; GAME.input = () => b; };
// the spider tank at a place; o.st 1 sneaks in, 2 fights. act(t, b) may steer it
window.tank = o => { let on = null; r.bossed = 0; r.o.boss = r.o.bossNow = 1; const go = r.rules.bind(r); r.rules = () => { go(); const b = r.boss; if (!b) return; if (!on) { on = b; if (o.st === 2) { b.st = 2; b.cloak = 0; b.t = 80; } Object.assign(b, o, { gy: o.y || 0, ta: o.a, way: null }); if (o.hp) b.hp = o.hp; } if (o.steer) o.steer(T(), b); }; };
window.wreck = (kind, x, z) => { for (const b of MAP.brk) if (b.k === kind && Math.hypot((b.x0 + b.x1) / 2 - x, (b.z0 + b.z1) / 2 - z) < 1.6) r.crack(b, 9999, S.me); };
window.at = (t, f) => { const go = r.step.bind(r); let done = false; r.step = () => { if (!done && T() >= t) { done = true; f(); } go(); }; };
// camera(t => [x, y, z, look x, y, z, field of view, tilt])
window.camera = f => { shot = f; const go = GFX.Robot.prototype.pose; GFX.Robot.prototype.pose = function (...a) { this.lamp = 0; return go.apply(this, a); }; }; // the sensor lamps are drawn for the player's eyes, not for the camera
window.path = (...P) => t => { let i = 0; while (i < P.length - 2 && P[i + 1][0] <= t) i++; const a = P[i], b = P[i + 1] || a, u = clamp((t - a[0]) / (b[0] - a[0] || 1), 0, 1), k = P.length > 2 || a.linear ? u : u * u * (3 - 2 * u); return a.slice(1).map((v, j) => v + (b[j + 1] - v) * k); };
const ear = SND.ear; SND.ear = (x, y, z, yaw) => { if (shot) { const [a, b, c, X, , Z] = shot(Math.max(0, T())); ear(a, b, c, Math.atan2(-(X - a), -(Z - c))); } else ear(x, y, z, yaw); };
const draw = window.DRAWN; window.DRAWN = () => {
  GFX.zone.visible = false; GFX.U.uZone.value.set(0, 0, 0, 0); const F = GFX.post.fin.uniforms; F.hurt.value = F.low.value = F.dead.value = F.dash.value = F.over.value = 0;
  if (shot) { const t = Math.max(0, T()), q = shot(t), c = GFX.cam, h = window.HAND ?? 1; F.scope.value = 0; c.up.set(0, 1, 0); c.position.set(q[0], q[1], q[2]); c.lookAt(q[3] + (Math.sin(t * 1.9) + Math.sin(t * 4.3) * .4) * .006 * h * 4, q[4] + (Math.sin(t * 2.3 + 1) + Math.sin(t * 5.1) * .3) * .005 * h * 4, q[5]); if (q[7]) c.rotateZ(q[7]); if (S.shake > 0) { c.rotateX((Math.random() - .5) * S.shake * S.shake * .03); c.rotateY((Math.random() - .5) * S.shake * S.shake * .03); } c.fov = q[6] || 50; c.updateProjectionMatrix(); c.updateMatrixWorld(); GFX.U.uCam.value.copy(c.position); GFX.vscene.visible = false; }
  draw(); GFX.vscene.visible = true; };
}
