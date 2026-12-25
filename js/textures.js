'use strict';
// Surface detail put together at load time from photos and painted parts: two texture arrays (colour + window mask, normal + roughness), signs and road paint.
const TEX = {};
{
const N = 512, L = 11; TEX.scale = [4, 3, 12, 12, 4, 2.5, 3, 2, 3, 2, 12];
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
let seed = 7; const R = (a = 1, b) => { seed = Math.imul(seed ^ seed >>> 15, 0x2c1b3c6d) + 0x6D2B79F5 | 0; const v = ((seed ^ seed >>> 13) >>> 0) / 4294967296; return b === undefined ? v * a : a + v * (b - a); };
const noiseTile = (g, n, a, s0, s1) => { for (let i = 0; i < n; i++) { const x = R(N), y = R(N), s = R(s0, s1), v = R() < .5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${R(a)})`; for (const dx of [0, -N, N]) for (const dy of [0, -N, N]) if (x + dx > -s && x + dx < N + s && y + dy > -s && y + dy < N + s) { g.beginPath(); g.arc(x + dx, y + dy, s, 0, 7); g.fill(); } } };
const fill = (g, v) => { g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, N, N); }, rect = (g, v, x, y, w, h, a = 1) => { g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(x, y, w, h); };
// photographed surfaces (Poly Haven, CC0, see assets/tex/SOURCES.md): large ones for computers, small ones for phones
const PHOTO = ['concrete', 'panel', 'plaster', 'stain', 'asphalt', 'container', 'trim', 'tile', 'tread', 'wood', 'brick', 'rust'], REPS = [1, 1, 2, 2, 1, 1, 1, 1, 2, 1, 4], FLAT = [1, 1, .8, .8, .9, 1.3, 1, 1, .8, 1, .9];
let photos = null, big = false;
TEX.load = async () => {
  big = !matchMedia('(pointer: coarse)').matches; const V = typeof window.V === 'undefined' ? '' : '?v=' + window.V, one = src => new Promise(done => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = 'assets/tex/' + (big ? 'l-' : 's-') + src + '.webp' + V; });
  photos = await Promise.race([Promise.all(PHOTO.map(async n => Promise.all([one(n), n === 'rust' ? null : one(n + '-n')]))), new Promise(q => setTimeout(() => q(null), 20000))]); // a dead connection must not keep anyone from playing
};
// a run of dirt or rust: soft at the sides, fading downwards, a little crooked
const runs = {}, streaks = (c, n, x0, x1, y, len, col = '14,14,16', a = .34) => { const S = runs[col] ||= (() => { const q = cv(32, 128), g = q.getContext('2d'), d = g.createImageData(32, 128), k = col.split(',').map(Number); for (let y = 0; y < 128; y++) for (let x = 0; x < 32; x++) { const i = (y * 32 + x) * 4, u = (x - 15.5 + Math.sin(y * .07) * 2) / 13, w = 1 - y / 128; d.data.set([...k, 255 * Math.max(0, 1 - u * u) ** 2 * w * (.75 + .25 * Math.sin(y * .31 + x))], i); } g.putImageData(d, 0, 0); return q; })(); for (let i = 0; i < n; i++) { const w = R(3, 26), l = R(len * .3, len); c.globalAlpha = R(a * .4, a) * 1.5 > 1 ? 1 : R(a * .5, a * 1.4); c.drawImage(S, R(x0, x1) - w / 2, y, w, l); } c.globalAlpha = 1; };
// a second photo laid over the first as stains
const stain = (c, k, a) => { const i = photos?.[k]?.[0]; if (!i) return; c.globalCompositeOperation = 'overlay'; c.globalAlpha = a; c.drawImage(i, 0, 0, N, N); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; };
// what is built onto each surface, painted over its photo: (colour, height, window mask, roughness). Units are 1/512 of a tile
const paint = [
  (c, h) => { stain(c, 3, .85); streaks(c, 16, 0, N, 4, 330); streaks(c, 12, 0, N, 260, 200); for (const [g, v] of [[c, 26], [h, 70]]) for (let i = 0; i < 2; i++) { rect(g, v, 0, i * 256, N, 3, .85); rect(g, v, i * 256, 0, 3, N, .7); } for (const g of [c]) for (let i = 0; i < 2; i++) { rect(g, 215, 0, i * 256 + 3, N, 1.5, .22); } for (let i = 0; i < 16; i++) { const x = (i % 4) * 128 + 64, y = (i >> 2) * 128 + 64; for (const [g, v] of [[h, 60], [c, 22]]) { g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.arc(x, y, 3.2, 0, 7); g.fill(); } if (R() < .6) streaks(c, 1, x, x, y, 70, '60,36,20', .5); } },
  (c, h) => { for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) { const X = x * N / 3, Y = y * 256, W = N / 3; rect(c, R() < .5 ? 0 : 255, X, Y, W, 256, R(.10)); for (const g of [c, h]) { rect(g, 14, X, Y, W, 4, .9); rect(g, 14, X, Y, 4, 256, .9); } rect(h, 180, X + 4, Y + 4, W - 4, 3); for (const [a, b] of [[13, 15], [W - 11, 15], [13, 243], [W - 11, 243]]) { rect(h, 215, X + a, Y + b, 5, 5); rect(c, 60, X + a - 1, Y + b + 1, 7, 6, .6); rect(c, 170, X + a, Y + b, 4, 4, .8); } if (R() < .4) for (let i = 0; i < 6; i++) { rect(h, 60, X + 34, Y + 60 + i * 16, W - 68, 8); rect(c, 18, X + 34, Y + 60 + i * 16, W - 68, 7, .85); } streaks(c, 3, X + 6, X + W - 10, Y + 8, 150, '52,30,16', .4); } stain(c, 11, .45); },
  (c, h, m, r) => { for (let y = 0; y < 4; y++) { rect(h, 200, 0, y * 128, N, 10); rect(c, 20, 0, y * 128 + 10, N, 4, .6); for (let x = 0; x < 6; x++) { const X = x * N / 6 + 12, Y = y * 128 + 30, W = N / 6 - 24; rect(c, 150, X - 3, Y - 3, W + 6, 80, .35); rect(h, 175, X - 4, Y - 4, W + 8, 82); rect(h, 40, X, Y, W, 74); rect(c, 18, X, Y, W, 74); rect(m, 255, X + 4, Y + 4, W - 8, 66); rect(m, 0, X + W / 2 - 2, Y, 4, 74); rect(r, 20, X, Y, W, 74); rect(h, 220, X - 5, Y + 74, W + 10, 5); rect(c, 160, X - 5, Y + 74, W + 10, 5, .5); streaks(c, 4, X - 6, X + W, Y + 79, 70); } } },
  (c, h, m, r) => { for (let x = 0; x < 8; x++) { rect(h, 215, x * 64, 0, 12, N); rect(c, 170, x * 64, 0, 12, N, .22); } for (let y = 0; y < 5; y++) { const Y = y * N / 5; rect(h, 235, 0, Y, N, 16); rect(c, 40, 0, Y + 14, N, 4, .6); for (let x = 0; x < 4; x++) { rect(c, 18, x * 128 + 16, Y + 24, 108, 66); rect(h, 50, x * 128 + 16, Y + 24, 108, 66); rect(m, 255, x * 128 + 19, Y + 27, 102, 60); for (let k = 1; k < 4; k++) rect(m, 0, x * 128 + 16 + k * 27, Y + 24, 3, 66); rect(r, 20, x * 128 + 16, Y + 24, 108, 66); } streaks(c, 12, 0, N, Y + 16, 90); } },
  (c, h) => { stain(c, 2, .45); for (let i = 0; i < 5; i++) { let x = R(N), y = R(N), a = R(6.28); for (const g of [c, h]) { g.strokeStyle = 'rgba(16,16,18,.75)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); } for (let k = 0; k < 14; k++) { a += R(-.6, .6); x += Math.cos(a) * 16; y += Math.sin(a) * 16; c.lineTo(x, y); h.lineTo(x, y); } c.stroke(); h.stroke(); } },
  (c, h) => { stain(c, 11, .95); for (const y of [0, N - 24]) { rect(h, 230, 0, y, N, 24); rect(c, 90, 0, y, N, 24, .5); } streaks(c, 34, 0, N, 24, 170, '64,34,16', .6); streaks(c, 26, 0, N, R(150, 330), 150, '58,32,18', .45); for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(${R(50, 90) | 0},${R(28, 44) | 0},18,${R(.3, .75)})`; c.beginPath(); c.ellipse(R(N), R() < .5 ? R(20, 60) : N - R(20, 60), R(1, 9), R(1, 6), 0, 0, 7); c.fill(); } },
  (c, h) => { stain(c, 3, .5); for (const g of [c, h]) rect(g, 24, 0, 0, N, 3, .8); streaks(c, 14, 0, N, 3, 260); },
  c => noiseTile(c, 40, .07, 10, 60),
  c => noiseTile(c, 30, .08, 10, 50),
  () => { },
  (c, h, m, r) => { for (let y = 0; y < 3; y++) { const Y = y * N / 3; rect(h, 220, 0, Y, N, 20); rect(c, 120, 0, Y, N, 20, .75); rect(c, 14, 0, Y + 20, N, 4, .6); for (let x = 0; x < 3; x++) { const X = x * N / 3 + 14, w = N / 3 - 28; rect(c, 130, X - 6, Y + 28, w + 12, 124, .7); rect(h, 170, X - 6, Y + 28, w + 12, 124); rect(c, 20, X, Y + 34, w, 112); rect(h, 40, X, Y + 34, w, 112); rect(m, 255, X + 5, Y + 39, w - 10, 102); for (let k = 0; k < 3; k++) rect(m, 60, X, Y + 58 + k * 26, w, 4); rect(r, 22, X, Y + 34, w, 112); rect(h, 230, X - 8, Y + 146, w + 16, 8); streaks(c, 7, X - 8, X + w, Y + 154, 60); } } }
];
TEX.make = async () => {
  const M = big ? 1024 : 512, K = M / N, A = new Uint8Array(M * M * 4 * L), B = new Uint8Array(M * M * 4 * L), px = [0, 1, 2, 3, 4, 5].map(() => cv(M).getContext('2d', { willReadFrequently: true })), clip = v => v < 0 ? 0 : v > 255 ? 255 : v;
  for (let l = 0; l < L; l++) {
    const [c, h, m, r, nx, ny] = px, [ci, ni] = photos?.[l] || [], q = REPS[l], t = M / q; for (const [g, v] of [[c, 126], [h, 150], [m, 0], [r, 190], [nx, 128], [ny, 128]]) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, 0, M, M); }
    for (let y = 0; y < q; y++) for (let x = 0; x < q; x++) { if (ci) c.drawImage(ci, x * t, y * t, t, t); if (ni) { const w = ni.width; [nx, ny, r].forEach((g, i) => g.drawImage(ni, 0, i * w, w, w, x * t, y * t, t, t)); } }
    for (const g of [c, h, m, r]) g.scale(K, K); paint[l](c, h, m, r); const [C, H, W, Q, X, Y] = px.map(g => g.getImageData(0, 0, M, M).data), o = l * M * M * 4, f = FLAT[l], S = M * 4;
    for (let y = 0; y < M; y++) { const up = ((y + M - 1) % M) * S, dn = ((y + 1) % M) * S, at = y * S, to = o + (M - 1 - y) * S; for (let x = 0; x < S; x += 4) { const i = at + x, p = to + x, le = at + (x ? x - 4 : S - 4), ri = at + (x + 4 < S ? x + 4 : 0), g = W[i] || Q[i] < 24 ? 0 : f; A[p] = C[i]; A[p + 1] = C[i + 1]; A[p + 2] = C[i + 2]; A[p + 3] = W[i]; B[p] = clip(128 + (X[i] - 128) * g + (H[le] - H[ri]) * .7); B[p + 1] = clip(128 + (Y[i] - 128) * g - (H[up + x] - H[dn + x]) * .7); B[p + 2] = Q[i]; B[p + 3] = H[i]; } }
    if (l % 3 === 2) await new Promise(q => setTimeout(q, 0));
  }
  photos = null; return [A, B].map(d => { const t = new THREE.DataArrayTexture(d, M, M, L); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; });
};
// ---- road paint, 92 x 76 m; also a rain shadow map in the alpha of a second texture
TEX.ground = () => {
  const c = cv(1840, 1520), g = c.getContext('2d'), S = 20, X = x => (x + 46) * S, Z = z => (z + 38) * S; g.clearRect(0, 0, c.width, c.height);
  const P = (col, x, z, w, d) => { g.fillStyle = col; g.fillRect(X(x), Z(z), w * S, d * S); }, W = 'rgba(215,220,230,.62)', Y = 'rgba(235,170,50,.62)';
  if (MAP.paint) MAP.paint({ g, P, X, Z, S, W, Y }); else {
  for (let x = -34; x < 34; x += 3) { P(W, x, -24.1, 1.6, .16); P(W, x, 25.4, 1.6, .16); } for (let z = -21; z < 21; z += 3) { P(W, -31.5, z, .16, 1.6); P(W, 30.6, z, .16, 1.6); }
  for (let i = 0; i < 8; i++) { P(W, -11 + i * .9, -21.4, .5, 3.4); P(W, -11.8, -4 + i * .9, 2.2, .5); P(W, 15 + i * .9, 23.4, .5, 3.2); P(W, 24.6, -9 + i * .9, 2.6, .5); }
  g.strokeStyle = Y; g.lineWidth = 3; g.strokeRect(X(-9), Z(-7), 18 * S, 14 * S); g.beginPath(); g.arc(X(0), Z(0), 4.2 * S, 0, 7); g.stroke(); g.beginPath(); g.arc(X(0), Z(0), 4.6 * S, 0, 7); g.stroke();
  for (let i = 0; i < 6; i++) { P(W, 13.4 + i * 2.5, 9.4, .12, 4.6); P(W, 13.4 + i * 2.5, 15.6, .12, 4.6); }
  g.fillStyle = Y; g.font = `800 ${3.2 * S}px "Big Shoulders Display",Impact,sans-serif`; g.textAlign = 'center'; for (const [t, x, z, a] of [['SLOW', -20, -23, 0], ['07', 0, 23.6, 0], ['BUS', 31, -12, 1.57], ['SLOW', -31.4, 14, -1.57]]) { g.save(); g.translate(X(x), Z(z)); g.rotate(a); g.fillText(t, 0, 0); g.restore(); }
  for (const [x, z] of [[-6, -17], [11, 3], [-29, -6], [27, 14], [-8, 21], [24, -23], [2, 9]]) { g.fillStyle = 'rgba(14,15,20,.85)'; g.beginPath(); g.arc(X(x), Z(z), .55 * S, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,125,140,.7)'; g.lineWidth = 2; g.stroke(); }
  }
  for (const d of MAP.pads) if (!d.y) { g.strokeStyle = 'rgba(205,150,40,.85)'; g.lineWidth = 7; g.beginPath(); g.arc(X(d.x), Z(d.z), 1.22 * S, 0, 7); g.stroke(); }
  // worn paint
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(0,0,0,${R(.5)})`; g.beginPath(); g.arc(R(1840), R(1520), R(1, 9), 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.flipY = false; t.premultiplyAlpha = false;
  const w = 184, d = 152, roof = new Uint8Array(w * d * 4); for (let k = 0; k < d; k++) for (let i = 0; i < w; i++) { const x = -46 + (i + .5) * .5, z = -38 + (k + .5) * .5; let h = 0; for (const b of MAP.solid) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) h = Math.max(h, b.y1); const r = SIM.onRamp(x, z); if (r) h = Math.max(h, SIM.rampH(r, x, z)); roof[(k * w + i) * 4] = Math.min(255, h * 8); roof[(k * w + i) * 4 + 3] = 255; }
  const q = new THREE.DataTexture(roof, w, d); q.minFilter = q.magFilter = THREE.LinearFilter; q.needsUpdate = true; return [t, q];
};
// ---- neon signs, 4 x 4 cells
TEX.signs = () => {
  const S = 384, c = cv(S * 4), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, S * 4, S * 4); g.lineJoin = g.lineCap = 'round';
  const tube = (fn, w = 9) => { for (const [lw, a, b] of [[w * 4, .10, 24], [w * 2.2, .25, 10], [w, .95, 0]]) { g.save(); g.strokeStyle = `rgba(255,255,255,${a})`; g.lineWidth = lw; if (b) g.filter = `blur(${b / 2}px)`; fn(); g.restore(); } };
  const F = '"Big Shoulders Display",Impact,sans-serif', word = (t, vert) => { if (vert) { const n = t.length, h = S * .94 / n; g.font = `800 ${h * 1.08}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; [...t].forEach((q, i) => { g.save(); g.translate(S / 2, S * .03 + h * (i + .5)); const m = g.measureText(q).width; g.scale(Math.min(5.2, S * .74 / m), 1); tube(() => g.strokeText(q, 0, 0), 5); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillText(q, 0, 0); g.restore(); }); } else { g.font = `800 200px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const m = g.measureText(t).width; g.save(); g.translate(S / 2, S * .53); g.scale(S * .88 / m, S * .84 / 160); tube(() => g.strokeText(t, 0, 0), 7); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillText(t, 0, 0); g.restore(); } };
  const cells = [() => word('NOODLES'), () => word('ORBIT', 1), () => word('ARCADE'), () => word('PARK'), () => word('KRONOS'), () => word('SYNTH', 1), () => word('24H'),
    () => { const a = S / 2; tube(() => { g.beginPath(); g.arc(a, a + 10, 118, 0, Math.PI); g.closePath(); g.stroke(); }); tube(() => { for (const x of [-60, 0, 60]) { g.beginPath(); g.moveTo(a + x, a - 20); g.bezierCurveTo(a + x - 34, a - 60, a + x + 34, a - 80, a + x, a - 122); g.stroke(); } }, 7); tube(() => { g.beginPath(); g.moveTo(a + 40, a + 6); g.lineTo(a + 160, a - 120); g.moveTo(a + 70, a + 6); g.lineTo(a + 178, a - 96); g.stroke(); }, 6); },
    () => { const a = S / 2; tube(() => { g.beginPath(); g.moveTo(a - 160, a); g.quadraticCurveTo(a, a - 150, a + 160, a); g.quadraticCurveTo(a, a + 150, a - 160, a); g.stroke(); g.beginPath(); g.arc(a, a, 56, 0, 7); g.stroke(); }); tube(() => { g.beginPath(); g.arc(a, a, 18, 0, 7); g.stroke(); }, 14); tube(() => { for (let i = -2; i < 3; i++) { g.beginPath(); g.moveTo(a + i * 52, a - 100 + Math.abs(i) * 16); g.lineTo(a + i * 66, a - 140 + Math.abs(i) * 18); g.stroke(); } }, 6); },
    () => word('ZERO', 1), () => tube(() => { for (let i = 0; i < 4; i++) { const x = 50 + i * 78; g.beginPath(); g.moveTo(x, 60); g.lineTo(x + 60, S / 2); g.lineTo(x, S - 60); g.stroke(); } }, 16), () => word('VOID'), () => word('PIXEL'),
    () => { for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(255,255,255,${.25 + .6 * R()})`; g.fillRect(24, 24 + i * 38, R(120, S - 48), 22); } }, () => word('MOTEL', 1), () => word('DRINK')];
  cells.forEach((f, i) => { g.save(); g.translate((i & 3) * S, (i >> 2) * S); g.beginPath(); g.rect(0, 0, S, S); g.clip(); f(); g.restore(); });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
};
}
