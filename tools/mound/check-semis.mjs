// Headless check of the 18-wheelers on the Lamar Avenue / Crump Boulevard corridor (semis.ts in RealTraffic): Mane is
// put on Lamar, the world runs (?dev ff) and every step is traced: how many rigs are out, trailers folded past a
// jackknife, traffic cars sitting inside a trailer, rigs that never move. Then one is carjacked (it has to come out
// as one bolted ride with Mane in the cab) and Mane is sent away from the corridor (they go to sleep).
//   npm run build && npx vite preview --port 4173 &   then   node tools/mound/check-semis.mjs [seconds] [shots-dir]
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const secs = Number(process.argv[2] || 60), dir = process.argv[3];
if (dir) fs.mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = []; page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(`http://localhost:${process.env.PORT || 4173}/mound.html?dev`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 180000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(2000);
// Lamar Avenue through Orange Mound, and up by Crump
const SPOTS = [[1403, 2771], [-1700, 410]];
const out = {};
for (const [i, [x, z]] of SPOTS.entries()) {
  out['spot' + i] = await page.evaluate(([x, z, secs]) => {
    const d = window.__dev, m = window.__mound, T = d.traffic;
    d.freeze(false); d.tp(x, z); d.stream?.(x, z); d.clock(14);
    const semis = () => T.cars.filter((c) => c.model.root.userData.semi);
    const depth = (a, b) => {
      let least = 1e9;
      for (const yaw of [a.yaw, a.yaw + Math.PI / 2, b.yaw, b.yaw + Math.PI / 2]) {
        const ux = Math.sin(yaw), uz = Math.cos(yaw), r = (o) => Math.abs(Math.sin(o.yaw) * ux + Math.cos(o.yaw) * uz) * o.hl + Math.abs(Math.cos(o.yaw) * ux - Math.sin(o.yaw) * uz) * o.hw;
        least = Math.min(least, r(a) + r(b) - Math.abs((b.x - a.x) * ux + (b.z - a.z) * uz));
      }
      return least;
    };
    const r = { steps: 0, maxOut: 0, minOut: 99, fold: 0, carInTrailer: 0, worst: 0, moved: {}, nan: 0 };
    const start = new Map();
    d.ff(secs, () => {
      r.steps++;
      const s = semis(); r.maxOut = Math.max(r.maxOut, s.length); if (r.steps > 120) r.minOut = Math.min(r.minOut, s.length);
      for (const c of s) {
        if (!start.has(c)) start.set(c, { x: c.x, z: c.z, d: 0 });
        const st = start.get(c); st.d = Math.max(st.d, Math.hypot(c.x - st.x, c.z - st.z));
        if (!Number.isFinite(c.x + c.z + c.rig.x + c.rig.z + c.rig.yaw)) r.nan++;
        let a = c.rig.yaw - c.yaw; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
        if (Math.abs(a) > 1.15) r.fold++;
      }
      for (const t of T.trailers) for (const c of T.cars) {
        if (c === t.car) continue;
        const k = depth({ x: t.x, z: t.z, yaw: t.yaw, hl: t.hl, hw: t.hw }, { x: c.x, z: c.z, yaw: c.yaw, hl: c.model.length / 2, hw: c.model.width / 2 });
        if (k > 0.5) { r.carInTrailer++; r.worst = Math.max(r.worst, +k.toFixed(2)); }
      }
    });
    for (const [c, st] of start) r.moved[c.model.style.name] = Math.round(st.d);
    return r;
  }, [x, z, secs]);
  if (dir) {
    // a shot: Mane at the curb, looking at the nearest rig
    await page.evaluate(() => {
      const d = window.__dev, m = window.__mound, T = d.traffic;
      const c = T.cars.filter((o) => o.model.root.userData.semi).sort((a, b) => Math.hypot(a.x - m.P.x, a.z - m.P.z) - Math.hypot(b.x - m.P.x, b.z - m.P.z))[0];
      if (!c) return;
      d.freeze(true);
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      m.P.x = c.x + fz * 9 + fx * 6; m.P.z = c.z - fx * 9 + fz * 6; m.P.yaw = Math.atan2(c.x - fx * 8 - m.P.x, c.z - fz * 8 - m.P.z);
      d.cam([Math.PI + 0.35, 13, 4.5, 2]);
    });
    await page.waitForTimeout(1500);
    console.log("spot" + i, JSON.stringify(out["spot" + i]));
    await page.screenshot({ path: `${dir}/lamar-${i}.png`, timeout: 180000 });
    await page.evaluate(() => { window.__dev.cam(null); window.__dev.freeze(false); });
  }
}
// carjack one, drive it a little
out.jack = await page.evaluate(() => {
  const d = window.__dev, m = window.__mound, T = d.traffic;
  const c = T.cars.find((o) => o.model.root.userData.semi); if (!c) return { err: 'no semi out' };
  m.P.x = c.x + Math.cos(c.yaw) * 2.2; m.P.z = c.z - Math.sin(c.yaw) * 2.2; m.takeRide(c);
  d.ff(3);
  const v = m.cur;
  return { cur: !!v, name: v?.model.style.name, len: v && +v.model.length.toFixed(1), stillTraffic: T.cars.includes(c), trailers: T.trailers.length };
});
// away from the corridor: downtown
out.away = await page.evaluate(() => {
  const d = window.__dev, T = d.traffic;
  if (window.__mound.cur) window.__mound.exitCar?.();
  d.tp(-4900, -1400); d.ff(8);
  return { out: T.cars.filter((o) => o.model.root.userData.semi).length, trailers: T.trailers.length };
});
console.log(JSON.stringify(out, null, 1));
if (errors.length) console.log('errors:', errors.slice(0, 5));
await browser.close();
