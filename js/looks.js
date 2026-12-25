'use strict';
// The figure on the street behind the start menu, and the page "Your figure": choose a body and gear, shown on a figure that stands on the street of the map behind the menu.
// js/figures.js says what there is: GFX.LOOKS = [fighter, droid], each five lists of names in the order of KINDS. Without it the page stays away.
{
const $ = id => document.getElementById(id), OPT = GAME.OPT, KINDS = ['Outfit', 'Head', 'Armour', 'Arms', 'Back'], BODIES = [['Fighter', 'Human body, cloth and gear'], ['Droid', 'Machine body, hard shells']];
if (!LOOK.ok(OPT.look)) { OPT.look = Math.random() * 65536 | 0; GAME.saveOpt(); }
let fig = null, on = false, t = 0, turn = 0, spin = 0, drag = null; const names = () => GFX.LOOKS[OPT.look & 1];
const drop = () => { fig?.dispose(); fig = null; GAME.looks.at = null; };
const pick = v => { OPT.look = v; GAME.saveOpt(); SND.play('ui'); drop(); draw(); };
const draw = () => {
  const b = $('body'), g = $('gear'); b.textContent = g.textContent = '';
  BODIES.forEach(([n, s], i) => { const e = document.createElement('button'), q = document.createElement('small'); e.type = 'button'; e.setAttribute('role', 'radio'); e.setAttribute('aria-checked', (OPT.look & 1) === i); e.textContent = n; q.textContent = s; e.append(q); e.onclick = () => pick(LOOK.set(OPT.look, 0, i)); b.append(e); });
  KINDS.forEach((k, i) => { const L = names()[i] || []; if (L.length < 2) return; const at = LOOK.get(OPT.look, i + 1) % L.length, row = document.createElement('div'), n = document.createElement('span'), v = document.createElement('b'), go = (d, sign, word) => { const e = document.createElement('button'); e.type = 'button'; e.textContent = sign; e.setAttribute('aria-label', word + ' ' + k.toLowerCase()); e.onclick = () => { pick(LOOK.set(OPT.look, i + 1, (at + d + L.length) % L.length)); $('gear').querySelector(`[aria-label="${word} ${k.toLowerCase()}"]`)?.focus({ preventScroll: true }); }; return e; }; n.textContent = k; v.textContent = L[at]; row.append(n, go(-1, '‹', 'Previous'), v, go(1, '›', 'Next')); g.append(row); });
};
$('mix').onclick = () => pick(Math.random() * 65536 | 0);
// drag beside the choices to turn the figure
const M = $('menu'); M.addEventListener('pointerdown', e => { if (on && !e.target.closest('button')) drag = e.clientX; }); addEventListener('pointermove', e => { if (drag === null) return; spin = (e.clientX - drag) * .9; turn += (e.clientX - drag) * .011; drag = e.clientX; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { drag = null; });
GAME.looks = {
  can: () => !!GFX.LOOKS, get on() { return on; }, at: null, // at: where the figure stands, for its shadow
  // a match starts or the map changes: the figure leaves the street
  leave() { if (!fig) return; drop(); GFX.shade.begin(); GFX.shade.end(); },
  open() { on = true; turn = -.5; t = 0; draw(); },
  close() { on = false; },
  frame(dt) {
    const s = GAME.cine.stage(), C = GFX.cam, tall = C.aspect < 1, r = Math.min(s.free - .3, tall ? 4.1 : 3.3), a = s.a + Math.sin(t * .22) * .10; t += dt; if (drag === null) { spin *= Math.exp(-dt * 3); turn += (.16 + spin * .4) * dt; }
    // the figure stands right of the choices, on an upright phone above them
    const pose = d => fig.pose(s.x, s.y, s.z, s.a + Math.PI + turn, -.06, 0, 0, 1, 0, d, 0); if (!fig) { fig = new GFX.Robot(GFX.world, 0, OPT.look); for (let i = 0; i < 45; i++) pose(1 / 30); } /* until it stands on its feet */ this.at = s; C.position.set(s.x + Math.sin(a) * r, s.y + 1.34, s.z + Math.cos(a) * r); C.up.set(0, 1, 0); C.fov = tall ? 52 : 44; const side = tall ? 0 : Math.tan(C.fov * Math.PI / 360) * C.aspect * r * .42, down = tall ? .62 : .0;
    C.lookAt(s.x - Math.cos(a) * side, s.y + 1.02 - down, s.z + Math.sin(a) * side); C.updateProjectionMatrix(); C.updateMatrixWorld();
    fig.g.visible = true; pose(dt); fig.edge(null);
    GFX.lightsBegin(); GFX.sp.begin(); for (const l of MAP.lamps) if (l.post && GFX.lit(l) > .5) GFX.sp.add(l.x, l.y - .1, l.z, 1.7, l.col, .3, 0, 0, 0, .8); GFX.life(GFX.U.uTime.value); const x = Math.sin(a), z = Math.cos(a);
    GFX.light(s.x + x * 2.0 + z * 1.6, s.y + 2.9, s.z + z * 2.0 - x * 1.6, 8, [1, .93, .84], 3.6); GFX.light(s.x - x * 1.7 - z * 1.3, s.y + 2.3, s.z - z * 1.7 + x * 1.3, 6, [.45, .75, 1], 4.2); // a soft lamp in front, a cool one behind
    GFX.sp.end(); GFX.shade.begin(); GFX.shade.still(); GFX.shade.add(s.x, s.y, s.z, .62, .62, .75); GFX.shade.end();
  }
};
}
