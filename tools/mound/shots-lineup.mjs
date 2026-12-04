// A row of street people (by type) and rides (car:<roster id>) in Downtown, framed for a look check.
//   npm run build && npx vite preview --port 4173 &   then
//   node tools/mound/shots-lineup.mjs <out.png> "<flags>" "<item,item,...>" [hour] [camDist]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [out = '/tmp/lineup.png', flags = '', list = 'churchLady,bluesFan,tourist,office,bealePlayer,police,student,deacon', hour = '15.5', dist = '5.5'] = process.argv.slice(2);
const port = process.env.PORT || 4173, W = +(process.env.W || 1280), H = +(process.env.H || 720);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') console.log('console', m.text().slice(0, 300)); });
await page.goto(`http://localhost:${port}/mound.html?dev${flags}`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const spot = JSON.parse(process.env.SPOT || '[-4705,-1040,1.45]');
const items = list.split(',');
const gap = items.every((i) => /^(car|unit):/.test(i)) ? 5.6 : 1.0;
const r = await page.evaluate(([x, z, yaw, items, gap, hour, dist]) => {
  const d = window.__dev, m = window.__mound;
  d.tp(x, z); d.P.yaw = yaw; d.clock(hour); d.weather('clear');
  const n = d.lineup(items, gap, 0);
  m.mane.root.scale.setScalar(0.001);
  d.cam([0, dist, 1.25, 0.95]);
  return [n, d.humans(), [d.P.x, d.P.y, d.P.z].map((v) => +v.toFixed(1)), m.groundAt(x, z), m.surfaceY?.(x, z)];
}, [spot[0], spot[1], spot[2], items, gap, +hour, +dist]);
console.log('lineup', r);
await page.waitForTimeout(6000);
// freeze the walkers so nobody steps in front
await page.evaluate(() => { for (const p of window.__mound.traffic.peds) { const dx = p.x - window.__dev.P.x, dz = p.z - window.__dev.P.z; if (dx * dx + dz * dz < 200) p.rig.root.visible = false; } });
await page.waitForTimeout(1500);
await page.screenshot({ path: out, timeout: 180000 });
await browser.close();
