'use strict';
// Turns the map into visible rectangles and gives each one a place in the light map.
// The light baker (tools/) and the renderer both use this, so their layouts always match.
(root => {
const { MAP, SIM } = root;
const make = () => {
const faces = [];
const inside = (x, y, z) => { if (x < -46 || x > 46 || z < -38 || z > 38) return false; for (const b of MAP.solid) if (!b.dyn && x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1 && z > b.z0 && z < b.z1) return true; const r = SIM.onRamp(x, z); return !!(r && y > r.y0 && y < SIM.rampH(r, x, z)); };
// o origin, u and v edge vectors, n normal
const add = (o, u, v, n, b, far) => {
  const U = Math.hypot(...u), V = Math.hypot(...v); if (U < .02 || V < .02) return;
  if (!far) { let open = 0; const nu = Math.min(24, Math.max(3, Math.ceil(U / .7))), nv = Math.min(24, Math.max(3, Math.ceil(V / .7))); for (let i = 0; i < nu && !open; i++) for (let j = 0; j < nv && !open; j++) { const s = (i + .5) / nu, t = (j + .5) / nv, p = [0, 1, 2].map(k => o[k] + u[k] * s + v[k] * t + n[k] * .03); if (!inside(...p) && Math.abs(p[0]) < 45.9 && Math.abs(p[2]) < 37.9) open = 1; } if (!open) return; }
  const top = Math.max(o[1], o[1] + u[1], o[1] + v[1]), den = far ? 0 : b.den || (top > 9 ? 2.5 : b.mat === 4 ? 8 : 9);
  faces.push({ o, u, v, n, U, V, mat: b.mat, tint: b.tint, far: far ? 1 : 0, w: far ? 1 : Math.max(2, Math.min(800, Math.ceil(U * den) + 1)), h: far ? 1 : Math.max(2, Math.min(800, Math.ceil(V * den) + 1)), car: b.car ? 1 : 0, low: top < .01 && n[1] < .5 || top < -.01 ? 1 : 0 }); // low: below street level, so never seen in the wet road
};
for (const b of MAP.boxes) {
  const { x0, y0, z0, x1, y1, z1 } = b, X = x1 - x0, Y = y1 - y0, Z = z1 - z0; if (b.car) continue; // cars get their own model
  add([x0, y0, z1], [X, 0, 0], [0, Y, 0], [0, 0, 1], b, b.far); add([x1, y0, z0], [-X, 0, 0], [0, Y, 0], [0, 0, -1], b, b.far);
  add([x1, y0, z1], [0, 0, -Z], [0, Y, 0], [1, 0, 0], b, b.far); add([x0, y0, z0], [0, 0, Z], [0, Y, 0], [-1, 0, 0], b, b.far);
  if (y1 < 12) add([x0, y1, z1], [X, 0, 0], [0, 0, -Z], [0, 1, 0], b, b.far); if ((y0 > .3 || MAP.pit && y0 > MAP.pit) && !b.far) add([x0, y0, z0], [X, 0, 0], [0, 0, Z], [0, -1, 0], b);
}
for (const r of MAP.ramps) {
  const b = { mat: 8, tint: r.tint }, H = r.y1 - r.y0, X = r.x1 - r.x0, Z = r.z1 - r.z0, up = r.dir[1] === '+';
  const L = Math.hypot(r.dir[0] === 'x' ? X : Z, H);
  if (r.dir[0] === 'x') { const a = up ? r.y0 : r.y1, c = up ? r.y1 : r.y0; add([r.x0, a, r.z1], [X, c - a, 0], [0, 0, -Z], [-(c - a) / L, X / L, 0], b);
    for (const s of [1, -1]) faces.push({ tri: 1, o: [r.x0, r.y0, s > 0 ? r.z1 : r.z0], u: [X, 0, 0], v: [0, H, 0], n: [0, 0, s], U: X, V: H, mat: 0, tint: r.tint, up, w: Math.ceil(X * 6), h: Math.ceil(H * 6), far: 0 });
    const x = up ? r.x1 : r.x0; add([x, r.y0, up ? r.z1 : r.z0], [0, 0, up ? -Z : Z], [0, H, 0], [up ? 1 : -1, 0, 0], { mat: 0, tint: r.tint });
  } else { const a = up ? r.y1 : r.y0, c = up ? r.y0 : r.y1; add([r.x0, a, r.z1], [X, 0, 0], [0, c - a, -Z], [0, Z / L, (c - a) / L], b);
    for (const s of [1, -1]) faces.push({ tri: 1, o: [s > 0 ? r.x1 : r.x0, r.y0, r.z0], u: [0, 0, Z], v: [0, H, 0], n: [s, 0, 0], U: Z, V: H, mat: 0, tint: r.tint, up, w: Math.ceil(Z * 6), h: Math.ceil(H * 6), far: 0 });
    const z = up ? r.z1 : r.z0; add([up ? r.x0 : r.x1, r.y0, z], [up ? X : -X, 0, 0], [0, H, 0], [0, 0, up ? 1 : -1], { mat: 0, tint: r.tint }); }
}
// shelf packing, tallest first
const AW = 2048, order = faces.map((f, i) => i).sort((a, b) => faces[b].h - faces[a].h || faces[b].w - faces[a].w || a - b); let sx = 1, sy = 1, sh = 0;
for (const i of order) { const f = faces[i]; if (sx + f.w + 1 > AW) { sx = 1; sy += sh + 1; sh = 0; } f.ax = sx; f.ay = sy; sx += f.w + 1; sh = Math.max(sh, f.h); }
const AH = Math.ceil((sy + sh + 1) / 4) * 4;
return { faces, AW, AH };
};
root.FACES = { make, ...make() };
})(typeof globalThis !== 'undefined' ? globalThis : self);
