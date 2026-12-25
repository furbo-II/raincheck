'use strict';
// One match: rules, scoring, bots, hit detection with lag compensation. Lives in the host's page (or in Node for tests).
// Talks to the outside only through send(playerId, message), so it does not care how players are connected.
(root => {
const { MAP, SIM, NAV, BREAKS, CORE, BOSS } = root, { K, DT, WEAPONS, EV, EYE } = SIM;
const ZONES = [
  { name: 'Plaza', x0: -9, z0: -7, x1: 9, z1: 7, y0: -.5, y1: 3.4 },
  { name: 'Noodle bar', x0: -28, z0: -20, x1: -14, z1: -8, y0: -.5, y1: 3.9 },
  { name: 'Parking roof', x0: 12, z0: 8, x1: 29, z1: 21, y0: 4, y1: 8.5 },
  { name: 'Arcade', x0: -27, z0: 9, x1: -12, z1: 20, y0: -.5, y1: 3.9 },
  { name: 'Container yard', x0: -5, z0: 9.6, x1: 9.6, z1: 24, y0: -.5, y1: 7.5 },
  { name: 'Hotel street', x0: 13, z0: -11, x1: 29, z1: 1.5, y0: -.5, y1: 3.9 },
  { name: 'North bridge', x0: -14, z0: -14.2, x1: 14, z1: -8, y0: -.5, y1: 7.5 }
];
const ZTIME = 45, NEXT = 10, inZone = (z, p) => p.x > z.x0 && p.x < z.x1 && p.z > z.z0 && p.z < z.z1 && p.y > z.y0 && p.y < z.y1;
const zoneNodes = () => { for (const z of ZONES) z.nodes ??= NAV.reach.filter(n => inZone(z, n) && n.x > z.x0 + .8 && n.x < z.x1 - .8 && n.z > z.z0 + .8 && n.z < z.z1 - .8); }; zoneNodes();
// what a figure looks like: one number of 16 bits. Bit 0 is the body, 0 a fighter and 1 a droid, then five kinds of gear with 3 bits each (outfit, head, armour, arms, back), each taken modulo what the figures have. A bot always looks the same, people choose
const LOOK = { of: name => { let h = 2166136261; for (const c of String(name)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return ((h >>> 16) ^ h) & 0xffff; }, get: (v, i) => i ? v >> (i * 3 - 2) & 7 : v & 1, set: (v, i, n) => i ? v & ~(7 << (i * 3 - 2)) | (n & 7) << (i * 3 - 2) : v & ~1 | n & 1, ok: v => Number.isInteger(v) && v >= 0 && v < 65536 };
const NAMES = ['Vex', 'Moth', 'Kilo', 'Juno', 'Rook', 'Static', 'Ember', 'Nyx', 'Ghost', 'Pixel', 'Echo', 'Sable'];
const PICK = { health: 14, shield: 22, over: 50 };
const HEAL = [5, 14]; // seconds without damage before repair starts, points a second
const DIFF = [ // reaction s, aim error rad, turn rad/s, burst discipline; hit: share of full damage bots do to people; gang: how many bots may go for the same person
  { react: .55, err: .1, turn: 3.6, fire: .5, dash: .2, hit: .5, gang: 1 }, { react: .32, err: .053, turn: 5.5, fire: .75, dash: .5, hit: .8, gang: 2 }, { react: .18, err: .024, turn: 9, fire: .95, dash: .9, hit: 1, gang: 9 }];
const unit = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const SKY = { r: 4.4, dmg: 95, direct: 0, knock: 9 };
const wrap = a => { while (a > Math.PI) a -= 6.283185; while (a < -Math.PI) a += 6.283185; return a; };

// look along the way to the zone, not at a wall
const face = (s, z) => { const w = NAV.path(NAV.nearest(s.x, s.y, s.z), z.nodes[z.nodes.length >> 1]); let t = null; for (const e of (w || []).slice(2, 14)) { if (!SIM.los(s.x, s.y + EYE, s.z, e.n.x, e.n.y + 1.2, e.n.z)) break; t = e.n; } return t ? Math.atan2(-(t.x - s.x), -(t.z - s.z)) : s.a; };
class Room {
  constructor(send, o = {}) {
    this.send = send; this.o = { max: 8, bots: true, diff: 1, teams: false, goal: 150, time: 420, ...o, map: MAP.id }; if (this.o.mode === 'core') Object.assign(this.o, { teams: true, time: o.time || 480 });
    this.pl = new Map(); this.nid = 1; this.t = 0; this.tick = 0; this.acc = 0; this.proj = []; this.pid = 1; this.fresh(); this.fill();
  }
  fresh() {
    this.gone = new Map(); this.state = 'play'; this.left = this.o.time; this.zi = Math.floor(Math.random() * ZONES.length); this.zn = this.pickZone(); this.zt = ZTIME; this.zs = 0; this.zo = 0;
    this.picks = MAP.pickups.map((p, i) => ({ ...p, i, at: p.t === 'over' ? 20 : 0 })); this.proj = []; this.sky = []; this.brk = MAP.brk.map(b => { BREAKS.set(b.id, 0); return { hp: b.K.hp, t: 0, by: 0 }; });
    if (this.o.mode === 'core') CORE.reset(this); BOSS.reset(this); for (const p of this.pl.values()) { p.score = p.kills = p.deaths = p.cap = p.streak = p.strike = 0; }
  }
  pickZone() { let n; do n = Math.floor(Math.random() * ZONES.length); while (n === this.zi || n === this.zp); return n; }
  all(m, not) { for (const p of this.pl.values()) if (!p.bot && p.id !== not) this.send(p.id, m); }
  // ---- joining and leaving
  add(name, bot, look) {
    const used = new Set([...this.pl.values()].map(p => p.col)); let col = 0; while (used.has(col)) col++;
    const p = { id: this.nid++, name, look: LOOK.ok(look) ? look : LOOK.of(name), bot: bot || null, col, s: SIM.newPlayer(), hp: 0, sh: 0, dead: 0, resp: .1, prot: 0, over: 0, score: 0, kills: 0, deaths: 0, cap: 0, streak: 0, multi: 0, lastK: -9, q: [], ack: 0, hist: [], budget: 12, still: 0, sx: 0, sz: 0, seen: 0, idle: 0, dmgBy: new Map() };
    let a = 0, b = 0; for (const q of this.pl.values()) q.team ? b++ : a++; p.team = a <= b ? 0 : 1; this.pl.set(p.id, p); return p;
  }
  // key: the same for the same player, so that somebody who lost the connection gets the score and the team back
  join(name, look, key) {
    const g = key && this.gone.get(key), old = g && this.t - g.t < 180 ? g : null; this.gone.delete(key);
    const humans = [...this.pl.values()].filter(p => !p.bot).length; if (humans >= this.o.max) return null;
    if (this.pl.size >= this.o.max) { const men = t => this.o.teams ? [...this.pl.values()].filter(p => !p.bot && p.team === t).length * 1e4 : 0, rank = p => (old && this.o.teams && p.team !== old.team ? 1e7 : 0) + men(p.team) + p.score + (this.core && this.core.by === p.id ? 1e6 : 0), b = [...this.pl.values()].filter(p => p.bot).sort((a, b) => rank(a) - rank(b))[0]; // in teams: from the side with fewer people
      if (b) this.remove(b.id); }
    const p = this.add(String(name || 'Runner').replace(/[^\p{L}\p{N} _.-]/gu, '').slice(0, 14).trim() || 'Runner', null, look); if (key) p.key = key; if (old) for (const k of ['team', 'score', 'kills', 'deaths', 'cap']) p[k] = old[k]; this.fill();
    this.send(p.id, { k: 'welcome', id: p.id, o: this.o, ps: this.roster(), z: this.zone(), left: this.left, state: this.state, t: this.t }); this.all({ k: 'ps', ps: this.roster() }, p.id); this.all({ k: 'msg', s: p.name + (old ? ' is back' : ' joined') }, p.id); return p.id;
  }
  remove(id) { const p = this.pl.get(id); if (!p) return; if (this.core) CORE.drop(this, p); this.pl.delete(id); if (this.zo === id) this.zo = 0; this.all({ k: 'ps', ps: this.roster() }); }
  leave(id) { const p = this.pl.get(id); if (!p) return; if (p.key) this.gone.set(p.key, { t: this.t, team: p.team, score: p.score, kills: p.kills, deaths: p.deaths, cap: p.cap }); this.remove(id); this.all({ k: 'msg', s: p.name + ' left' }); this.fill(); this.all({ k: 'ps', ps: this.roster() }); }
  fill() {
    const bots = [...this.pl.values()].filter(p => p.bot); const want = this.o.bots ? this.o.max : 0;
    while (this.pl.size < want) { const used = new Set([...this.pl.values()].map(p => p.name)); const name = NAMES.filter(n => !used.has(n)).sort(() => Math.random() - .5)[0]; this.add(name, { think: 0, path: null, pi: 0, tgt: null, see: 0, yaw: 0, pitch: 0, ex: 0, ey: 0, strafe: 1, st: 0, w: 0, stuck: 0, lx: 0, lz: 0, trait: Math.random(), hunt: 0, seq: 0 }, LOOK.set(LOOK.of(name), 0, NAMES.indexOf(name))); } // as many fighters as droids
    if (!this.o.bots) bots.forEach(b => this.pl.delete(b.id));
  }
  // in team matches one side are the fighters and the other the droids, so that the shape alone tells them apart
  roster() { return [...this.pl.values()].map(p => ({ id: p.id, n: p.name, b: p.bot ? 1 : 0, c: p.col, l: this.o.teams ? LOOK.set(p.look, 0, p.team) : p.look, tm: p.team, s: Math.floor(p.score), k: p.kills, d: p.deaths, z: Math.floor(p.cap) })); }
  zone() { return { i: this.zi, n: this.zt < NEXT ? this.zn : -1, t: +this.zt.toFixed(1), s: this.zs, o: this.zo }; }
  input(id, cmds) {
    const p = this.pl.get(id); if (!p || !Array.isArray(cmds)) return;
    for (const c of cmds.slice(0, 16)) if (c.seq > p.ack && !p.q.some(q => q.seq === c.seq) && Number.isFinite(c.yaw) && Number.isFinite(c.pitch)) p.q.push({ seq: c.seq | 0, b: c.b & 1023, m: c.m & 1023, yaw: wrap(c.yaw % 6.283185), pitch: Math.max(-1.55, Math.min(1.55, c.pitch)), w: c.w & 3, t: +c.t || 0 });
    p.q.sort((a, b) => a.seq - b.seq); if (p.q.length > 30) p.q.splice(0, p.q.length - 30);
  }
  // ---- time
  update(dt) { this.acc = Math.min(this.acc + dt, .25); while (this.acc >= DT) { this.acc -= DT; this.step(); } }
  step() {
    this.t += DT; this.tick++;
    if (this.state === 'end') { this.left -= DT; if (this.left <= 0) { this.fresh(); for (const p of this.pl.values()) { p.dead = 1; p.resp = .05; p.over = 0; } this.all({ k: 'start', z: this.zone(), left: this.left, ps: this.roster() }); } }
    for (const p of this.pl.values()) {
      if (p.dead || p.hp <= 0) { p.resp -= DT; if (p.q.length) { p.ack = p.q[p.q.length - 1].seq; p.q.length = 0; } if (p.resp <= 0 && this.state === 'play') this.spawn(p); continue; }
      if (p.bot) p.q.push(this.think(p));
      p.budget = Math.min(p.budget + 1.08, 14); let n = p.bot ? 1 : Math.min(p.q.length, p.q.length > 6 ? 3 : p.q.length > 1 ? 2 : 1);
      while (n-- > 0 && p.budget >= 1 && p.q.length && p.hp > 0) { p.budget--; this.cmd(p, p.q.shift()); }
      if (MAP.pit && p.hp > 0 && p.s.y < MAP.pit) { this.fall(p); continue; }
      p.prot = Math.max(0, p.prot - DT); if (p.hp > 0 && p.hp < 100 && this.t - (p.hitT || 0) > HEAL[0]) p.hp = Math.min(100, p.hp + HEAL[1] * DT); p.over = Math.max(0, p.over - DT);
      // standing around gives your position away
      if (Math.hypot(p.s.x - p.sx, p.s.z - p.sz) > 4.5) { p.sx = p.s.x; p.sz = p.s.z; p.still = 0; p.seen = 0; } else if (this.core || !inZone(ZONES[this.zi], p.s)) { p.still += DT; if (p.still > 8) { if (!p.seen && !p.bot) this.send(p.id, { k: 'seen' }); p.seen = 1; } } else p.still = 0;
      p.hist.push({ t: this.t, x: p.s.x, y: p.s.y, z: p.s.z }); if (p.hist.length > 40) p.hist.shift();
    }
    this.stepProj(); this.stepSky(); this.stepBreaks(); if (this.state === 'play') this.rules();
    if (this.tick % 2 === 0) this.snap();
    if (this.tick % 30 === 0) this.all({ k: 'sc', ps: this.roster(), left: +this.left.toFixed(1) });
  }
  rules() {
    this.left -= DT; if (this.core) CORE.step(this); else this.zone1(); BOSS.step(this); this.pickups(); this.finish();
  }
  zone1() {
    this.zt -= DT; if (this.zt <= 0) { this.zp = this.zi; this.zi = this.zn; this.zn = this.pickZone(); this.zt = ZTIME; this.zo = 0; this.zs = 0; this.all({ k: 'zone', z: this.zone() }); }
    const z = ZONES[this.zi], ins = []; for (const p of this.pl.values()) { p.inz = p.hp > 0 && inZone(z, p.s); if (p.inz) ins.push(p); }
    const teams = new Set(ins.map(p => this.o.teams ? 'T' + p.team : p.id)); const st = teams.size === 0 ? 0 : teams.size === 1 ? 1 : 2, ow = st === 1 ? ins[0].id : 0;
    if (st !== this.zs || ow !== this.zo) { this.zs = st; this.zo = ow; }
    if (st === 1) for (const p of ins) { const v = 2 * DT / (this.o.teams ? ins.length : 1); p.score += v; p.cap += v; }
  }
  pickups() {
    for (const k of this.picks) { if (k.at > 0) { k.at -= DT; continue; } for (const p of this.pl.values()) if (p.hp > 0 && Math.abs(p.s.x - k.x) < 1 && Math.abs(p.s.z - k.z) < 1 && Math.abs(p.s.y - k.y) < 1.4) {
      if (k.t === 'health') { if (p.hp >= 100) continue; p.hp = Math.min(100, p.hp + 50); } else if (k.t === 'shield') { if (p.sh >= 75) continue; p.sh = Math.min(75, p.sh + 50); } else p.over = 12;
      k.at = PICK[k.t]; this.all({ k: 'pick', i: k.i, id: p.id, t: k.t }); break; } }
  }
  finish() {
    let win = null; if (this.core) win = CORE.over(this); else if (this.o.teams) { const s = [0, 0]; for (const p of this.pl.values()) s[p.team] += p.score; if (Math.max(...s) >= this.o.goal * 4 || this.left <= 0) win = { tm: s[0] >= s[1] ? 0 : 1 }; }
    else { const top = [...this.pl.values()].sort((a, b) => b.score - a.score || b.kills - a.kills)[0]; if (top && (top.score >= this.o.goal || this.left <= 0)) win = { id: top.id }; }
    if (win) { this.state = 'end'; this.left = 11; this.boss = null; this.all({ k: 'end', win, ps: this.roster(), left: this.left }); }
  }
  spawn(p) {
    let best = null, bs = -1e9; for (const s of MAP.spawns) { let d = 60; for (const q of this.pl.values()) if (q !== p && q.hp > 0 && !(this.o.teams && q.team === p.team)) { let e = Math.hypot(q.s.x - s.x, q.s.z - s.z); if (e < 45 && SIM.los(q.s.x, q.s.y + EYE, q.s.z, s.x, s.y + 1.2, s.z)) e *= .35; d = Math.min(d, e); } const z = ZONES[this.zi], near = d; d = Math.min(d, 26) - Math.abs(Math.hypot((z.x0 + z.x1) / 2 - s.x, (z.z0 + z.z1) / 2 - s.z) - 22) * .25 + Math.random() * 5; if (this.core) d = CORE.spawnAt(this, p, s, near) + Math.random() * 5; if (d > bs) { bs = d; best = s; } }
    const w = p.s.w, seq = p.s.seq, lb = p.s.lb; p.s = SIM.newPlayer(); Object.assign(p.s, { x: best.x, y: best.y, z: best.z, yaw: best.a, w, seq, lb }); p.hp = 100; p.sh = 0; p.over = 0; p.dead = 0; p.prot = 1.4; p.still = 0; p.seen = 0; p.sx = best.x; p.sz = best.z; p.hist.length = 0; p.dmgBy.clear(); p.life = (p.life || 0) + 1;
    if (p.bot) { p.bot.yaw = best.a; p.bot.pitch = 0; p.bot.path = null; p.bot.tgt = null; p.bot.think = 0; }
    this.all({ k: 'spawn', id: p.id, x: best.x, y: best.y, z: best.z, a: face(best, this.core ? { nodes: [NAV.nearest(MAP.core.x, MAP.core.y, MAP.core.z)] } : ZONES[this.zi]) });
  }
  // ---- one player command
  cmd(p, c) {
    if (p.s.dashT > 0) for (const b of MAP.brk) if (b.k === 'glass' && b.st < 2 && BREAKS.dist(b, p.s.x, p.s.y + .9, p.s.z) < .95) this.crack(b, 99, p.id); // a dash goes through glass
    if (this.state !== 'play') c.b &= ~(K.FIRE | K.NADE);
    const ev = SIM.move(p.s, c), r = SIM.weapon(p.s, c); p.ack = c.seq; if (r & 1) this.fire(p, c); if (r & 16) this.toss(p);
    if (ev & ~EV.LAND || r & 4) this.all({ k: 'ev', id: p.id, e: ev, r: r & 4 }, p.id);
  }
  posAt(p, t) { // where a player stood at host time t
    const h = p.hist; if (!h.length || t >= h[h.length - 1].t) return p.s; if (t <= h[0].t) return h[0];
    for (let i = h.length - 1; i > 0; i--) if (h[i - 1].t <= t) { const a = h[i - 1], b = h[i], u = (t - a.t) / (b.t - a.t || 1); return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u }; } return p.s;
  }
  toss(p) { const s = p.s, j = { id: this.pid++, by: p.id, ...SIM.throwNade(s.x, s.y + EYE, s.z, s.yaw, s.pitch, s.vx, s.vz), life: SIM.NADE.fuse, over: p.over > 0, n: p.strike ? 2 : 1 }; p.prot = 0; if (p.strike) { p.strike = 0; if (!p.bot) this.send(p.id, { k: 'strike', v: 0 }); } this.proj.push(j); this.all({ k: 'proj', j, by: p.id }); }
  // try a few throwing angles and return the one that ends closest to a target, or null if none gets near
  // one throwing angle per call, so that planning a throw never holds up a frame: undefined while still looking, null if nothing fits
  lob(b, s, x, y, z, t, yaw) { const l = b.lob ||= { p: -.5, best: 3.2, a: null }, p = l.p; { const j = SIM.throwNade(x, y, z, yaw, p, s.vx, s.vz); for (let k = 0; k < SIM.NADE.fuse * 30; k++) SIM.flyNade(j, 1 / 30); const d = Math.hypot(j.x - t.x - t.vx * .5, j.y - t.y - .5, j.z - t.z - t.vz * .5); if (d < l.best) { l.best = d; l.a = p; } } if ((l.p += .12) < .95) return; b.lob = null; return l.a; }
  flyNade(j) { const v = Math.hypot(j.vx, j.vy, j.vz) || 1; for (const b of BREAKS.along(j.x, j.y, j.z, j.vx / v, j.vy / v, j.vz / v, v * DT)) if (b.k === 'glass') this.crack(b, 99, j.by); SIM.flyNade(j, DT); return (j.life -= DT) <= 0; }
  foe(a, b) { return a !== b && !(this.o.teams && a.team === b.team); }
  fire(p, c) {
    const s = p.s, w = WEAPONS[s.w], ox = s.x, oy = s.y + EYE, oz = s.z; p.prot = 0; p.fired = this.t;
    this.all({ k: 'fire', id: p.id, w: s.w, x: ox, y: oy, z: oz, a: s.yaw, p: s.pitch, q: c.seq, bl: s.bloom, zm: c.b & K.ZOOM ? 1 : 0 }, p.id);
    const f = SIM.pellets(w, s.yaw, s.pitch, s.bloom, c.b & K.ZOOM, c.seq);
    if (w.proj) { const d = f[0], j = { id: this.pid++, by: p.id, x: ox + d[0] * .6, y: oy + d[1] * .6 - .1, z: oz + d[2] * .6, vx: d[0] * w.proj.v, vy: d[1] * w.proj.v, vz: d[2] * w.proj.v, life: w.proj.life, over: p.over > 0 }; this.proj.push(j); this.all({ k: 'proj', j, by: p.id }); s.bloom = 0; return; }
    const t = p.bot ? this.t : Math.max(this.t - .4, Math.min(this.t, c.t || this.t)), hit = new Map(), B = this.boss && BOSS.past(this.boss, t); let bd = 0, bw = 0, bh = null;
    for (const d of f) {
      const wh = SIM.ray(ox, oy, oz, ...d, w.range, 1), max = wh ? wh.t : w.range, dm = w.dmg * SIM.falloff(w, max) * (p.over > 0 ? 2 : 1); let stop = max; const hs = [], wb = wh && wh.b.brk;
      for (const q of this.pl.values()) if (q.hp > 0 && this.foe(p, q)) { const P = this.posAt(q, t), h = SIM.rayPlayer(ox, oy, oz, ...d, max, P.x, P.y, P.z); if (h) hs.push([h, q]); }
      hs.sort((a, b) => a[0].t - b[0].t); const T = B && BOSS.ray(B, ox, oy, oz, ...d, hs.length && !w.pierce ? hs[0][0].t : max); if (T) { const m = BOSS.worth(T.part, this.boss.vent > .5); bd += w.dmg * m * SIM.falloff(w, T.t); bw |= m > 1; bh = [ox + d[0] * T.t, oz + d[2] * T.t]; stop = T.t; while (hs.length && hs[hs.length - 1][0].t > T.t) hs.pop(); } else if (hs.length && !w.pierce) stop = hs[0][0].t; for (const b of BREAKS.along(ox, oy, oz, ...d, stop)) this.crack(b, dm, p.id); if (wb && stop === max) this.crack(wb, dm, p.id);
      for (const [h, q] of w.pierce ? hs : hs.slice(0, 1)) { const m = hit.get(q) || { d: 0, head: 0 }; m.d += w.dmg * (h.head ? w.head : 1) * SIM.falloff(w, h.t); m.head |= h.head; hit.set(q, m); }
    }
    s.bloom = Math.min(w.bloomMax, s.bloom + w.bloom); if (bd) BOSS.hurt(this, p, bd * (p.over > 0 ? 2 : 1), bw, ...bh);
    for (const [q, m] of hit) this.hurt(q, p, m.d * (p.over > 0 ? 2 : 1), m.head, ox, oz, s.w, w.push);
  }
  hurt(q, p, d, head, fx, fz, w, push = 0) {
    if (q.hp <= 0 || q.prot > 0 && q !== p) return; if (q.s.load && p && p !== q) d *= MAP.core.tough || CORE.TOUGH; if (p && p.bot && !q.bot) d *= (DIFF[this.o.diff] || DIFF[1]).hit; q.hitT = this.t; d = Math.round(d); if (d <= 0) return; const ab = Math.min(q.sh, Math.ceil(d * .75)); q.sh -= ab; q.hp -= d - ab; if (q.hp < 1) q.hp = 0; /* healing leaves fractions, and the display would show a living player with 0 */
    if (push && q !== p) { const l = Math.hypot(q.s.x - fx, q.s.z - fz) || 1; q.s.vx += (q.s.x - fx) / l * push; q.s.vz += (q.s.z - fz) / l * push; }
    if (p && p !== q) q.dmgBy.set(p.id, this.t); if (q.bot && p && p !== q) { q.bot.hurt = p.id; q.bot.hurtT = this.t; }
    const m = { k: 'hurt', id: q.id, by: p ? p.id : 0, d, head: head ? 1 : 0, hp: Math.max(0, q.hp), sh: q.sh, x: fx, z: fz }; for (const o of [q, p]) if (o && !o.bot) { this.send(o.id, m); if (o === p && q === p) break; }
    if (q.hp <= 0) this.kill(q, p, w, head);
  }
  // the reward for three kills in one life: the next grenade marks a place, and a second later the sky opens fire on it.
  // Bolts come from straight above and stop at the first roof, so going indoors helps
  aim(j) { this.all({ k: 'sky', x: j.x, y: j.y, z: j.z, by: j.by }); for (let n = 0; n < 8; n++) { const a = n * 2.4 + Math.random(), r = n ? 1.2 + Math.random() * 4.2 : 0; this.sky.push({ t: 1.15 + n * .15, x: j.x + Math.cos(a) * r, z: j.z + Math.sin(a) * r, by: j.by, over: j.over }); } }
  stepSky() { for (let i = this.sky.length - 1; i >= 0; i--) { const b = this.sky[i]; if ((b.t -= DT) > 0) continue; this.sky.splice(i, 1); const h = SIM.ray(b.x, 26, b.z, 0, -1, 0, 45); if (!h) continue; const y = 26 - h.t; this.all({ k: 'bolt', x: b.x, y, z: b.z }); if (h.b && h.b.brk) this.crack(h.b.brk, 200, b.by); this.blast(b.x, y + .3, b.z, SKY, b.by, null, b.over, 9, .5); } }
  // over the edge: whoever hit them last gets the point
  fall(q) { let by = null, t = this.t - 5; for (const [id, at] of q.dmgBy) if (at > t && this.pl.has(id)) { t = at; by = this.pl.get(id); } this.kill(q, by, 6, 0); }
  kill(q, p, w, head) {
    q.hp = 0; q.dead = 1; q.deaths++; q.resp = this.core ? (MAP.core.wait || [4, 4])[q.team] : 2.6; q.over = 0; const end = q.streak; q.streak = 0; let pts = 0; const tags = [], had = this.core && this.core.by === q.id; if (this.core) CORE.drop(this, q);
    if (p && p !== q) {
      p.kills++; p.streak++; pts = 5; if (q.inz) { pts += 3; tags.push('Zone clear'); } if (had) { pts += 5; tags.push('Core stopped'); } if (w === 6) tags.push('Over the edge'); if (p.over > 0) tags.push('Overdrive'); if (head) { pts++; tags.push('Headshot'); } if (this.t - p.lastK < 4) { p.multi++; pts += 2; tags.push(['', '', 'Double kill', 'Triple kill', 'Quad kill', 'Unstoppable'][Math.min(5, p.multi)]); } else p.multi = 1; p.lastK = this.t; if (end >= 4) { pts += 3; tags.push('Streak ended'); } if (p.streak === 5) tags.push('Five in a row'); if (p.streak % 3 === 0 && !p.strike) { p.strike = 1; if (!p.bot) this.send(p.id, { k: 'strike', v: 1 }); }
      p.score += pts; if (p.hp > 0) p.hp = Math.min(100, p.hp + 20);
      for (const [id, t] of q.dmgBy) { const a = this.pl.get(id); if (a && a !== p && this.t - t < 5) { a.score += 2; if (!a.bot) this.send(a.id, { k: 'assist', id: q.id }); } }
    } else if (w < 11) q.score = Math.max(0, q.score - 2);
    this.all({ k: 'die', id: q.id, by: p ? p.id : 0, w, head: head ? 1 : 0, pts, tags, x: q.s.x, y: q.s.y, z: q.s.z, vx: q.s.vx, vz: q.s.vz });
  }
  stepProj() {
    for (let i = this.proj.length - 1; i >= 0; i--) {
      const j = this.proj[i]; if (j.n) { if (this.flyNade(j)) { this.proj.splice(i, 1); this.all({ k: 'boom', id: j.id, x: j.x, y: j.y, z: j.z, n: j.n }); if (j.n === 2) { this.aim(j); continue; } this.blast(j.x, j.y + .25, j.z, { ...SIM.NADE, direct: 0 }, j.by, null, j.over, 7, .6); } continue; }
      const own = this.pl.get(j.by), P = WEAPONS[3].proj; j.vy -= P.g * DT; const v = Math.hypot(j.vx, j.vy, j.vz), d = [j.vx / v, j.vy / v, j.vz / v], len = v * DT; let t = len + 1, who = null;
      const h = SIM.ray(j.x, j.y, j.z, ...d, len + .1); if (h) t = h.t;
      for (const q of this.pl.values()) if (q.hp > 0 && (q.id !== j.by || j.life < P.life - .3) && !(own && this.o.teams && q.team === own.team)) { const r = SIM.rayPlayer(j.x, j.y, j.z, ...d, len + .3, q.s.x, q.s.y, q.s.z); if (r && r.t < t) { t = r.t; who = q; } }
      const T = own && this.boss && BOSS.ray(this.boss, j.x, j.y, j.z, ...d, Math.min(t, len + .3)); if (T) { t = T.t; who = null; }
      j.life -= DT; if (t > len && j.life > 0) { j.x += j.vx * DT; j.y += j.vy * DT; j.z += j.vz * DT; continue; }
      const k = Math.max(0, Math.min(t, len) - .12), x = j.x + d[0] * k, y = j.y + d[1] * k, z = j.z + d[2] * k; this.proj.splice(i, 1); this.all({ k: 'boom', id: j.id, x, y, z }); if (T) { const m = BOSS.worth(T.part, this.boss.vent > .5); BOSS.hurt(this, own, 40 * m * (j.over ? 2 : 1), m > 1, x, z); } this.blast(x, y, z, { ...P, dmg: WEAPONS[3].dmg }, j.by, who, j.over, 3, .4);
    }
  }
  // an explosion: players, then everything breakable near it. self is the share of damage its owner takes
  blast(x, y, z, P, by, who, over, w, self) {
    const own = this.pl.get(by); BOSS.blast(this, own, x, y, z, P, over); {
      for (const q of this.pl.values()) if (q.hp > 0) {
        const dx = q.s.x - x, dy = q.s.y + .9 - y, dz = q.s.z - z, r = Math.hypot(dx, dy, dz), me = q.id === by; if (r > P.r || q !== who && !SIM.los(x, y, z, q.s.x, q.s.y + .9, q.s.z) && !SIM.los(x, y, z, q.s.x, q.s.y + 1.6, q.s.z)) continue;
        const f = q === who ? 1 : 1 - Math.max(0, r - .8) / (P.r - .8) * .8; const kn = P.knock * f * (me ? 1 : .6) / (r || 1); if (me || !(own && this.o.teams && q.team === own.team)) { q.s.vx += dx * kn; q.s.vy += Math.max(dy, .3) * kn * .8; q.s.vz += dz * kn; q.s.g = 0; }
        const dm = (P.dmg * f + (q === who ? P.direct : 0)) * (over ? 2 : 1); if (me) this.hurt(q, q, dm * self, 0, x, z, w); else if (own ? this.foe(own, q) : true) this.hurt(q, own || null, dm, 0, x, z, w);
      }
    }
    for (const b of MAP.brk) { const r = BREAKS.dist(b, x, y, z); if (b.st < 2 && r < P.r) this.crack(b, P.dmg * (1.1 - r / P.r), by, 1); }
  }
  // ---- things that break
  crack(b, d, by, chain) {
    const s = this.brk[b.id];
    if (b.k === 'wall') { if (b.st === 2) return; s.hp -= d; if (s.hp > 0) { if (!b.st && s.hp < b.K.hp * .6) BREAKS.set(b.id, 1); return; } BREAKS.set(b.id, 2); s.t = b.K.back; if (b.over) this.crack(b.over, 999, by); return; } // a slab with nothing under it comes down too
    if (b.st) return; s.hp -= d; if (s.hp > 0) return; s.by = by;
    if (b.k === 'drop') { BREAKS.set(b.id, 1); s.t = b.K.fall; return; }
    if (b.K.blast) { BREAKS.set(b.id, 1); s.t = b.K.fuse * (chain ? .8 + Math.random() * .8 : b.k === 'car' ? 1 : .3); } else { BREAKS.set(b.id, 2); s.t = b.K.back; }
  }
  // a container hits the ground: whoever stands under it is gone, whatever stands under it breaks
  land(b, s) {
    const L = b.low, by = this.pl.get(s.by); s.t = b.K.back;
    for (const q of this.pl.values()) if (q.hp > 0 && q.s.x > L.x0 - .3 && q.s.x < L.x1 + .3 && q.s.z > L.z0 - .3 && q.s.z < L.z1 + .3 && q.s.y > L.y0 - 1 && q.s.y < L.y1) { q.prot = 0; q.sh = 0; this.hurt(q, !by || by === q ? q : this.foe(by, q) ? by : q, 999, 0, b.x, b.z, 8); }
    { const B = this.boss; if (B && by && B.x > L.x0 - 1.4 && B.x < L.x1 + 1.4 && B.z > L.z0 - 1.4 && B.z < L.z1 + 1.4 && Math.abs(B.y - L.y0) < 2) BOSS.hurt(this, by, 900, 1, b.x, b.z); }
    for (const o of MAP.brk) if (o !== b && o.x0 < L.x1 && o.x1 > L.x0 && o.z0 < L.z1 && o.z1 > L.z0 && o.y0 < L.y1 && o.y1 > L.y0) this.crack(o, 999, s.by, 1);
    for (const q of this.pl.values()) if (q.hp > 0) { const dx = q.s.x - b.x, dz = q.s.z - b.z, r = Math.hypot(dx, dz) || 1; if (r < 6 && Math.abs(q.s.y - L.y0) < 2) { const k = 7 * (1 - r / 7); q.s.vx += dx / r * k; q.s.vz += dz / r * k; q.s.vy += 2.5; q.s.g = 0; } }
    BREAKS.set(b.id, 2);
  }
  stepBreaks() {
    for (const b of MAP.brk) {
      const s = this.brk[b.id]; if (!b.st || b.k === 'wall' && b.st === 1 || (s.t -= DT) > 0) continue; if (b.under && b.under.st === 2) { s.t = .4; continue; }
      if (b.k === 'drop' && b.st === 1) { this.land(b, s); continue; }
      if (b.st === 1) { BREAKS.set(b.id, 2); s.t = b.K.back; this.blast(b.x, b.y0 + .6, b.z, { ...b.K.blast, direct: 0 }, s.by, null, 0, b.k === 'car' ? 5 : 4, .7); continue; }
      let near = 0; if (b.box) for (const p of this.pl.values()) if (p.hp > 0 && BREAKS.dist(b.low || b, p.s.x, p.s.y + .9, p.s.z) < 2.2) near = 1; if (near) { s.t = 1; continue; } // never grow back into somebody
      BREAKS.set(b.id, 0); s.hp = b.K.hp;
    }
  }
  // ---- network snapshot
  snap() {
    const ps = [], z = this.zone(); for (const p of this.pl.values()) if (p.hp > 0) ps.push({ id: p.id, x: p.s.x, y: p.s.y, z: p.s.z, a: p.s.yaw, p: p.s.pitch, w: p.s.w, f: (p.s.g ? 1 : 0) | (p.s.rel > 0 ? 2 : 0) | (p.prot > 0 ? 4 : 0) | (p.over > 0 ? 8 : 0) | (p.s.dashT > 0 ? 16 : 0) | (p.seen ? 32 : 0) | (p.sh > 0 ? 64 : 0) });
    const bk = BREAKS.pack(); let pk = 0; for (const k of this.picks) if (k.at <= 0) pk |= 1 << k.i;
    for (const p of this.pl.values()) if (!p.bot) this.send(p.id, { k: 's', t: this.t, ps, z, pk, bk, ack: p.ack, hp: Math.max(0, p.hp), sh: p.sh, ov: p.over, resp: p.hp > 0 ? 0 : Math.max(0, p.resp), me: p.hp > 0 ? p.s : null, c: this.core || null, bo: this.boss ? BOSS.pack(this.boss) : null }, 1);
  }
  // ---- bots
  think(p) {
    const b = p.bot, s = p.s, D = DIFF[this.o.diff] || DIFF[1], z = ZONES[this.zi], B = this.boss && this.boss.st === 2 ? this.boss : null, fan = B && b.trait < (this.core ? .25 : .7); b.think -= DT; let keys = 0; const ex = s.x, ey = s.y + EYE, ez = s.z;
    if (b.think <= 0) { // choose target and destination a few times a second
      b.think = .14 + Math.random() * .08; let best = null, bd = 150; const crowd = q => { let n = 0; for (const o of this.pl.values()) if (o.bot && o !== p && o.hp > 0 && o.bot.tgt === q.id) n++; return n; };
      for (const q of this.pl.values()) if (q.hp > 0 && this.foe(p, q) && q.prot <= 0) { const dx = q.s.x - ex, dz = q.s.z - ez, d = Math.hypot(dx, dz), ang = Math.abs(wrap(Math.atan2(-dx, -dz) - b.yaw)); const know = q.id === b.tgt || b.hurt === q.id && this.t - b.hurtT < 1.5; if (d > 60 || (!know && ang > 1.15 && d > 5)) continue; if (!SIM.los(ex, ey, ez, q.s.x, q.s.y + 1.45, q.s.z) && !SIM.los(ex, ey, ez, q.s.x, q.s.y + .7, q.s.z)) continue; const v = d + (q.inz ? -8 : 0) + (q.id === b.tgt ? -6 : 0) + (q.s.load ? -18 : 0) + q.hp * .05 + (q.bot || q.id === b.tgt || crowd(q) < D.gang ? 0 : 200); if (v < bd) { bd = v; best = q; } }
      if (B) { const d = Math.hypot(B.x - ex, B.z - ez), v = d + (fan ? -7 : 14) - (b.tgt === BOSS.ID ? 6 : 0) - (B.tgt === p.id ? 8 : 0); if (d < 60 && v < bd && SIM.los(ex, ey, ez, B.x, B.y + 2.4, B.z)) best = B.body; } // the spider tank
      if (best) { if (b.tgt !== best.id) { b.tgt = best.id; b.see = 0; b.ex = (Math.random() - .5) * 6 * D.err; b.ey = (Math.random() - .5) * 4 * D.err; } b.last = { x: best.s.x, y: best.s.y, z: best.s.z, t: this.t }; }
      else if (b.tgt && this.t - (b.last?.t || 0) > .6) b.tgt = null;
      if (best && !s.load && s.g && this.t > (b.hideT || 0) && (s.rel > .5 || p.hp < 45) && D.react < 1) { b.hideT = this.t + 5; const c = this.cover(p, best); if (c) { b.path = c; b.pi = 1; b.stuck = 0; b.hide = b.re = this.t + 1 + Math.random() * .8; } }
      if (!(b.esc > 0) && !(this.t < b.hide) && (!b.path || b.pi >= b.path.length || this.t > b.re) && this.planned !== this.tick) { this.planned = this.tick; // one way to look for per step, so that the step stays short
        let g = null; const low = p.hp < 45 && !s.load, inz = !this.core && inZone(z, s);
        if (low || !s.load && Math.random() < .12) { let dd = low ? 30 : 14; for (const k of this.picks) if (k.at <= 0 && (k.t !== 'health' || p.hp < 80) && (k.t !== 'shield' || p.sh < 40)) { const d = Math.hypot(k.x - s.x, k.z - s.z) + Math.abs(k.y - s.y) * 2; if (d < dd) { dd = d; g = NAV.nearest(k.x, k.y, k.z); } } }
        if (!g && fan && !s.load && Math.random() < .8) { const a = Math.random() * 6.283; g = NAV.nearest(B.x + Math.cos(a) * 10, B.y, B.z + Math.sin(a) * 10); } if (!g && this.core) g = CORE.goal(this, p);
        if (!g && b.trait > .72 && b.last && this.t - b.last.t < 4 && !inz) g = NAV.nearest(b.last.x, b.last.y, b.last.z);
        if (!g && !inz && b.trait > .9 && Math.random() < .4) g = NAV.reach[Math.floor(Math.random() * NAV.reach.length)];
        if (!g) { const Z = this.zt < 7 && Math.random() < .5 ? ZONES[this.zn] : z; g = Z.nodes[Math.floor(Math.random() * Z.nodes.length)]; }
        b.path = NAV.path(NAV.start(s.x, s.y, s.z), g); b.pi = b.path && b.path.length > 1 && Math.hypot(b.path[0].n.x - s.x, b.path[0].n.z - s.z) < .75 ? 1 : 0; if (!b.path && !(b.esc > 0)) { const n = Math.random() < .7 && NAV.back(s.x, s.y, s.z); b.esc = .6 + Math.random(); b.ea = n ? Math.atan2(n.x - s.x, n.z - s.z) : Math.random() * 6.3; const R = SIM.onRamp(s.x, s.z, .4); if (R && s.y < SIM.rampH(R, s.x, s.z) - .5) { const d = R.dir, w = d[1] === '+' ? -1 : 1; b.ea = d[0] === 'x' ? Math.atan2(w, 0) : Math.atan2(0, w); } else if (this.t < b.ledge + 4 || b.off && Math.hypot(s.x - b.off.x, s.z - b.off.z) < 1.5) { b.ea = this.along(b, s); b.esc = 1.2; } b.off = { x: s.x, z: s.z }; } b.re = this.t + (this.core && !s.load ? 1.2 + Math.random() : 3 + Math.random() * 3); b.stuck = 0;
      }
    }
    if (b.sense === undefined || (b.sense -= DT) <= 0) { // what is about to blow up near me, and what could I blow up next to my target
      b.sense = .15; b.run = null; let near = 7.5; for (const o of MAP.brk) if (o.st === 1 && (o.K.blast || o.low)) { const d = Math.hypot(o.x - s.x, o.z - s.z); if (d < near) { near = d; b.run = o; } } for (const j of this.proj) if (j.n && j.life < 1.3) { const d = Math.hypot(j.x - s.x, j.z - s.z); if (d < Math.min(near, 6) && Math.abs(j.y - s.y) < 3) { near = d; b.run = j; } } if (this.boss) { for (const o of this.boss.rings) { const d = Math.hypot(o.x - s.x, o.z - s.z); if (d < o.r + .7 && d < near && Math.abs(o.y - s.y) < 2.5) { near = d; b.run = o; } } if (!b.run && B && Math.hypot(B.x - s.x, B.z - s.z) < 4.5) b.run = B; } if (b.run && D.react > .5 && (b.run.id | 0) % 2) b.run = null;
      b.bomb = null; const e = b.tgt === BOSS.ID ? B && B.body : this.pl.get(b.tgt); if (e && e.hp > 0) for (const o of MAP.brk) if (!o.st && (o.low ? Math.hypot(o.x - e.s.x, o.z - e.s.z) < 2 && Math.abs(o.floor - e.s.y) < 1 : o.K.blast && Math.hypot(o.x - e.s.x, o.z - e.s.z) < 3.4 && Math.abs(o.y0 - e.s.y) < 1.5) && Math.hypot(o.x - s.x, o.z - s.z) > 7 && (o.k !== 'car' || this.brk[o.id].hp < 90)) { const h = SIM.ray(ex, ey, ez, ...unit(o.x - ex, o.y - ey, o.z - ez), 60, 1); if (h && h.b.brk === o) { b.bomb = o; break; } }
    }
    const q = b.tgt === BOSS.ID ? B && B.body : this.pl.get(b.tgt); let wantYaw = b.yaw, wantP = 0, mx = 0, mz = 0; const tgt = q && q.hp > 0 ? q : null;
    if (b.path && b.pi < b.path.length) {
      let e = b.path[b.pi]; let dx = e.n.x - s.x, dz = e.n.z - s.z; const next = b.path[b.pi + 1];
      if (e.k === 3 && b.pi) { const a = b.path[b.pi - 1].n; const pd = MAP.pads.reduce((m, d) => Math.hypot(d.x - a.x, d.z - a.z) < Math.hypot(m.x - a.x, m.z - a.z) ? d : m); if (s.y < 1 && s.g) { dx = pd.x - s.x; dz = pd.z - s.z; } }
      if (Math.hypot(dx, dz) < (next && next.k ? .35 : .65) && Math.abs(e.n.y - s.y) < 1.2) { b.pi++; b.stuck = 0; }
      const l = Math.hypot(dx, dz) || 1; mx = dx / l; mz = dz / l; if ((e.k === 1 || e.k === 4 && s.g) && tgt) mx = mz = 0; else if (e.k === 1 && s.g && l < 1.35 && e.n.y > s.y + .4) keys |= K.JUMP;
      if (e.k === 3 && !s.g) { mx *= Math.min(1, l * .4); mz *= Math.min(1, l * .4); if (l < .5) mx = mz = 0; }
      b.stuck += DT; if (b.stuck > 1.6) { if (!tgt) keys |= K.JUMP; if (b.stuck > 2.4) { b.path = null; b.stuck = 0; if (b.sx !== undefined && Math.hypot(s.x - b.sx, s.z - b.sz) < 1.5) { b.esc = .5 + Math.random() * .7; b.ea = Math.random() * 6.3; } b.sx = s.x; b.sz = s.z; } } wantYaw = Math.atan2(-mx || -1e-6, -mz || -1e-6);
      if (e.k === 4 && s.g && !tgt && !SIM.floor(s.x + mx * .5, s.y, s.z + mz * .5, 1)) keys |= K.JUMP;
    }
    if (b.esc > 0) { b.esc -= DT; mx = Math.sin(b.ea); mz = Math.cos(b.ea); if (s.g && !tgt && Math.random() < .01) keys |= K.JUMP; } // stuck twice in one place, or no way to walk from here: a few steps anywhere
    const px = mx, pz = mz;
    if (tgt) {
      const Q = tgt.boss ? BOSS.aim(B, s) : tgt.s, dx = Q.x - ex, dz = Q.z - ez, d = Math.hypot(dx, dz), W = WEAPONS[s.w]; b.see += DT; b.wt = (b.wt || 0) - DT;
      if (b.wt <= 0) { b.wt = 1.2 + Math.random() * 1.5; b.w = !this.o.arsenal && this.o.only !== undefined ? this.o.only : d < 8 ? 1 : d > 26 ? (Math.random() < .6 ? 2 : 0) : [0, 0, 3, 1, 2][Math.floor(Math.random() * (d < 14 ? 4 : 3))]; }
      let lead = W.proj ? d / W.proj.v : 0; b.ex += (Math.random() - .5) * D.err * .5 - b.ex * DT * 1.6; b.ey += (Math.random() - .5) * D.err * .35 - b.ey * DT * 1.6;
      const tx = dx + tgt.s.vx * lead, tz = dz + tgt.s.vz * lead, ty = Q.y + (tgt.boss ? 0 : W.proj ? .35 : 1.12 + (this.o.diff > 1 ? .2 : 0)) - ey + (W.proj ? .5 * W.proj.g * lead * lead : 0), hd = Math.hypot(tx, tz);
      wantYaw = Math.atan2(-tx, -tz) + b.ex; wantP = Math.atan2(ty, hd) + b.ey; if (b.bomb && !b.bomb.st && b.trait > .75 - D.fire * .6 && !W.proj) { const bx = b.bomb.x - ex, bz = b.bomb.z - ez; wantYaw = Math.atan2(-bx, -bz) + b.ex * .5; wantP = Math.atan2(b.bomb.y - ey, Math.hypot(bx, bz)) + b.ey * .5; }
      b.nt = (b.nt ?? 4 + Math.random() * 8) - DT; if (b.nt <= 0 && s.gc <= 0 && d > 9 && d < 21 && b.see > D.react && Math.abs(wrap(Math.atan2(-dx, -dz) - b.yaw)) < .15) { const a = this.lob(b, s, ex, ey, ez, tgt.s, Math.atan2(-dx, -dz)); if (a === null) b.nt = .7; else if (a !== undefined) { b.nt = [26, 10, 5][this.o.diff] + Math.random() * 10; keys |= K.NADE; wantP = b.pitch = a; wantYaw = b.yaw = Math.atan2(-dx, -dz); } } else b.lob = null;
      const off = Math.abs(wrap(wantYaw - b.yaw)) + Math.abs(wantP - b.pitch);
      if (b.see > D.react && off < Math.max(.05, .7 / Math.max(d, 1)) && s.rel <= 0) { b.burst = (b.burst || 0) - DT; if (b.burst < -.35 / D.fire * (1.2 - D.fire)) b.burst = .25 + Math.random() * .6; if (b.burst > 0 || !W.auto) if (!(W.proj && d < 3.5) && s.g) keys |= K.FIRE; }
      b.st -= DT; if (b.st <= 0) { b.st = .5 + Math.random() * .9; b.strafe = Math.random() < .2 ? 0 : Math.random() < .5 ? 1 : -1; if (Math.random() < .05 * D.dash) keys |= K.DASH; }
      const held = b.path && b.path[b.pi]?.k === 4 && s.g; // waits with its leap until the fight is over, but does not stand still meanwhile
      if (d < 22 || held) { const sx = -dz / (d || 1) * b.strafe, sz = dx / (d || 1) * b.strafe, onway = b.path && b.path[b.pi] && b.path[b.pi].k; const kf = onway === 4 && !s.g ? 0 : this.t < b.hide ? .1 : held ? .75 : onway ? .15 : s.load ? .3 : .75; const nx = mx * (1 - kf) + sx * kf, nz = mz * (1 - kf) + sz * kf; if (!SIM.hitBox(s.x + nx * .8, s.y + .55, s.z + nz * .8, .3, 1.2) && (!held || SIM.floor(s.x + nx * 1.1, s.y, s.z + nz * 1.1, 1))) { mx = nx; mz = nz; b.stuck = Math.max(0, b.stuck - DT * .6); } else b.strafe *= -1; }
    } else { b.w = this.o.only !== undefined ? this.o.only : b.w; if (s.ammo[s.w] < WEAPONS[s.w].mag * .5 && s.rel <= 0) keys |= K.RELOAD; }
    if (b.run) { const dx = s.x - b.run.x, dz = s.z - b.run.z, l = Math.hypot(dx, dz) || 1, bx = dx / l, bz = dz / l; for (const a of [0, .8, -.8, 1.5, -1.5]) { const c = Math.cos(a), t = Math.sin(a), nx = bx * c - bz * t, nz = bx * t + bz * c; if (!SIM.hitBox(s.x + nx, s.y + .55, s.z + nz, .3, 1.2)) { mx = nx; mz = nz; break; } } if (s.dashCd <= 0 && l < 5 && Math.random() < .06 * D.dash) keys |= K.DASH; }
    if (MAP.pit) [mx, mz, keys] = this.mind(p, mx, mz, px, pz, keys);
    const tr = D.turn * DT * (tgt ? 1 : .8), dy = wrap(wantYaw - b.yaw); b.yaw = wrap(b.yaw + Math.max(-tr, Math.min(tr, dy * .22))); b.pitch += Math.max(-tr, Math.min(tr, (wantP - b.pitch) * .2));
    const f = -Math.sin(b.yaw) * mx - Math.cos(b.yaw) * mz, r = Math.cos(b.yaw) * mx - Math.sin(b.yaw) * mz; if (f > .38) keys |= K.F; if (f < -.38) keys |= K.B; if (r > .38) keys |= K.R; if (r < -.38) keys |= K.L;
    keys &= ~(s.lb & (K.JUMP | K.DASH | K.NADE));
    return { seq: ++b.seq, b: keys, m: MAP.pit ? SIM.stick(r, f) : 0, yaw: b.yaw, pitch: b.pitch, w: b.w, t: 0 };
  }
  // the closest spot a few steps away that the enemy cannot see
  cover(p, q) {
    const a = NAV.start(p.s.x, p.s.y, p.s.z), from = new Map([[a, null]]), l = [a]; if (!a) return null;
    for (let i = 0; i < l.length && i < 90; i++) {
      const n = l[i]; if (i && !SIM.los(q.s.x, q.s.y + EYE, q.s.z, n.x, n.y + 1.3, n.z)) { const out = []; for (let m = n; m; m = from.get(m)) out.push({ n: m, k: 0 }); return out.reverse(); }
      for (const [m, , k] of n.l) if (!k && !from.has(m)) { from.set(m, n); l.push(m); }
    }
    return null;
  }
  // standing on a narrow ledge beside a wall, with no way from here: walk along it, keeping the direction for as long as it goes
  along(b, s) { let best = b.ea, bd = -9; for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, x = Math.sin(a), z = Math.cos(a); if (![.35, .7, 1.05].every(d => SIM.floor(s.x + x * Math.min(d, .5), s.y, s.z + z * Math.min(d, .5), 1.6) && !SIM.hitBox(s.x + x * d, s.y + .3, s.z + z * d, .3, 1))) continue; const v = Math.cos(a - (b.dir ?? a)) + Math.random() * .3; if (v > bd) { bd = v; best = a; } } b.dir = best; b.ledge = this.t + 1.2; return best; }
  // keep a bot away from the edge: first its wish, then its way, then back to safe ground
  mind(p, mx, mz, px, pz, keys) {
    const s = p.s, b = p.bot, e = b.path && b.path[b.pi], ok = (x, z, d) => SIM.floor(s.x + x * d + s.vx * .1, s.y, s.z + z * d + s.vz * .1, 6);
    if (e && e.k === 4 && !(s.g && b.tgt)) return [px, pz, keys & ~K.DASH]; if (keys & K.DASH && !ok(mx, mz, 3.6)) keys &= ~K.DASH;
    if (s.g) { if (ok(mx, mz, this.t < b.ledge ? .4 : .7)) return [mx, mz, keys]; keys &= ~K.JUMP; if ((px || pz) && ok(px, pz, .6)) return [px, pz, keys]; }
    else if (e && e.k === 3 || ok(mx, mz, 1.2) && ok(0, 0, 0)) return [mx, mz, keys];
    const n = (s.g && NAV.back(s.x, s.y, s.z)) || NAV.nearest(s.x, s.y, s.z); if (!n) return [0, 0, keys]; if (!s.g && s.vy < -1 && !SIM.floor(s.x, s.y, s.z, 6)) keys |= K.DASH; const dx = n.x - s.x, dz = n.z - s.z, l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l, keys];
  }
}
root.Room = Room; root.LOOK = LOOK; root.ZONES = ZONES; root.inZone = inZone; root.zoneNodes = zoneNodes;
})(typeof globalThis !== 'undefined' ? globalThis : self);
