// usage: node run.cjs page.html "js expression returning promise"
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const root = __dirname;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.fbx': 'application/octet-stream' };
const srv = http.createServer((q, r) => {
  const p = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  if (q.method === 'POST') { const chunks = []; q.on('data', (c) => chunks.push(c)); q.on('end', () => { fs.writeFileSync(path.join(root, 'out', path.basename(p)), Buffer.concat(chunks)); r.end('ok'); }); return; }
  fs.readFile(p, (e, d) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', types[path.extname(p)] || 'application/octet-stream'); r.end(d); });
}).listen(4199, async () => {
  const b = await chromium.launch();
  const pg = await b.newPage();
  pg.on('console', (m) => { if (m.type() === 'error') console.error('console:', m.text()); });
  await pg.goto('http://localhost:4199/' + process.argv[2]);
  await pg.waitForFunction('window.ready');
  const res = await pg.evaluate(process.argv[3]);
  console.log(JSON.stringify(res, null, 1));
  await b.close(); srv.close();
});
