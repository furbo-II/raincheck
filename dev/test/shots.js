// The scenes of the trailer, filmed with: node dev/test/trailer.js scene NAME /tmp/tr/NAME. Lengths fit the music: a bar is 2.4 s. How a scene is written: stage.js.
const scene = (map, len, code, o = {}) => ({ map, len, scene: `(${code})()`, ...o }), BOSS = { boss: 1 };
module.exports = {
  // ---- the city and its people
  skyline: scene(1, 7.2, () => {
    const a = cast({ x: -.6, z: -6.2, yaw: 0, look: LOOKS(0, 0, 0, 3, 0, 1) }); a.face = .05; a.tilt = .12;
    camera(path([0, 2.4, 7.6, -6.2, -10, 14.5, -60, 46], [7.2, .6, 1.75, -2.9, -6, 9, -60, 40]));
  }),
  walk: scene(0, 2.4, () => {
    at(-1.4, () => wreck('board', -6, -21.4)); const a = cast({ x: -10, z: -21.6, yaw: -1.57, look: LOOKS(0, 4, 0, 3, 0, 1) }); a.to = [30, -21.6]; a.keys = 128; // walks with the weapon up
    camera(t => [a.s.x - 2.6 - t * .3, .75, -22.3, a.s.x + 4, 1.6, -21.3, 44]);
  }),
  droid: scene(0, 2.4, () => {
    const a = cast({ x: 12, z: -22, yaw: 2.6, look: LOOKS(1, 0, 1, 1, 0, 0) }); a.face = 2.6; a.turn = 3.5; a.act = t => { if (t > .8) a.at = [9, 1.62, -22.2]; };
    camera(path([0, 10.5, 1.56, -22.6, 12.1, 1.66, -21.9, 36], [2.4, 10.75, 1.58, -22.4, 12, 1.68, -21.95, 31]));
  }),
  run: scene(0, 2.4, () => {
    const a = cast({ x: 5.6, z: -21.25, w: 0, look: LOOKS(0, 2, 1, 2, 0, 0) }), b = cast({ x: 6.8, z: -21.95, w: 1, look: LOOKS(1, 3, 0, 1, 0, 2) }); a.to = [-34, -21.25]; b.to = [-34, -22]; at(-1.4, () => wreck('board', -6, -21.4));
    camera(t => [a.s.x - 3.1 + t * .3, .8, -22.4, a.s.x + 2, 1.15, -21.2, 50]);
  }),
  // ---- through your eyes
  rifle: scene(0, 4.8, () => {
    at(-1.4, () => wreck('board', -6, -21.4)); const m = me({ x: -9.6, z: -21.6, yaw: -1.5, w: 0 }), a = cast({ x: 3, z: -20.4, hp: 60, yaw: 1.57, look: LOOKS(1, 0, 0, 1, 0, 0) }), b = cast({ x: 6, z: -19, hp: 40, yaw: 1.57, look: LOOKS(1, 3, 1, 0, 0, 2) });
    a.to = t => t < .4 ? [3, -21.6] : [1.4, -21.4]; b.to = t => t < 1.4 ? [6, -19] : [1.6, -21.6]; a.at = b.at = m; a.act = t => { a.fire = t > -.2 && t % .5 < .3; }; b.act = t => { b.fire = t > 1.9 && t % .5 < .3; };
    m.to = t => t < 1.6 ? [-6.4, -22] : [-7, -21]; m.at = a; m.high = 1.2; m.act = t => { m.at = a.alive || t < 1.7 ? a : b; m.fire = t > .5 && a.alive || t > 2 && b.alive; m.zoom = t > .3 && t < 1.9; if (!b.alive) { m.fire = false; m.keys = 256; } };
  }),
  shotgun: scene(0, 2.4, () => {
    const m = me({ x: -14.2, z: 5.5, yaw: -1.57, w: 1 }), a = cast({ x: -8.7, z: 5.2, hp: 30, w: 1, yaw: 1.57, look: LOOKS(1, 2, 0, 2, 0, 0) }); a.at = m;
    m.to = t => t > .8 ? [-11.6, 5.4] : [-13, 5.5]; m.at = [-10, 1.3, 5.3]; for (const z of [4.4, 5.3, 6.2]) at(.4, () => wreck('wall', -10, z)); m.act = t => { m.fire = t > .3 && t < .5 || t > 1.3 && a.alive; if (t > .8) m.at = a; };
  }),
  rail: scene(0, 2.4, () => {
    const m = me({ x: 24, z: -22.4, yaw: 1.57, w: 2 }), a = cast({ x: -3, z: -25.5, hp: 60, w: 0, look: LOOKS(0, 0, 0, 2, 0, 1) }); at(-1.4, () => wreck('board', -6, -21.4)); a.to = t => t > -.3 ? [-.4, -21.6] : [-3, -25.4]; a.act = t => { if (t > .8) a.at = m; }; m.at = a; m.turn = 9; m.to = [21, -22.2]; m.act = t => { m.zoom = t > .3 && t < 1.7; m.fire = t > 1.2 && a.alive; };
  }),
  plasma: scene(0, 2.4, () => {
    at(-1.4, () => wreck('board', -6, -21.4)); const m = me({ x: -12, z: -22, yaw: -1.4, w: 3 }), a = cast({ x: -1, z: -21.7, hp: 100, yaw: 1.5, look: LOOKS(0, 5, 1, 2, 0, 0) }), b = cast({ x: .6, z: -20.8, yaw: 1.5, look: LOOKS(1, 1, 0, 0, 0, 0) }); a.at = b.at = m; a.act = () => { a.fire = T() % .5 < .3; };
    m.at = [-2.8, .9, -20.2]; m.to = [-10.6, -21.4]; m.act = t => { m.fire = t > .25 && t < .4 || t > 1.3; }; at(.65, () => wreck('car', -3.2, -19.5));
  }),
  // ---- things break
  drop: scene(0, 2.4, () => {
    const a = cast({ x: 5.4, z: 8.1, w: 1, look: LOOKS(0, 2, 5, 2, 0, 0) }); a.to = [-14, 8.2]; at(-.25, () => wreck('drop', -1, 8));
    camera(path([0, -9.4, .8, 9.8, -1, 4.2, 8, 54], [2.4, -10, .9, 10, -1.6, 1.5, 8, 50]));
  }),
  strike: scene(0, 4.8, () => {
    at(-1.4, () => wreck('board', -6, -21.4)); const L = [[1, -21.6, 0], [3.4, -20, 1], [-.6, -22.6, 0]].map(([x, z, d], i) => cast({ x, z, yaw: 1.57, look: LOOKS(d, i, i, 1, 0, 0) })); L.forEach((a, i) => { a.to = t => t > .4 ? [a.x + 6, a.z] : [a.x, a.z]; a.act = t => { if (t < .4) a.at = [-20, 1.4, -21]; else a.at = null; a.fire = t < .3; }; });
    at(.2, () => ROOM.aim({ x: 2, y: 0, z: -21.4, by: GAME.s.me })); camera(path([0, -12.4, 1.1, -23, 2, 3.4, -21, 50], [4.8, -13, 1.2, -23, 2, 4.6, -21, 52]));
  }),
  // ---- the spider tank
  sneak: scene(1, 2.4, () => {
    tank({ st: 1, t: 60, x: 0, z: -4, a: 3.14, tgt: 0, steer: (t, b) => { b.x = -1.4 + Math.max(-1, t) * .5; b.z = -4; b.a = b.ta = 3.14; } }); const a = cast({ x: 2.6, z: 3.4, yaw: .3, look: LOOKS(0, 0, 0, 3, 0, 1) }); a.at = [-1, 2, -4];
    camera(path([0, 2.9, 1.2, 6.1, -.5, 2.4, -6, 50], [2.4, 2.7, 1.25, 5.7, -.5, 2.4, -6, 47]));
  }, BOSS),
  reveal: scene(1, 4.8, () => {
    tank({ st: 1, t: 2.6, x: 0, z: -5, a: 3.14, tgt: 0, steer: (t, b) => { b.x = 0; b.z = -5 + Math.max(0, t) * .35; b.a = b.ta = 3.14; } });
    camera(path([0, 1.9, .9, .9, -.4, 2.5, -7, 56], [4.8, 1.5, .7, 2.2, -.5, 2.7, -7, 50]));
  }, BOSS),
  guns: scene(1, 2.4, () => {
    tank({ st: 2, x: -.5, z: -3, a: 3.14, steer: (t, b) => { b.x = -.5; b.z = -3; b.a = b.ta = 3.14; if (t > .1 && t < 2.2) { b.act = 2; b.at = 1; } else b.act = 0; } });
    [[-1.8, 2.6, -1], [2.8, 2.6, .8], [1.9, 4.2, 1.2]].forEach(([x, z, d], i) => { const a = cast({ x, z, yaw: 0, w: i === 1 ? 3 : 0, hp: i === 0 ? 40 : 100, look: LOOKS(i & 1, i + 1, i, 2, 0, 0) }); a.at = [-.5, 2.2, -4.5]; a.act = t => { a.fire = t > -.4; a.to = t > 0 ? [x + d, z + .4] : [x, z]; }; });
    camera(path([0, .3, .8, 6.6, -.3, 2.2, -4, 56], [2.4, .9, .75, 6.9, -.3, 2.2, -4, 56]));
  }, BOSS),
  leap: scene(0, 2.4, () => {
    at(-1.4, () => wreck('board', -6, -21.4)); const m = me({ x: -9, z: -21.6, yaw: -1.57, w: 0 }); m.at = [4, 2.3, -21.6]; m.to = t => t > .6 ? [-14.5, -21.8] : [-9, -21.6]; m.act = t => { m.fire = t < 1.9; const b = ROOM.boss; if (b) m.at = [b.x, b.y + 2.1, b.z]; };
    tank({ st: 2, x: 6, z: -21.6, a: 1.57, steer: (t, b) => { if (t < -.1) { b.x = 6; b.z = -21.6; b.act = 0; b.at = 0; b.a = b.ta = 1.57; b.cool = 9; } else if (!b.sent) { b.sent = 1; b.act = 5; b.at = .7; b.high = 2.2; b.to = { x: -8, y: 0, z: -21.7, c: 0 }; b.fly = .95; } } });
  }, BOSS),
  volley: scene(1, 2.4, () => {
    tank({ st: 2, x: 0, z: -3, a: 3.0, steer: (t, b) => { b.x = 0; b.z = -3; if (t < -.4) { b.act = 0; b.cool = 9; } else if (!b.sent) { b.sent = 1; b.act = 3; b.at = .4; } } }); const a = cast({ x: 0, z: 4.6, yaw: 0, look: LOOKS(0, 1, 5, 2, 0, 0) }); a.at = [0, 2, -3]; a.act = () => { a.fire = true; }; a.to = [-3, 5];
    camera(path([0, 2.6, .8, 6.6, -.8, 3.6, -4, 56], [2.4, 2.9, .9, 7.2, -.6, 4.6, -4, 58]));
  }, BOSS),
  hit: scene(1, 2.4, () => {
    const m = me({ x: 3.4, z: 5.6, yaw: 0, w: 3 }); m.at = [0, 2.9, -2.6]; m.to = [1, 5.4]; m.act = t => { m.fire = t > .2; };
    tank({ st: 2, x: 0, z: -3, a: 0, hp: 4000, steer: (t, b) => { b.x = 0; b.z = -3; b.a = .2; b.ta = .2; b.act = 4; b.at = 3; b.vent = 1; } });
  }, BOSS),
  down: scene(1, 4.8, () => {
    tank({ st: 2, x: 0, z: -3.6, a: 2.8, steer: (t, b) => { if (t < .1) { b.x = 0; b.z = -3.6; b.act = 0; b.cool = 9; b.a = b.ta = 2.8; } else if (!b.sent) { b.sent = 1; b.hp = 1; BOSS.hurt(ROOM, ROOM.pl.get(GAME.s.me), 99, 1, b.x, b.z); } } }); me({ x: 0, z: 14, w: 0 });
    camera(path([0, 1.5, .8, 3, -.5, 2.1, -5, 54], [4.8, 1.9, 1.1, 5, -.7, 2.4, -6, 54]));
  }, BOSS),
};
