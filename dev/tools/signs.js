// Draws the lettering of all signs, one cell each, as a black and white sheet. Second step: signs.py turns it into distances.
// node dev/tools/signs.js <folder with unpacked @fontsource packages> <out.png>. Fonts (all SIL Open Font License): Noto Serif TC, Noto Sans TC, LXGW WenKai TC, WDXL Lubrifont TC, Dela Gothic One
const { chromium } = require('playwright'), path = require('path'), fs = require('fs'), [, , fonts, out] = process.argv;
const css = [['noto-serif-tc', 900], ['noto-sans-tc', 900], ['lxgw-wenkai-tc', 700], ['wdxl-lubrifont-tc', 400], ['dela-gothic-one', 400]].map(([n, w]) => `<link rel="stylesheet" href="file://${path.resolve(fonts, n, 'package', w + '.css')}">`).join('');
const SERIF = '900 1px "Noto Serif TC"', SANS = '900 1px "Noto Sans TC"', KAI = '700 1px "LXGW WenKai TC"', LUB = '400 1px "WDXL Lubrifont TC"', DELA = '400 1px "Dela Gothic One"';
// text, font, width by height of the sign it is made for, upright
const CELLS = [['牛肉麵 雲吞麵', KAI, 6], ['雨傘專門', KAI, .27, 1], ['遊戲中心', LUB, 5], ['停車場 P', SANS, 5], ['KRONOS 重工', DELA, 4], ['機械修理', LUB, .25, 1], ['24小時', SANS, 3], 'bowl', 'eye', ['冷氣工程', SERIF, .27, 1], 'chevrons', ['茶餐廳', KAI, 3.4], ['電器行', LUB, 3.1], 'lines', ['海景旅館', SERIF, .27, 1], ['涼茶冰室', KAI, 4.25],
  ['大押', SERIF, .5, 1], ['藥材參茸', SERIF, .25, 1], ['夜總會', KAI, .33, 1], ['針灸跌打', SERIF, .25, 1], ['鐘錶維修', SANS, .25, 1], ['義肢工場', LUB, .25, 1], ['神經接駁', LUB, .25, 1], ['雀館', KAI, .5, 1], ['海鮮酒家', SERIF, 4], ['機械人維修', LUB, 5], ['雨衣大王', SERIF, 4], ['出租', SANS, 2], ['雨', SERIF, 1], ['茶', KAI, 1], ['麵', KAI, 1], 'umbrella'];
