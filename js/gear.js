'use strict';
// Things lying about that you can use: repair cases, armour packs, overdrive cells, and the blowers that throw you up to the roofs.
{
const S = GFX.SURF, MK = GFX.MARKS, Forge = GFX.Forge, glow = (c, g = 2.4) => ({ c, g, t: 0 });
const IRON = { c: [.075, .078, .084], m: .75, r: .5 }, RUB = S.rubber, DARK = { c: [.030, .031, .034], m: .2, r: .66 }, CASE = { c: [.42, .40, .35], m: .02, r: .58 }, GREEN = { c: [.05, .24, .10], m: 0, r: .6 }, CLOTH = { c: [.075, .085, .060], m: 0, r: .92 }, PLATE = { c: [.12, .13, .11], m: .1, r: .6 }, YEL = { c: [.52, .33, .035], m: .02, r: .62 }, GRATE = { c: [.16, .165, .17], m: .9, r: .46 };
const LAMP = { health: [.25, 1, .4], shield: [.25, .6, 1], over: [1, .42, .12] };
const make = {
  // hard case with a carrying handle and a painted cross, standing upright so it is seen from afar
  health: f => {
    f.box(0, .235, 0, .62, .40, .20, CASE, .035); f.box(0, .235, 0, .635, .022, .212, DARK, .006); for (const x of [-.19, .19]) { f.box(x, .235, .108, .055, .085, .018, IRON, .005); f.box(x, .235, -.108, .055, .06, .014, IRON, .004); }
    f.mirror(s => { f.box(s * .29, .035, 0, .05, .07, .22, RUB, .012); f.box(s * .292, .425, 0, .056, .05, .21, RUB, .012); }); f.mirror(s => f.box(s * .085, .455, 0, .022, .06, .030, IRON, .005)); f.box(0, .490, 0, .20, .028, .036, RUB, .010);
    for (const z of [.104, -.104]) { f.box(0, .335, z, .034, .11, .007, GREEN, .001); f.box(0, .335, z, .11, .034, .008, GREEN, .001); } f.box(.245, .355, .102, .045, .020, .012, glow(LAMP.health, 3.4), .003); f.box(-.245, .355, -.102, .045, .020, .012, glow(LAMP.health, 3.4), .003);
    f.mark(MK.small, [.18, .115, .1012], [.09, 0, 0], [0, .0225, 0], CASE, -1);
  },
  // two armour plates in a carrier, leaning on each other
  shield: f => {
    f.in([0, .02, .10, -.30, 0, 0], () => { f.side([[0, 0], [.055, .01], [.075, .22], [.060, .44], [.018, .50], [0, .46]], .46, .016, CLOTH); f.box(0, .25, .078, .34, .30, .035, PLATE, .014, { tx: .82 }); for (const y of [.10, .43]) f.box(0, y, .068, .47, .035, .020, RUB, .004); f.mirror(s => f.box(s * .15, .50, .03, .06, .10, .03, RUB, .008)); f.box(0, .34, .099, .11, .020, .010, glow(LAMP.shield, 3.4), .003); f.mark(MK.num2, [0, .22, .0965], [.045, 0, 0], [0, .045, 0], PLATE); });
    f.in([.03, .02, -.10, .26, Math.PI + .12, 0], () => { f.side([[0, 0], [.050, .01], [.065, .22], [.050, .42], [.015, .47], [0, .44]], .42, .015, CLOTH); f.box(0, .23, .068, .31, .28, .032, PLATE, .013, { tx: .82 }); f.box(0, .33, .087, .11, .020, .010, glow(LAMP.shield, 3.4), .003); });
    f.box(.02, .03, 0, .5, .06, .34, DARK, .012);
  },
  // power cell in a carrying cage
  over: f => {
    f.box(0, .04, 0, .44, .08, .44, IRON, .02); f.in([0, 0, 0, -Math.PI / 2, 0, 0], () => { f.turn(0, 0, [[.08, .15], [.10, .17], [.17, .17], [.19, .14]], YEL, 24); f.turn(0, 0, [[.19, .115], [.56, .115]], { c: [.02, .02, .022], m: .3, r: .25 }, 24); for (let i = 0; i < 5; i++) f.turn(0, 0, [[.225 + i * .075, .117], [.230 + i * .075, .124], [.250 + i * .075, .124], [.255 + i * .075, .117]], glow(LAMP.over, 1.7), 24, 0); f.turn(0, 0, [[.56, .14], [.58, .17], [.65, .17], [.67, .13]], YEL, 24); });
    for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) f.bar([x * .175, .08, z * .175], [x * .175, .70, z * .175], .014, .014, GRATE, 7); for (const y of [.40, .70]) for (const s of [1, -1]) { f.bar([-.175, y, s * .175], [.175, y, s * .175], .011, .011, GRATE, 6); f.bar([s * .175, y, -.175], [s * .175, y, .175], .011, .011, GRATE, 6); } f.bar([-.175, .74, 0], [.175, .74, 0], .018, .018, RUB, 8);
    f.mark(MK.warn, [0, .042, .2215], [.15, 0, 0], [0, .030, 0], IRON);
  },
  // blower: a grate over a turning fan, with a warning ring
  pad: f => {
    f.in([0, 0, 0, -Math.PI / 2, 0, 0], () => { f.turn(0, 0, [[0, 1.02], [.07, .99], [.095, .95], [.095, .74], [.02, .72]], IRON, 40, 0); f.turn(0, 0, [[.012, .73], [.012, .01]], { c: [.006, .006, .007], m: 0, r: 1 }, 24, 0); });
    for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832; f.in([Math.cos(a) * .845, .0965, Math.sin(a) * .845, 0, -a, 0], () => f.box(0, 0, 0, .17, .006, .13, i % 2 ? YEL : DARK, .001)); }
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.2832 + .785; f.in([Math.cos(a) * .93, .10, Math.sin(a) * .93, 0, -a, 0], () => { f.box(0, 0, 0, .09, .035, .10, IRON, .008); f.box(.0, .021, 0, .05, .012, .06, glow([1, .5, .12], 3), .004); }); }
    for (let i = -7; i <= 7; i++) { const x = i * .093, w = Math.sqrt(Math.max(0, .725 ** 2 - x * x)) * 2; f.box(x, .078, 0, .016, .038, w, GRATE, .003); } for (const z of [-.36, 0, .36]) f.box(0, .066, z, Math.sqrt(.725 ** 2 - z * z) * 2, .020, .022, GRATE, .003);
    f.part = 1; f.in([0, .036, 0, -Math.PI / 2, 0, 0], () => f.turn(0, 0, [[-.012, .12], [.016, .13], [.024, .08]], GRATE, 14)); for (let i = 0; i < 7; i++) f.in([0, .034, 0, 0, i / 7 * 6.2832, 0], () => f.in([.38, 0, 0, .10, 0, 0], () => f.box(0, 0, 0, .52, .006, .19, { c: [.10, .102, .106], m: .7, r: .5 }, .002))); f.part = 0;
  }
};
const geo = {}, get = k => geo[k] ||= (() => { const f = new Forge(); make[k](f); return f.geo({ occ: k === 'pad' ? .03 : .018, reach: 7 }); })();
let group = null, picks = [], pads = [], id = -1;
const put = (k, x, y, z, a, s) => { const m = new THREE.Mesh(get(k), GFX.robotMat()); m.position.set(x, y, z); m.rotation.y = a; m.scale.setScalar(s); m.frustumCulled = false; m.material.uniforms.uRim.value = k === 'pad' ? .02 : .25; GFX.probe(x, y + .4, z, m.material.uniforms.uA.value); group.add(m); return m; };
GFX.gear = {
  LAMP,
  // builds what the current map needs
  set() { if (id === MAP.id) return; id = MAP.id; if (group) { GFX.world.remove(group); group.traverse(m => m.material?.dispose()); } group = new THREE.Group(); GFX.world.add(group); picks = MAP.pickups.map((p, i) => put(p.t, p.x, p.y, p.z, Math.atan2(-p.x, -p.z) + Math.sin(i * 2.4) * .5, 1.15)); pads = MAP.pads.map(p => put('pad', p.x, p.y || 0, p.z, 0, 1)); },
  // bits: which pickups are there right now
  frame(t, bits, playing) { if (!group) return; const c = GFX.cam.position; picks.forEach((m, i) => { m.visible = !playing || !!(bits >> i & 1); }); for (const m of pads) { m.visible = (m.position.x - c.x) ** 2 + (m.position.z - c.z) ** 2 < 3600; m.material.uniforms.uP.value[1].makeRotationY(t * 9 % 6.2832); } }
};
}
