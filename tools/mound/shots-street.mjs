// Street-level look check for cars and people: a few framed shots in Downtown (and a close look at the nearest
// parked car and person). npm run build && npx vite preview --port 4173 &  then
//   node tools/mound/shots-street.mjs <out-dir> [extra url flags, e.g. "&low"]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const out = process.argv[2] || '/tmp/shots', flags = process.argv[3] || '', port = process.env.PORT || 4173;
const W = +(process.env.W || 960), H = +(process.env.H || 540);
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto(`http://localhost:${port}/mound.html?dev${flags}`);
await page.waitForFunction(() => window.__mound && window.__dev, null, { timeout: 240000 });
await page.evaluate(() => document.getElementById('go')?.click());
await page.waitForTimeout(1500);
const spots = JSON.parse(process.env.SPOTS || '[["beale",-4720,-1054,1.6],["main",-4560,-1300,0]]');
for (const [name, x, z, yaw] of spots) {
  await page.evaluate(([x, z, yaw]) => { const d = window.__dev; d.tp(x, z); d.P.yaw = yaw; d.clock(15.5); d.weather('clear'); d.cam([0, 7, 3.2, 1.4]); }, [x, z, yaw]);
  await page.waitForTimeout(9000);
  await page.screenshot({ path: `${out}/${name}-street.png` });
  // the nearest parked/traffic car and the nearest person, side on and close
  const got = await page.evaluate(() => {
    const m = window.__mound, d = window.__dev, P = d.P;
    const cars = m.traffic.cars.filter((c) => c.model?.root?.visible).map((c) => ({ x: c.x, z: c.z, yaw: c.yaw ?? 0 }));
    const peds = m.traffic.peds.filter((p) => p.rig.root.visible).map((p) => ({ x: p.x, z: p.z }));
    const near = (a) => a.sort((p, q) => Math.hypot(p.x - P.x, p.z - P.z) - Math.hypot(q.x - P.x, q.z - P.z))[0];
    return { car: near(cars), ped: near(peds), n: [cars.length, peds.length] };
  });
  console.log(name, JSON.stringify(got));
  if (got.car) {
    d: {
      await page.evaluate(({ x, z, yaw }) => { const d = window.__dev; d.freeze(true); d.tp(x + Math.cos(yaw) * 4.5, z - Math.sin(yaw) * 4.5); d.P.yaw = yaw - Math.PI / 2; d.cam([Math.PI + 0.5, 1.5, 1.4, 0.8]); window.__mound.mane.root.visible = false; }, got.car);
      await page.waitForTimeout(2500);
      await page.screenshot({ path: `${out}/${name}-car.png` });
    }
  }
  if (got.ped) {
    await page.evaluate(({ x, z }) => { const d = window.__dev; d.tp(x, z + 2.2); d.P.yaw = Math.PI; d.cam([Math.PI, 0.3, 1.5, 1.2]); }, got.ped);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/${name}-ped.png` });
  }
  await page.evaluate(() => { window.__dev.freeze(false); window.__mound.mane.root.visible = true; });
}
await browser.close();