(async () => {
  const b = await chromium.launch(), p = await b.newPage(), tmp = path.resolve(out) + '.html'; fs.writeFileSync(tmp, `<!DOCTYPE html><meta charset="utf-8">${css}<canvas></canvas>`); await p.goto('file://' + tmp);
  const url = await p.evaluate(async CELLS => {
    const S = 640, c = document.querySelector('canvas'); c.width = S * 8; c.height = S * 4; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round';
    for (const q of CELLS) if (Array.isArray(q)) await document.fonts.load(q[1].replace('1px', '40px'), q[0]);
    const miss = []; const line = (w, f) => { g.lineWidth = w; g.beginPath(); f(); g.stroke(); }, A = S / 2, k = S / 384;
    const ICON = {
      bowl: () => { line(13 * k, () => { g.arc(A, A + 14 * k, 118 * k, 0, Math.PI); g.closePath(); }); for (const x of [-60, 0, 60]) line(11 * k, () => { g.moveTo(A + x * k, A - 18 * k); g.bezierCurveTo(A + (x - 34) * k, A - 58 * k, A + (x + 34) * k, A - 78 * k, A + x * k, A - 120 * k); }); line(9 * k, () => { g.moveTo(A + 40 * k, A + 10 * k); g.lineTo(A + 160 * k, A - 116 * k); g.moveTo(A + 70 * k, A + 10 * k); g.lineTo(A + 178 * k, A - 92 * k); }); },
      eye: () => { line(12 * k, () => { g.moveTo(A - 160 * k, A); g.quadraticCurveTo(A, A - 150 * k, A + 160 * k, A); g.quadraticCurveTo(A, A + 150 * k, A - 160 * k, A); }); line(12 * k, () => g.arc(A, A, 54 * k, 0, 7)); line(16 * k, () => g.arc(A, A, 16 * k, 0, 7)); },
      chevrons: () => { for (let i = 0; i < 4; i++) { const x = (50 + i * 78) * k; line(24 * k, () => { g.moveTo(x, 60 * k); g.lineTo(x + 60 * k, A); g.lineTo(x, S - 60 * k); }); } },
      lines: () => { for (let i = 0; i < 9; i++) g.fillRect(24 * k, (24 + i * 38) * k, (150 + (i * 97 % 7) * 28) * k, 18 * k); },
      umbrella: () => { line(13 * k, () => { g.arc(A, A + 6 * k, 140 * k, Math.PI, 0); for (let i = 0; i < 4; i++) { const x = A + (140 - i * 70) * k; g.quadraticCurveTo(x - 35 * k, A - 34 * k, x - 70 * k, A + 6 * k); } }); line(12 * k, () => { g.moveTo(A, A - 160 * k); g.lineTo(A, A + 120 * k); g.arc(A - 26 * k, A + 120 * k, 26 * k, 0, Math.PI); }); } };
    CELLS.forEach((q, n) => { const X = ((n & 3) + (n >> 4) * 4) * S, Y = (n >> 2 & 3) * S; g.save(); g.translate(X, Y); g.beginPath(); g.rect(0, 0, S, S); g.clip(); if (!Array.isArray(q)) ICON[q](); else {
      const [t, f, a, up] = q, L = [...t]; g.font = f.replace('1px', '300px'); g.textBaseline = 'alphabetic'; g.textAlign = 'left';
      // real extent of every letter, so that each one fills its place
      const m = L.map(ch => { const e = g.measureText(ch); return ch === ' ' ? { w: 60, h: 0, l: 0, u: 0, sp: 1 } : { w: e.actualBoundingBoxRight + e.actualBoundingBoxLeft, h: e.actualBoundingBoxAscent + e.actualBoundingBoxDescent, l: e.actualBoundingBoxLeft, u: e.actualBoundingBoxAscent }; }), H = 300, W = 300;
      if (up) { const n = L.length, h = S * .93 / n; L.forEach((ch, i) => { g.save(); g.translate(A, S * .035 + h * (i + .5)); const sx = S * .74 / 292, sy = h * .90 / 292; g.scale(sx, sy); const e = m[i]; g.fillText(ch, e.l - e.w / 2, e.u - e.h / 2); g.restore(); }); }
      else { const w = L.map((ch, i) => m[i].sp ? 90 : /[\x00-\x7f]/.test(ch) ? m[i].w + 26 : 304), T = w.reduce((p, v) => p + v, 0), sx = S * .93 / T; let x = S * .035; L.forEach((ch, i) => { const e = m[i], cw = w[i] * sx; if (!e.sp) { g.save(); g.translate(x + cw / 2, S * .5); g.scale(sx, S * .76 / 292 * (/[\x00-\x7f]/.test(ch) ? 292 / Math.max(e.h, 200) * .92 : 1)); g.fillText(ch, e.l - e.w / 2, e.u - e.h / 2); g.restore(); } x += cw; }); }
      const im = g.getImageData(X, Y, S, S).data; let s = 0; for (let i = 0; i < im.length; i += 4) s += im[i] > 128; if (s < S * S * .05) miss.push(t); }
      g.restore(); });
    return [c.toDataURL('image/png'), miss];
  }, CELLS);
  if (url[1].length) console.log('nearly empty:', url[1].join(' ')); fs.writeFileSync(out, Buffer.from(url[0].split(',')[1], 'base64')); fs.unlinkSync(tmp); fs.writeFileSync(out + '.json', JSON.stringify(CELLS.map(q => Array.isArray(q) ? q[2] : q === 'chevrons' ? 4 : q === 'lines' ? 1.4 : 1))); await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
