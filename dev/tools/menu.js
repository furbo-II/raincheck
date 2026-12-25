// The pictures behind the start menu while the game loads: node dev/tools/menu.js 0; node dev/tools/menu.js 1. Run both again when the street behind the menu has changed.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), map = +process.argv[2] || 0;
const root = path.join(__dirname, '../..'), T = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); fs.readFile(path.join(root, u === '/' ? 'index.html' : u), (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(u) || '.html'] || 'application/octet-stream' }); r.end(d); }); });
srv.listen(0, async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.on('pageerror', e => console.log(e.stack));
  await p.addInitScript(m => { window.STOP = 1; localStorage.setItem('raincheck', JSON.stringify({ map: m, quality: 'high' })); }, map); await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction('window.READY || window.ERR', null, { timeout: 90000 });
  const s = await p.evaluate(() => {
    for (let i = 0; i < 4; i++) { GAME.looks.frame(i ? 1e-4 : 0); GFX.scene.traverse(o => { if (o.isSkinnedMesh) o.visible = false; }); for (const q of GFX.robots) q.g.visible = false; GFX.shade.begin(); GFX.shade.still(); GFX.shade.end(); GFX.frame(); } // the street without the figure
    const c = document.createElement('canvas'); c.width = 1280; c.height = 720; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(document.getElementById('view'), 0, 0, 1280, 720); return c.toDataURL('image/webp', .5);
  });
  fs.writeFileSync(path.join(root, `assets/menu-${map}.webp`), Buffer.from(s.split(',')[1], 'base64')); await b.close(); srv.close();
});
