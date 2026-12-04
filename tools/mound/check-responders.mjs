// Headless trace of police units and fire/EMS trucks while they drive (the world run at 60 steps a second through
// ?dev ff, so the trace matches a real 60 fps game). Counts the back-and-forth: steps where a vehicle's travel
// flips against the step before (a shove or a lurch), reversing, and steering that swings one way then the other.
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-responders.mjs [seconds] [--drive] [--fps=30|uneven] [shot.png]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${process.env.PORT || 4173}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2000);
const secs = Number(process.argv[2] || 60), driving = process.argv.includes('--drive');
// --fps=30, or --fps=uneven (a phone: frames of 8 to 50 ms)
const fps = (process.argv.find((a) => a.startsWith('--fps=')) ?? '--fps=60').slice(6);
if (driving) {
  await page.evaluate(() => window.__mound.enterCar()); await page.waitForTimeout(1200);
  await page.keyboard.down('KeyW');
}
const res = await page.evaluate(([secs, driving, fps]) => {
  const d = window.__dev, P = window.__mound.P, T = new Map();
  d.freeze(true);
  d.heat(3);
  d.services.start('fire', P.x, P.z); d.services.start('med', P.x, P.z);
  let lastStart = 0;
  d.ff(secs, (t) => {
    // Mane strolls about so the chase keeps moving; keep the stars up; send new calls when old ones finish
    if (!driving) { P.x += Math.sin(t / 7) * 0.05; P.z += Math.cos(t / 9) * 0.05; }
    const m = window.__mound; if (driving) { P.x = m.car.x; P.z = m.car.z; }
    if (d.stars() < 2) d.heat(2);
    if (t - lastStart > 25 && d.services.trucks.length < 2) { lastStart = t; d.services.start(Math.random() < 0.5 ? 'fire' : 'med', P.x, P.z); }
    for (const [k, v] of [...d.heatU.units.map((u) => ['police', u]), ...d.services.trucks.map((t) => [t.kind === 'fire' ? 'fire' : 'ems', t])]) {
      if (!T.has(v)) T.set(v, { k, s: [] });
      // cars from the traffic overlapping it (its own length and width against a car's)
      let touch = 0; const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      for (const c of window.__mound.traffic.cars) { const dx = c.x - v.x, dz = c.z - v.z; if (Math.abs(dx * fx + dz * fz) < v.model.length / 2 + 2.3 && Math.abs(dx * fz - dz * fx) < v.model.width / 2 + 1) touch++; }
      T.get(v).s.push([v.x, v.z, v.yaw, v.v, v.parked ? 1 : 0, t, touch]);
    }
  }, (i) => (fps === 'uneven' ? [0.008, 0.017, 0.033, 0.017, 0.05, 0.012][i % 6] : 1 / Number(fps)));
  d.freeze(false);
  const out = [];
  for (const { k, s } of T.values()) {
    let flips = 0, swings = 0, moving = 0, lastTurn = 0, back = 0, jolts = 0, side = 0, lastLat = 0, touch = 0;
    for (let i = 2; i < s.length; i++) {
      const [x0, z0, , , , t0] = s[i - 2], [x1, z1, y1, , , t1] = s[i - 1], [x2, z2, y2, v2, pk, t2] = s[i];
      if (pk) continue;
      const ax = x1 - x0, az = z1 - z0, bx = x2 - x1, bz = z2 - z1, la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
      if (la / (t1 - t0) > 0.3 && lb / (t2 - t1) > 0.3) { moving++; if ((ax * bx + az * bz) / (la * lb) < 0) flips++; }
      if (Math.abs(lb / (t2 - t1) - la / (t1 - t0)) > 7) jolts++; // speed jumping by more than 7 m/s from one frame to the next
      if (v2 < -0.5) back++;
      if (s[i][6]) touch++;
      const lat = bx * Math.cos(y2) - bz * Math.sin(y2); // sideways slip this step
      if (Math.abs(lat) / (t2 - t1) > 0.6) { if (lastLat && Math.sign(lat) !== lastLat) side++; lastLat = Math.sign(lat); }
      let turn = y2 - y1; while (turn > Math.PI) turn -= 2 * Math.PI; while (turn < -Math.PI) turn += 2 * Math.PI;
      if (Math.abs(turn) / (t2 - t1) > 0.12) { if (lastTurn && Math.sign(turn) !== lastTurn) swings++; lastTurn = Math.sign(turn); }
    }
    out.push({ k, n: s.length, moving, flips, jolts, back, swings, side, touch });
  }
  return out;
}, [secs, driving, fps]);
const sum = {};
for (const r of res) { const a = (sum[r.k] ??= { n: 0, units: 0, moving: 0, flips: 0, jolts: 0, back: 0, swings: 0, side: 0, touch: 0 }); a.units++; for (const k of ['n', 'moving', 'flips', 'jolts', 'back', 'swings', 'side', 'touch']) a[k] += r[k]; }
for (const [k, a] of Object.entries(sum)) console.log(`${k.padEnd(7)} ${a.units} vehicles, ${a.moving} moving steps: direction flips ${a.flips}, speed jolts ${a.jolts}, reversing ${a.back}, steering swings ${a.swings}, sideways shoves back and forth ${a.side}, steps touching traffic ${a.touch}`);
const shot = process.argv.find((a) => a.endsWith('.png')); if (shot) await page.screenshot({ path: shot });
if (errors.length) console.log('page errors:', errors.slice(0, 3));
await browser.close();
