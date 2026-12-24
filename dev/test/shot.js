// Renders still frames: node test/shot.js out.jpg x y z yaw pitch [more sets of five]
const { chromium } = require('/opt/node-tools/node_modules/playwright'), http = require('http'), fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..');
const T = { '.js': 'text/javascript', '.html': 'text/html', '.png': 'image/png', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); const f = u.startsWith('/test/') ? path.join(root, u) : path.join(root, 'public', u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }); r.end(d); }); }).listen(0);
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') !/ReadPixels|deprecated/.test(m.text()) && console.log(m.text().slice(0, 900)); }); p.on('pageerror', e => console.log('ERR', e.message));
  await p.goto(`http://localhost:${srv.address().port}/test/shot.html`); await p.waitForFunction('window.ready||window.err', null, { timeout: 45000 }); console.log(await p.evaluate('window.err||"ok"')); const [out, ...a] = process.argv.slice(2), n = a.map(Number); fs.mkdirSync(path.dirname(out), { recursive: true });
  for (let i = 0; i * 5 < n.length; i++) { const t = Date.now(); const d = await p.evaluate(v => { view(...v); return document.getElementById('c').toDataURL('image/jpeg', .9); }, n.slice(i * 5, i * 5 + 5)); fs.writeFileSync(out.replace('.', `-${i}.`), Buffer.from(d.split(',')[1], 'base64')); console.log(i, Date.now() - t, 'ms'); }
  await b.close(); srv.close();
})();
