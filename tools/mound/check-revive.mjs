// Knocked out cold: the bat puts somebody down and they stay down (cash or their blaster on the street, people
// running, a pool spreading), Medic One drives in with the sirens on, a medic does chest compressions, they come to.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-revive.mjs [shots-dir]
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
const { chromium } = createRequire('/home/user/memphys-mane/package.json')('playwright');
const port = process.env.PORT || 4173, dir = process.argv[2] || '/tmp/revive';
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
const errs = []; page.on('pageerror', (e) => errs.push(String(e)));
await page.goto(`http://localhost:${port}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2500);
const ok = (name, pass, info = '') => { console.log(`${pass ? 'PASS' : 'FAIL'} ${name} ${info}`); if (!pass) process.exitCode = 1; };
await page.evaluate(() => window.__dev.clock(13));

const a = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound; d.freeze(true);
  const bills0 = m.bills, p = d.knock(); if (!p) return null;
  d.knockOut(p); window.__out = p;
  const loot = m.bills - bills0 + m.dropped;
  const fled = m.traffic.peds.filter((q) => q !== p && q.flee > 0 && Math.hypot(q.x - p.x, q.z - p.z) < 16).length;
  d.ff(20);
  return { down20: p.down, cold: d.outCold, revives: d.revives, loot, fled, x: p.x, z: p.z };
});
ok('a knockout drops their cash or blaster', a && a.loot > 0, a ? `(${a.loot} on the street)` : '');
ok('still down 20 seconds later', a && a.down20 > 0 && a.cold.length === 1, a ? `(down ${a.down20.toFixed(1)} s more)` : '');
ok('Medic One is on its way', a && a.revives === 1);
console.log(`     people within 16 m who ran: ${a?.fled}`);
// run the world till the medic is on their knees beside them, then till they're up
const b = await page.evaluate(() => {
  const d = window.__dev, s = window.__mound.services, p = window.__out; let cpr = -1, up = -1;
  d.ff(120, (t) => {
    const tr = s.trucks.find((q) => q.crew.root.visible);
    if (cpr < 0 && tr && Math.hypot(tr.crew.root.position.x - p.x, tr.crew.root.position.z - p.z) < 1) cpr = t;
    if (cpr >= 0 && t > cpr + 1.5 && t < cpr + 1.6) window.__shot = true;
    if (up < 0 && p.down <= 0) up = t;
  }, () => 1 / 30);
  return { cpr, up, cold: d.outCold.length, trucks: s.trucks.map((q) => [Math.round(Math.hypot(q.x - p.x, q.z - p.z)), q.parked, q.leaving, Math.round(q.v)]), pd: p.down, calls: s.calls.length };
});
ok('a medic gets to them', b.cpr >= 0, `(${b.cpr.toFixed(0)} s after the call)`);
ok('they come to after the compressions', b.up > b.cpr && b.cold === 0, `(up at ${b.up.toFixed(0)} s)`);
ok('no page errors', !errs.length, errs.slice(0, 3).join(' | '));

// a picture: knock somebody else out and freeze on the medic at work
const c = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, s = m.services; const p = d.knock(); if (!p) return false; d.knockOut(p); window.__out = p;
  let at = -1;
  try { d.ff(140, (t) => { const tr = s.trucks.find((q) => q.crew.root.visible && Math.hypot(q.crew.root.position.x - p.x, q.crew.root.position.z - p.z) < 1); if (tr && at < 0) at = t; if (at >= 0 && t > at + 1.2) throw 'stop'; }, () => 1 / 30); } catch (e) { if (e !== 'stop') throw e; }
  const tr = s.trucks.find((q) => q.crew.root.visible); const cx = tr ? tr.crew.root.position.x : p.x + 1, cz = tr ? tr.crew.root.position.z : p.z; const ux = (p.x - cx) || 1, uz = p.z - cz, ul = Math.hypot(ux, uz); m.P.x = p.x + ux / ul * 2.2; m.P.z = p.z + uz / ul * 2.2; m.P.yaw = Math.atan2(ux, uz); d.cam([Math.PI + 0.5, 6.5, 3.8, 0]);
  return at >= 0;
});
await page.waitForTimeout(400);
await page.screenshot({ path: `${dir}/1-medic-cpr.png` });
await browser.close();
