// Soaked street people keep their clothes: soak a row of them (and real street peds: fleeing, knocked out cold and
// revived by the paramedics), then count how many still have their outfit shader. Shots for a look.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-soak.mjs [shots-dir]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = process.argv[2];
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`http://localhost:${process.env.PORT || 4173}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
// clothes on = the body mesh's material still carries the outfit shader
const dressed = () => page.evaluate(() => {
  const all = []; const m = window.__mound;
  for (const r of window.__dev.lineupRigs()) all.push(r);
  for (const p of m.traffic.peds) all.push(p.rig);
  let ok = 0, bare = 0, wet = 0;
  for (const r of all) { if (!r.human) continue; r.root.traverse((o) => { if (o.isSkinnedMesh && o.material?.userData?.u?.uTopC) { if (o.material.onBeforeCompile && o.material.customProgramCacheKey() === 'human-body') ok++; else bare++; } else if (o.isSkinnedMesh && /^body|Body/.test(o.name) && !o.material?.userData?.u) bare++; }); if (r.root.userData.soaks) wet++; }
  return { ok, bare, wet };
});
await page.evaluate(() => {
  const d = window.__dev, m = window.__mound;
  d.tp(-4720, -1054); d.P.yaw = 1.6; d.clock(15.5); d.weather('clear');
  d.lineup(['office', 'police', 'bluesFan', 'churchLady'], 1.2, 0);
  m.mane.root.scale.setScalar(0.001); d.cam([0, 3.6, 1.25, 0.95]);
  // soaked like the blasters do it
  const wl = d.lineupRigs(); for (const r of wl) d.wetRig(r);
});
// soak real street people: some flee, one knocked out cold for the paramedics
const r = await page.evaluate(() => {
  const m = window.__mound, d = window.__dev;
  const near = m.traffic.peds.filter((p) => p.rig.human).sort((a, b) => Math.hypot(a.x - d.P.x, a.z - d.P.z) - Math.hypot(b.x - d.P.x, b.z - d.P.z)).slice(0, 6);
  for (const p of near) for (let i = 0; i < 3; i++) m.soak(p);
  if (near[0] && d.knockOut) d.knockOut(near[0]);
  return near.length;
});
await page.waitForTimeout(3000);
const a = await dressed();
console.log('soaked street people', r, 'after soak', a);
if (dir) await page.screenshot({ path: `${dir}/soak-lineup.png`, timeout: 180000 });
await page.waitForTimeout(20000); // dry off, run off, paramedics on the way
const b = await dressed();
console.log('20 s later', b);
if (dir) { await page.evaluate(() => { const m = window.__mound, d = window.__dev; const p = m.traffic.peds.find((q) => q.rig.root.userData.soaks); if (p) d.cam(null); }); await page.screenshot({ path: `${dir}/soak-street.png`, timeout: 180000 }); }
const ok = a.bare === 0 && b.bare === 0 && a.ok > 0;
console.log(ok ? 'PASS' : 'FAIL');
await browser.close();
process.exit(ok ? 0 : 1);
